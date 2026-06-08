import mongoose, { Document, Schema, Types } from 'mongoose';
import { ExtractedFields, LCStatus } from '../types';

export interface ILCRecord extends Document {
  referenceNumber: string;
  description?: string;
  status: LCStatus;
  createdBy: Types.ObjectId;
  extractedFields: ExtractedFields;
  validationResult?: {
    isValid: boolean;
    validatedAt: Date;
    discrepancyCount: number;
  };
  aiExplanations?: {
    bankerObservation: string;
    customerSummary: string;
    discrepancyDetails: string[];
  };
  reportPath?: string;
  createdAt: Date;
  updatedAt: Date;
}

const extractedFieldsSchema = new Schema(
  {
    lcNumber: String,
    beneficiary: String,
    applicant: String,
    invoiceNumber: String,
    invoiceAmount: Number,
    currency: String,
    shipmentDate: String,
    expiryDate: String,
    portOfLoading: String,
    portOfDischarge: String,
    latestShipmentDate: String,
    lcAmount: Number,
  },
  { _id: false }
);

const lcRecordSchema = new Schema<ILCRecord>(
  {
    referenceNumber: { type: String, required: true, unique: true, trim: true },
    description: { type: String, trim: true },
    status: {
      type: String,
      enum: ['pending', 'processing', 'validated', 'failed'],
      default: 'pending',
    },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    extractedFields: { type: extractedFieldsSchema, default: {} },
    validationResult: {
      isValid: Boolean,
      validatedAt: Date,
      discrepancyCount: Number,
    },
    aiExplanations: {
      bankerObservation: String,
      customerSummary: String,
      discrepancyDetails: [String],
    },
    reportPath: String,
  },
  { timestamps: true }
);

lcRecordSchema.index({ referenceNumber: 1 }, { unique: true });
lcRecordSchema.index({ createdBy: 1, createdAt: -1 });
lcRecordSchema.index({ status: 1 });

export const LCRecord = mongoose.model<ILCRecord>('LCRecord', lcRecordSchema);
