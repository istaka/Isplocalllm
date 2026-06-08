import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { LCRecord, DocumentModel, ValidationResult, AuditLog } from '../models';
import { logAudit } from '../services/auditService';
import { processLCRecord } from '../services/processingService';
import { validateLC } from '../services/validationEngine';
import { generateDiscrepancyReport } from '../services/reportService';
import { AppError } from '../middleware/errorHandler';
import { DocumentType } from '../types';
import fs from 'fs';

const createLCSchema = z.object({
  referenceNumber: z.string().min(1),
  description: z.string().optional(),
});

const documentTypeSchema = z.enum([
  'letter_of_credit',
  'commercial_invoice',
  'bill_of_lading',
  'insurance_certificate',
  'certificate_of_origin',
]);

export async function createLC(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const data = createLCSchema.parse(req.body);
    const existing = await LCRecord.findOne({ referenceNumber: data.referenceNumber });
    if (existing) throw new AppError(409, 'Reference number already exists');

    const lc = await LCRecord.create({
      referenceNumber: data.referenceNumber,
      description: data.description,
      createdBy: req.user!.userId,
    });

    await logAudit(req.user!.userId, 'lc_created', 'lc_record', {
      lcRecordId: lc._id.toString(),
      entityId: lc._id.toString(),
      req,
    });

    res.status(201).json({ lc });
  } catch (error) {
    next(error);
  }
}

export async function listLCs(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const status = req.query.status as string | undefined;

    const filter: Record<string, unknown> = {};
    if (status) filter.status = status;
    if (req.user!.role !== 'admin') filter.createdBy = req.user!.userId;

    const [records, total] = await Promise.all([
      LCRecord.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('createdBy', 'name email'),
      LCRecord.countDocuments(filter),
    ]);

    res.json({ records, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
  } catch (error) {
    next(error);
  }
}

export async function getLC(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const lc = await LCRecord.findById(req.params.id).populate('createdBy', 'name email');
    if (!lc) throw new AppError(404, 'LC record not found');

    const [documents, validation] = await Promise.all([
      DocumentModel.find({ lcRecordId: lc._id }).sort({ createdAt: -1 }),
      ValidationResult.findOne({ lcRecordId: lc._id }).sort({ executedAt: -1 }),
    ]);

    res.json({ lc, documents, validation });
  } catch (error) {
    next(error);
  }
}

export async function deleteLC(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const lc = await LCRecord.findById(req.params.id);
    if (!lc) throw new AppError(404, 'LC record not found');

    const docs = await DocumentModel.find({ lcRecordId: lc._id });
    for (const doc of docs) {
      if (fs.existsSync(doc.filePath)) fs.unlinkSync(doc.filePath);
    }
    if (lc.reportPath && fs.existsSync(lc.reportPath)) fs.unlinkSync(lc.reportPath);

    await Promise.all([
      DocumentModel.deleteMany({ lcRecordId: lc._id }),
      ValidationResult.deleteMany({ lcRecordId: lc._id }),
      LCRecord.findByIdAndDelete(lc._id),
    ]);

    await logAudit(req.user!.userId, 'lc_deleted', 'lc_record', {
      entityId: lc._id.toString(),
      req,
    });

    res.json({ message: 'LC record deleted' });
  } catch (error) {
    next(error);
  }
}

export async function uploadDocument(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const lc = await LCRecord.findById(req.params.id);
    if (!lc) throw new AppError(404, 'LC record not found');
    if (!req.file) throw new AppError(400, 'No file uploaded');

    const documentType = documentTypeSchema.parse(req.body.documentType) as DocumentType;

    const doc = await DocumentModel.create({
      lcRecordId: lc._id,
      documentType,
      filename: req.file.filename,
      originalName: req.file.originalname,
      mimeType: req.file.mimetype,
      filePath: req.file.path,
      fileSize: req.file.size,
      uploadedBy: req.user!.userId,
    });

    await logAudit(req.user!.userId, 'document_uploaded', 'document', {
      lcRecordId: lc._id.toString(),
      entityId: doc._id.toString(),
      details: { documentType, filename: req.file.originalname },
      req,
    });

    res.status(201).json({ document: doc });
  } catch (error) {
    next(error);
  }
}

export async function listDocuments(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const documents = await DocumentModel.find({ lcRecordId: req.params.id }).sort({ createdAt: -1 });
    res.json({ documents });
  } catch (error) {
    next(error);
  }
}

export async function processLC(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const lc = await LCRecord.findById(req.params.id);
    if (!lc) throw new AppError(404, 'LC record not found');

    const docCount = await DocumentModel.countDocuments({ lcRecordId: lc._id });
    if (docCount === 0) throw new AppError(400, 'No documents uploaded');

    // Process asynchronously
    processLCRecord(lc._id.toString(), req.user!.userId).catch(() => {});

    res.status(202).json({
      message: 'Processing started',
      lcId: lc._id,
      status: 'processing',
    });
  } catch (error) {
    next(error);
  }
}

export async function getStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const lc = await LCRecord.findById(req.params.id);
    if (!lc) throw new AppError(404, 'LC record not found');

    const documents = await DocumentModel.find({ lcRecordId: lc._id }, 'documentType status');
    res.json({ status: lc.status, documents });
  } catch (error) {
    next(error);
  }
}

export async function getValidation(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const lc = await LCRecord.findById(req.params.id);
    if (!lc) throw new AppError(404, 'LC record not found');

    const validation = await ValidationResult.findOne({ lcRecordId: lc._id }).sort({ executedAt: -1 });
    if (!validation) throw new AppError(404, 'No validation results yet');

    res.json({
      isValid: validation.isValid,
      discrepancies: validation.discrepancies,
      extractedFields: lc.extractedFields,
      aiExplanations: lc.aiExplanations,
      validatedAt: validation.executedAt,
    });
  } catch (error) {
    next(error);
  }
}

export async function revalidate(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const lc = await LCRecord.findById(req.params.id);
    if (!lc) throw new AppError(404, 'LC record not found');

    const documents = await DocumentModel.find({ lcRecordId: lc._id });
    const validation = validateLC({ lcFields: lc.extractedFields, documents });

    const result = await ValidationResult.create({
      lcRecordId: lc._id,
      isValid: validation.isValid,
      discrepancies: validation.discrepancies,
      rulesExecuted: validation.rulesExecuted,
      executedBy: req.user!.userId,
    });

    lc.validationResult = {
      isValid: validation.isValid,
      validatedAt: new Date(),
      discrepancyCount: validation.discrepancies.length,
    };
    await lc.save();

    res.json({ validation: result });
  } catch (error) {
    next(error);
  }
}

export async function generateReport(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const lc = await LCRecord.findById(req.params.id);
    if (!lc) throw new AppError(404, 'LC record not found');

    const validation = await ValidationResult.findOne({ lcRecordId: lc._id }).sort({ executedAt: -1 });
    if (!validation) throw new AppError(400, 'Run validation before generating report');

    const reportPath = await generateDiscrepancyReport(lc, validation);
    lc.reportPath = reportPath;
    await lc.save();

    await logAudit(req.user!.userId, 'report_generated', 'lc_record', {
      lcRecordId: lc._id.toString(),
      req,
    });

    res.status(201).json({
      reportId: lc._id,
      downloadUrl: `/api/lc/${lc._id}/report/download`,
    });
  } catch (error) {
    next(error);
  }
}

export async function downloadReport(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const lc = await LCRecord.findById(req.params.id);
    if (!lc) throw new AppError(404, 'LC record not found');
    if (!lc.reportPath || !fs.existsSync(lc.reportPath)) {
      throw new AppError(404, 'Report not generated yet');
    }

    res.download(lc.reportPath, `LC-Report-${lc.referenceNumber}.pdf`);
  } catch (error) {
    next(error);
  }
}

export async function getAuditTrail(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const logs = await AuditLog.find({ lcRecordId: req.params.id })
      .sort({ createdAt: -1 })
      .populate('userId', 'name email');
    res.json({ logs });
  } catch (error) {
    next(error);
  }
}

export async function getGlobalAudit(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 50;

    const [logs, total] = await Promise.all([
      AuditLog.find()
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('userId', 'name email'),
      AuditLog.countDocuments(),
    ]);

    res.json({ logs, pagination: { page, limit, total } });
  } catch (error) {
    next(error);
  }
}
