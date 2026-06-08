import axios from 'axios';
import FormData from 'form-data';
import fs from 'fs';
import { config } from '../config';
import { Discrepancy, DocumentType, ExtractedFields } from '../types';
import logger from '../utils/logger';

const client = axios.create({
  baseURL: config.aiServiceUrl,
  timeout: 120000,
});

export async function extractOcrText(filePath: string): Promise<string> {
  const form = new FormData();
  form.append('file', fs.createReadStream(filePath));

  const response = await client.post<{ text: string }>('/ocr/extract', form, {
    headers: form.getHeaders(),
  });
  return response.data.text;
}

export async function extractFields(
  ocrText: string,
  documentType: DocumentType
): Promise<ExtractedFields> {
  const response = await client.post<{ fields: ExtractedFields }>('/ai/extract-fields', {
    text: ocrText,
    document_type: documentType,
  });
  return response.data.fields;
}

export async function explainDiscrepancies(
  discrepancies: Discrepancy[],
  extractedFields: ExtractedFields
): Promise<{
  bankerObservation: string;
  customerSummary: string;
  discrepancyDetails: string[];
}> {
  const response = await client.post('/ai/explain-discrepancies', {
    discrepancies,
    extracted_fields: extractedFields,
  });
  return {
    bankerObservation: response.data.banker_observation,
    customerSummary: response.data.customer_summary,
    discrepancyDetails: response.data.discrepancy_details || [],
  };
}

export async function checkAiServiceHealth(): Promise<boolean> {
  try {
    const response = await client.get('/health', { timeout: 5000 });
    return response.status === 200;
  } catch (error) {
    logger.warn('AI service health check failed', { error });
    return false;
  }
}
