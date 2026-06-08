export type UserRole = 'admin' | 'analyst' | 'viewer';

export type DocumentType =
  | 'letter_of_credit'
  | 'commercial_invoice'
  | 'bill_of_lading'
  | 'insurance_certificate'
  | 'certificate_of_origin';

export type LCStatus = 'pending' | 'processing' | 'validated' | 'failed';

export type DocumentStatus =
  | 'uploaded'
  | 'ocr_processing'
  | 'ocr_complete'
  | 'extraction_complete'
  | 'failed';

export type DiscrepancyType =
  | 'late_shipment'
  | 'overdrawn_amount'
  | 'currency_mismatch'
  | 'missing_document'
  | 'expired_lc'
  | 'port_mismatch'
  | 'beneficiary_mismatch';

export type Severity = 'low' | 'medium' | 'high' | 'critical';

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
  type: DiscrepancyType;
  severity: Severity;
  field: string;
  expected: unknown;
  actual: unknown;
  message: string;
  documentType?: DocumentType;
}

export interface JwtPayload {
  userId: string;
  email: string;
  role: UserRole;
}

declare global {
  namespace Express {
    interface Request {
      user?: JwtPayload;
    }
  }
}
