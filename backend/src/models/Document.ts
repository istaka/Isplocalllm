import mongoose, { Document as MongooseDocument, Schema, Types } from 'mongoose';
import { DocumentStatus, DocumentType, ExtractedFields } from '../types';

export interface IDocument extends MongooseDocument {
  lcRecordId: Types.ObjectId;
  documentType: DocumentType;
  filename: string;
  originalName: string;
  mimeType: string;
  filePath: string;
  fileSize: number;
  status: DocumentStatus;
  ocrText?: string;
  extractedFields?: ExtractedFields;
  errorMessage?: string;
  uploadedBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const documentSchema = new Schema<IDocument>(
  {
    lcRecordId: { type: Schema.Types.ObjectId, ref: 'LCRecord', required: true },
    documentType: {
      type: String,
      enum: [
        'letter_of_credit',
        'commercial_invoice',
        'bill_of_lading',
        'insurance_certificate',
        'certificate_of_origin',
      ],
      required: true,
    },
    filename: { type: String, required: true },
    originalName: { type: String, required: true },
    mimeType: { type: String, required: true },
    filePath: { type: String, required: true },
    fileSize: { type: Number, required: true },
    status: {
      type: String,
      enum: ['uploaded', 'ocr_processing', 'ocr_complete', 'extraction_complete', 'failed'],
      default: 'uploaded',
    },
    ocrText: String,
    extractedFields: Schema.Types.Mixed,
    errorMessage: String,
    uploadedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

documentSchema.index({ lcRecordId: 1, documentType: 1 });
documentSchema.index({ lcRecordId: 1, createdAt: -1 });

export const DocumentModel = mongoose.model<IDocument>('Document', documentSchema);
