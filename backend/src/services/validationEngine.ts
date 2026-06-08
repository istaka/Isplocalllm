import { Discrepancy, DocumentType, ExtractedFields, Severity } from '../types';
import { IDocument } from '../models';

const REQUIRED_DOCUMENTS: DocumentType[] = [
  'letter_of_credit',
  'commercial_invoice',
  'bill_of_lading',
  'insurance_certificate',
  'certificate_of_origin',
];

function parseDate(value?: string): Date | null {
  if (!value) return null;
  const d = new Date(value);
  return isNaN(d.getTime()) ? null : d;
}

function normalizeString(value?: string): string {
  return (value || '').toLowerCase().trim().replace(/\s+/g, ' ');
}

function normalizePort(value?: string): string {
  return normalizeString(value).replace(/[^a-z0-9]/g, '');
}

function makeDiscrepancy(
  type: Discrepancy['type'],
  severity: Severity,
  field: string,
  expected: unknown,
  actual: unknown,
  message: string,
  documentType?: DocumentType
): Discrepancy {
  return { type, severity, field, expected, actual, message, documentType };
}

export interface ValidationInput {
  lcFields: ExtractedFields;
  documents: IDocument[];
}

export interface ValidationOutput {
  isValid: boolean;
  discrepancies: Discrepancy[];
  rulesExecuted: string[];
}

export function validateLC(input: ValidationInput): ValidationOutput {
  const { lcFields, documents } = input;
  const discrepancies: Discrepancy[] = [];
  const rulesExecuted: string[] = [];

  const uploadedTypes = new Set(documents.map((d) => d.documentType));

  // Rule: Missing Documents
  rulesExecuted.push('missing_documents');
  for (const required of REQUIRED_DOCUMENTS) {
    if (!uploadedTypes.has(required)) {
      discrepancies.push(
        makeDiscrepancy(
          'missing_document',
          'critical',
          'documentType',
          required,
          null,
          `Required document missing: ${required.replace(/_/g, ' ')}`,
          required
        )
      );
    }
  }

  // Rule: Expired LC
  rulesExecuted.push('expired_lc');
  const expiryDate = parseDate(lcFields.expiryDate);
  if (expiryDate && expiryDate < new Date()) {
    discrepancies.push(
      makeDiscrepancy(
        'expired_lc',
        'critical',
        'expiryDate',
        lcFields.expiryDate,
        new Date().toISOString().split('T')[0],
        'Letter of Credit has expired'
      )
    );
  }

  const invoiceDoc = documents.find((d) => d.documentType === 'commercial_invoice');
  const blDoc = documents.find((d) => d.documentType === 'bill_of_lading');
  const invoiceFields = { ...lcFields, ...invoiceDoc?.extractedFields };
  const blFields = blDoc?.extractedFields || {};

  // Rule: Late Shipment
  rulesExecuted.push('late_shipment');
  const shipmentDate = parseDate(blFields.shipmentDate || invoiceFields.shipmentDate);
  const latestShipment = parseDate(lcFields.latestShipmentDate);
  if (shipmentDate && latestShipment && shipmentDate > latestShipment) {
    discrepancies.push(
      makeDiscrepancy(
        'late_shipment',
        'high',
        'shipmentDate',
        lcFields.latestShipmentDate,
        blFields.shipmentDate || invoiceFields.shipmentDate,
        'Shipment date exceeds LC latest shipment date',
        'bill_of_lading'
      )
    );
  }

  // Rule: Overdrawn Amount
  rulesExecuted.push('overdrawn_amount');
  const invoiceAmount = invoiceFields.invoiceAmount ?? invoiceDoc?.extractedFields?.invoiceAmount;
  const lcAmount = lcFields.lcAmount;
  if (invoiceAmount != null && lcAmount != null && invoiceAmount > lcAmount) {
    discrepancies.push(
      makeDiscrepancy(
        'overdrawn_amount',
        'high',
        'invoiceAmount',
        lcAmount,
        invoiceAmount,
        `Invoice amount (${invoiceAmount}) exceeds LC amount (${lcAmount})`,
        'commercial_invoice'
      )
    );
  }

  // Rule: Currency Mismatch
  rulesExecuted.push('currency_mismatch');
  const docCurrency = invoiceFields.currency || invoiceDoc?.extractedFields?.currency;
  if (docCurrency && lcFields.currency && normalizeString(docCurrency) !== normalizeString(lcFields.currency)) {
    discrepancies.push(
      makeDiscrepancy(
        'currency_mismatch',
        'high',
        'currency',
        lcFields.currency,
        docCurrency,
        `Document currency (${docCurrency}) does not match LC currency (${lcFields.currency})`,
        'commercial_invoice'
      )
    );
  }

  // Rule: Port Mismatch
  rulesExecuted.push('port_mismatch');
  const blLoading = blFields.portOfLoading;
  const blDischarge = blFields.portOfDischarge;
  if (blLoading && lcFields.portOfLoading && normalizePort(blLoading) !== normalizePort(lcFields.portOfLoading)) {
    discrepancies.push(
      makeDiscrepancy(
        'port_mismatch',
        'medium',
        'portOfLoading',
        lcFields.portOfLoading,
        blLoading,
        'Port of loading does not match LC terms',
        'bill_of_lading'
      )
    );
  }
  if (blDischarge && lcFields.portOfDischarge && normalizePort(blDischarge) !== normalizePort(lcFields.portOfDischarge)) {
    discrepancies.push(
      makeDiscrepancy(
        'port_mismatch',
        'medium',
        'portOfDischarge',
        lcFields.portOfDischarge,
        blDischarge,
        'Port of discharge does not match LC terms',
        'bill_of_lading'
      )
    );
  }

  // Rule: Beneficiary Mismatch
  rulesExecuted.push('beneficiary_mismatch');
  const invoiceBeneficiary = invoiceDoc?.extractedFields?.beneficiary;
  if (invoiceBeneficiary && lcFields.beneficiary && normalizeString(invoiceBeneficiary) !== normalizeString(lcFields.beneficiary)) {
    discrepancies.push(
      makeDiscrepancy(
        'beneficiary_mismatch',
        'high',
        'beneficiary',
        lcFields.beneficiary,
        invoiceBeneficiary,
        'Beneficiary on invoice does not match LC beneficiary',
        'commercial_invoice'
      )
    );
  }

  return {
    isValid: discrepancies.length === 0,
    discrepancies,
    rulesExecuted,
  };
}
