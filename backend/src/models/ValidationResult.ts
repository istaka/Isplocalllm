import mongoose, { Document, Schema, Types } from 'mongoose';
import { Discrepancy } from '../types';

export interface IValidationResult extends Document {
  lcRecordId: Types.ObjectId;
  isValid: boolean;
  discrepancies: Discrepancy[];
  rulesExecuted: string[];
  executedAt: Date;
  executedBy: Types.ObjectId;
}

const discrepancySchema = new Schema(
  {
    type: {
      type: String,
      enum: [
        'late_shipment',
        'overdrawn_amount',
        'currency_mismatch',
        'missing_document',
        'expired_lc',
        'port_mismatch',
        'beneficiary_mismatch',
      ],
      required: true,
    },
    severity: { type: String, enum: ['low', 'medium', 'high', 'critical'], required: true },
    field: { type: String, required: true },
    expected: Schema.Types.Mixed,
    actual: Schema.Types.Mixed,
    message: { type: String, required: true },
    documentType: String,
  },
  { _id: false }
);

const validationResultSchema = new Schema<IValidationResult>(
  {
    lcRecordId: { type: Schema.Types.ObjectId, ref: 'LCRecord', required: true },
    isValid: { type: Boolean, required: true },
    discrepancies: [discrepancySchema],
    rulesExecuted: [String],
    executedAt: { type: Date, default: Date.now },
    executedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: false }
);

validationResultSchema.index({ lcRecordId: 1, executedAt: -1 });

export const ValidationResult = mongoose.model<IValidationResult>(
  'ValidationResult',
  validationResultSchema
);
