import { Types } from 'mongoose';
import { LCRecord, DocumentModel, ValidationResult } from '../models';
import { extractOcrText, extractFields, explainDiscrepancies } from './aiService';
import { validateLC } from './validationEngine';
import { logAudit } from './auditService';
import { ExtractedFields } from '../types';
import logger from '../utils/logger';

export async function processLCRecord(lcId: string, userId: string): Promise<void> {
  const lcRecord = await LCRecord.findById(lcId);
  if (!lcRecord) throw new Error('LC record not found');

  lcRecord.status = 'processing';
  await lcRecord.save();

  await logAudit(userId, 'processing_started', 'lc_record', {
    lcRecordId: lcId,
    entityId: lcId,
  });

  try {
    const documents = await DocumentModel.find({ lcRecordId: lcId });
    const mergedFields: ExtractedFields = {};

    for (const doc of documents) {
      try {
        doc.status = 'ocr_processing';
        await doc.save();

        const ocrText = await extractOcrText(doc.filePath);
        doc.ocrText = ocrText;
        doc.status = 'ocr_complete';
        await doc.save();

        const fields = await extractFields(ocrText, doc.documentType);
        doc.extractedFields = fields;
        doc.status = 'extraction_complete';
        await doc.save();

        Object.assign(mergedFields, fields);

        await logAudit(userId, 'document_processed', 'document', {
          lcRecordId: lcId,
          entityId: doc._id.toString(),
          details: { documentType: doc.documentType },
        });
      } catch (docError) {
        doc.status = 'failed';
        doc.errorMessage = docError instanceof Error ? docError.message : 'Processing failed';
        await doc.save();
        logger.error('Document processing failed', { docId: doc._id, error: docError });
      }
    }

    // LC document fields take precedence
    const lcDoc = documents.find((d) => d.documentType === 'letter_of_credit');
    if (lcDoc?.extractedFields) {
      Object.assign(mergedFields, lcDoc.extractedFields);
    }

    lcRecord.extractedFields = mergedFields;
    await lcRecord.save();

    const freshDocs = await DocumentModel.find({ lcRecordId: lcId });
    const validation = validateLC({ lcFields: mergedFields, documents: freshDocs });

    const validationResult = await ValidationResult.create({
      lcRecordId: new Types.ObjectId(lcId),
      isValid: validation.isValid,
      discrepancies: validation.discrepancies,
      rulesExecuted: validation.rulesExecuted,
      executedBy: new Types.ObjectId(userId),
    });

    if (validation.discrepancies.length > 0) {
      try {
        const explanations = await explainDiscrepancies(validation.discrepancies, mergedFields);
        lcRecord.aiExplanations = explanations;
      } catch (aiError) {
        logger.warn('AI explanation failed, continuing without', { error: aiError });
      }
    }

    lcRecord.validationResult = {
      isValid: validation.isValid,
      validatedAt: new Date(),
      discrepancyCount: validation.discrepancies.length,
    };
    lcRecord.status = 'validated';
    await lcRecord.save();

    await logAudit(userId, 'validation_completed', 'validation', {
      lcRecordId: lcId,
      entityId: validationResult._id.toString(),
      details: {
        isValid: validation.isValid,
        discrepancyCount: validation.discrepancies.length,
      },
    });
  } catch (error) {
    lcRecord.status = 'failed';
    await lcRecord.save();
    await logAudit(userId, 'processing_failed', 'lc_record', {
      lcRecordId: lcId,
      details: { error: error instanceof Error ? error.message : 'Unknown error' },
    });
    throw error;
  }
}
