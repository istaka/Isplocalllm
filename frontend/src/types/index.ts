export type UserRole = 'admin' | 'analyst' | 'viewer';

export type DocumentType =
  | 'letter_of_credit'
  | 'commercial_invoice'
  | 'bill_of_lading'
  | 'insurance_certificate'
  | 'certificate_of_origin';

export type LCStatus = 'pending' | 'processing' | 'validated' | 'failed';

export interface User {
  id: string;
  email: string;
  name: string;
  role: UserRole;
}

export interface ExtractedFields {
  lcNumber?: string;
  beneficiary?: string;
  applicant?: string;
  invoiceNumber?: string;
  invoiceAmount?: number;
  currency?: string;
  shipmentDate?: string;
  expiryDate?: string;
  portOfLoading?: string;
  portOfDischarge?: string;
  latestShipmentDate?: string;
  lcAmount?: number;
}

export interface Discrepancy {
  type: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  field: string;
  expected: unknown;
  actual: unknown;
  message: string;
  documentType?: string;
}

export interface LCRecord {
  _id: string;
  referenceNumber: string;
  description?: string;
  status: LCStatus;
  extractedFields: ExtractedFields;
  validationResult?: {
    isValid: boolean;
    validatedAt: string;
    discrepancyCount: number;
  };
  aiExplanations?: {
    bankerObservation: string;
    customerSummary: string;
    discrepancyDetails: string[];
  };
  createdAt: string;
  updatedAt: string;
}

export interface Document {
  _id: string;
  documentType: DocumentType;
  originalName: string;
  status: string;
  fileSize: number;
  extractedFields?: ExtractedFields;
  createdAt: string;
}

export interface ValidationResult {
  isValid: boolean;
  discrepancies: Discrepancy[];
  extractedFields?: ExtractedFields;
  aiExplanations?: LCRecord['aiExplanations'];
  validatedAt?: string;
  executedAt?: string;
}

export interface AuditLog {
  _id: string;
  action: string;
  entityType: string;
  details?: Record<string, unknown>;
  createdAt: string;
  userId?: { name: string; email: string };
}

export const DOCUMENT_TYPES: { value: DocumentType; label: string }[] = [
  { value: 'letter_of_credit', label: 'Letter of Credit' },
  { value: 'commercial_invoice', label: 'Commercial Invoice' },
  { value: 'bill_of_lading', label: 'Bill of Lading' },
  { value: 'insurance_certificate', label: 'Insurance Certificate' },
  { value: 'certificate_of_origin', label: 'Certificate of Origin' },
];
