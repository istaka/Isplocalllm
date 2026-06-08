import client from './client';
import type { LCRecord, Document, ValidationResult, AuditLog, User } from '../types';

export const authApi = {
  login: (email: string, password: string) =>
    client.post<{ user: User; token: string }>('/auth/login', { email, password }),
  register: (data: { email: string; password: string; name: string }) =>
    client.post<{ user: User; token: string }>('/auth/register', data),
};

export const lcApi = {
  list: (params?: { page?: number; limit?: number; status?: string }) =>
    client.get<{ records: LCRecord[]; pagination: { page: number; limit: number; total: number; pages: number } }>(
      '/lc',
      { params }
    ),
  get: (id: string) =>
    client.get<{ lc: LCRecord; documents: Document[]; validation: ValidationResult | null }>(`/lc/${id}`),
  create: (data: { referenceNumber: string; description?: string }) =>
    client.post<{ lc: LCRecord }>('/lc', data),
  delete: (id: string) => client.delete(`/lc/${id}`),
  uploadDocument: (id: string, file: File, documentType: string) => {
    const form = new FormData();
    form.append('file', file);
    form.append('documentType', documentType);
    return client.post<{ document: Document }>(`/lc/${id}/documents`, form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
  listDocuments: (id: string) => client.get<{ documents: Document[] }>(`/lc/${id}/documents`),
  process: (id: string) => client.post(`/lc/${id}/process`),
  getStatus: (id: string) => client.get(`/lc/${id}/status`),
  getValidation: (id: string) => client.get<ValidationResult>(`/lc/${id}/validation`),
  generateReport: (id: string) => client.post<{ downloadUrl: string }>(`/lc/${id}/report`),
  downloadReport: (id: string) =>
    client.get(`/lc/${id}/report/download`, { responseType: 'blob' }),
  getAudit: (id: string) => client.get<{ logs: AuditLog[] }>(`/lc/${id}/audit`),
  getGlobalAudit: (params?: { page?: number; limit?: number }) =>
    client.get<{ logs: AuditLog[]; pagination: { page: number; limit: number; total: number } }>(
      '/audit',
      { params }
    ),
};
