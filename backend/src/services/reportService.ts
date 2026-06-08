import PDFDocument from 'pdfkit';
import fs from 'fs';
import path from 'path';
import { config } from '../config';
import { ILCRecord } from '../models';
import { IValidationResult } from '../models/ValidationResult';

if (!fs.existsSync(config.reportsDir)) {
  fs.mkdirSync(config.reportsDir, { recursive: true });
}

export async function generateDiscrepancyReport(
  lcRecord: ILCRecord,
  validation: IValidationResult
): Promise<string> {
  const filename = `report-${lcRecord.referenceNumber}-${Date.now()}.pdf`;
  const filePath = path.join(config.reportsDir, filename);

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 50 });
    const stream = fs.createWriteStream(filePath);

    doc.pipe(stream);

    // Header
    doc.fontSize(20).text('Letter of Credit Discrepancy Report', { align: 'center' });
    doc.moveDown();
    doc.fontSize(12).text(`Reference: ${lcRecord.referenceNumber}`);
    doc.text(`Generated: ${new Date().toISOString()}`);
    doc.text(`Status: ${validation.isValid ? 'COMPLIANT' : 'DISCREPANCIES FOUND'}`);
    doc.moveDown();

    // Extracted Fields
    doc.fontSize(14).text('Extracted LC Fields', { underline: true });
    doc.moveDown(0.5);
    const fields = lcRecord.extractedFields;
    const fieldEntries: [string, unknown][] = [
      ['LC Number', fields.lcNumber],
      ['Beneficiary', fields.beneficiary],
      ['Applicant', fields.applicant],
      ['Invoice Number', fields.invoiceNumber],
      ['Invoice Amount', fields.invoiceAmount],
      ['Currency', fields.currency],
      ['Shipment Date', fields.shipmentDate],
      ['Expiry Date', fields.expiryDate],
      ['Port of Loading', fields.portOfLoading],
      ['Port of Discharge', fields.portOfDischarge],
    ];
    for (const [label, value] of fieldEntries) {
      if (value != null) doc.fontSize(10).text(`${label}: ${value}`);
    }
    doc.moveDown();

    // Discrepancies
    doc.fontSize(14).text(`Discrepancies (${validation.discrepancies.length})`, { underline: true });
    doc.moveDown(0.5);
    if (validation.discrepancies.length === 0) {
      doc.fontSize(10).text('No discrepancies found. Documents are compliant with LC terms.');
    } else {
      validation.discrepancies.forEach((d, i) => {
        doc.fontSize(11).text(`${i + 1}. [${d.severity.toUpperCase()}] ${d.type.replace(/_/g, ' ')}`);
        doc.fontSize(10).text(`   ${d.message}`);
        doc.text(`   Expected: ${d.expected} | Actual: ${d.actual}`);
        doc.moveDown(0.3);
      });
    }
    doc.moveDown();

    // AI Explanations
    if (lcRecord.aiExplanations) {
      doc.fontSize(14).text('Banker Observation', { underline: true });
      doc.moveDown(0.5);
      doc.fontSize(10).text(lcRecord.aiExplanations.bankerObservation || 'N/A', { align: 'justify' });
      doc.moveDown();
      doc.fontSize(14).text('Customer Summary', { underline: true });
      doc.moveDown(0.5);
      doc.fontSize(10).text(lcRecord.aiExplanations.customerSummary || 'N/A', { align: 'justify' });
    }

    doc.end();

    stream.on('finish', () => resolve(filePath));
    stream.on('error', reject);
  });
}
