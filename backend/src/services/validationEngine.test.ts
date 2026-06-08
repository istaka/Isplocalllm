import { validateLC } from './validationEngine';
import { IDocument } from '../models';
import { Types } from 'mongoose';

function mockDoc(type: string, fields: Record<string, unknown> = {}): IDocument {
  return {
    documentType: type,
    extractedFields: fields,
  } as unknown as IDocument;
}

describe('ValidationEngine', () => {
  const baseLCFields = {
    lcNumber: 'LC-001',
    beneficiary: 'ABC Trading Co',
    applicant: 'XYZ Imports',
    currency: 'USD',
    lcAmount: 100000,
    expiryDate: '2027-12-31',
    latestShipmentDate: '2026-06-30',
    portOfLoading: 'Shanghai',
    portOfDischarge: 'Rotterdam',
  };

  it('returns valid when all documents present and fields match', () => {
    const documents = [
      mockDoc('letter_of_credit', baseLCFields),
      mockDoc('commercial_invoice', { invoiceAmount: 50000, currency: 'USD', beneficiary: 'ABC Trading Co' }),
      mockDoc('bill_of_lading', { shipmentDate: '2026-05-15', portOfLoading: 'Shanghai', portOfDischarge: 'Rotterdam' }),
      mockDoc('insurance_certificate'),
      mockDoc('certificate_of_origin'),
    ];

    const result = validateLC({ lcFields: baseLCFields, documents });
    expect(result.isValid).toBe(true);
    expect(result.discrepancies).toHaveLength(0);
  });

  it('detects missing documents', () => {
    const documents = [mockDoc('letter_of_credit', baseLCFields)];
    const result = validateLC({ lcFields: baseLCFields, documents });
    expect(result.isValid).toBe(false);
    expect(result.discrepancies.some((d) => d.type === 'missing_document')).toBe(true);
  });

  it('detects late shipment', () => {
    const documents = [
      mockDoc('letter_of_credit', baseLCFields),
      mockDoc('commercial_invoice', { invoiceAmount: 50000, currency: 'USD' }),
      mockDoc('bill_of_lading', { shipmentDate: '2026-08-01' }),
      mockDoc('insurance_certificate'),
      mockDoc('certificate_of_origin'),
    ];
    const result = validateLC({ lcFields: baseLCFields, documents });
    expect(result.discrepancies.some((d) => d.type === 'late_shipment')).toBe(true);
  });

  it('detects overdrawn amount', () => {
    const documents = [
      mockDoc('letter_of_credit', baseLCFields),
      mockDoc('commercial_invoice', { invoiceAmount: 150000, currency: 'USD' }),
      mockDoc('bill_of_lading', { shipmentDate: '2026-05-15' }),
      mockDoc('insurance_certificate'),
      mockDoc('certificate_of_origin'),
    ];
    const result = validateLC({ lcFields: baseLCFields, documents });
    expect(result.discrepancies.some((d) => d.type === 'overdrawn_amount')).toBe(true);
  });

  it('detects currency mismatch', () => {
    const documents = [
      mockDoc('letter_of_credit', baseLCFields),
      mockDoc('commercial_invoice', { invoiceAmount: 50000, currency: 'EUR' }),
      mockDoc('bill_of_lading', { shipmentDate: '2026-05-15' }),
      mockDoc('insurance_certificate'),
      mockDoc('certificate_of_origin'),
    ];
    const result = validateLC({ lcFields: baseLCFields, documents });
    expect(result.discrepancies.some((d) => d.type === 'currency_mismatch')).toBe(true);
  });

  it('detects expired LC', () => {
    const expiredFields = { ...baseLCFields, expiryDate: '2020-01-01' };
    const documents = [
      mockDoc('letter_of_credit', expiredFields),
      mockDoc('commercial_invoice', { invoiceAmount: 50000, currency: 'USD' }),
      mockDoc('bill_of_lading'),
      mockDoc('insurance_certificate'),
      mockDoc('certificate_of_origin'),
    ];
    const result = validateLC({ lcFields: expiredFields, documents });
    expect(result.discrepancies.some((d) => d.type === 'expired_lc')).toBe(true);
  });
});
