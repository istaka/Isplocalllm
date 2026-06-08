# REST API Specification

Base URL: `http://localhost:4000/api`

## Authentication

All endpoints except `/auth/*` and `/health` require:

```
Authorization: Bearer <jwt_token>
```

---

## Auth

### POST /auth/register

Register a new user.

**Body:**
```json
{
  "email": "user@company.com",
  "password": "SecurePass123",
  "name": "John Doe",
  "role": "analyst"
}
```

**Roles:** `admin`, `analyst`, `viewer`

**Response 201:**
```json
{
  "user": { "id": "...", "email": "...", "name": "...", "role": "analyst" },
  "token": "eyJ..."
}
```

### POST /auth/login

**Body:**
```json
{
  "email": "admin@swashlc.com",
  "password": "Admin@123"
}
```

**Response 200:** Same as register.

---

## LC Records

### POST /lc

Create a new LC validation case.

**Body:**
```json
{
  "referenceNumber": "LC-2026-001",
  "description": "Export shipment to Rotterdam"
}
```

### GET /lc

List all LC records (paginated).

**Query:** `page=1&limit=20&status=pending|processing|validated|failed`

### GET /lc/:id

Get LC record with documents, extracted data, and validation results.

### DELETE /lc/:id

Delete LC record and associated data (admin only).

---

## Documents

### POST /lc/:id/documents

Upload a document (multipart/form-data).

**Fields:**
- `file` — PDF or image file
- `documentType` — `letter_of_credit` | `commercial_invoice` | `bill_of_lading` | `insurance_certificate` | `certificate_of_origin`

**Response 201:**
```json
{
  "document": {
    "id": "...",
    "documentType": "commercial_invoice",
    "filename": "invoice.pdf",
    "status": "uploaded"
  }
}
```

### GET /lc/:id/documents

List documents for an LC record.

---

## Processing

### POST /lc/:id/process

Trigger full pipeline: OCR → AI extraction → validation.

**Response 202:**
```json
{
  "message": "Processing started",
  "lcId": "...",
  "status": "processing"
}
```

### GET /lc/:id/status

Get processing status.

---

## Validation

### GET /lc/:id/validation

Get validation results and discrepancies.

**Response 200:**
```json
{
  "isValid": false,
  "discrepancies": [
    {
      "type": "late_shipment",
      "severity": "high",
      "field": "shipmentDate",
      "expected": "2026-03-15",
      "actual": "2026-03-20",
      "message": "Shipment date exceeds LC latest shipment date"
    }
  ],
  "extractedFields": { ... },
  "aiExplanations": {
    "bankerObservation": "...",
    "customerSummary": "..."
  }
}
```

### POST /lc/:id/validate

Re-run validation only (without re-processing OCR).

---

## Reports

### POST /lc/:id/report

Generate PDF discrepancy report.

**Response 201:**
```json
{
  "reportId": "...",
  "downloadUrl": "/api/lc/:id/report/download"
}
```

### GET /lc/:id/report/download

Download generated PDF report.

---

## Audit

### GET /lc/:id/audit

Get audit trail for an LC record.

### GET /audit

Global audit log (admin only). Query: `page=1&limit=50`

---

## Health

### GET /health

```json
{ "status": "ok", "services": { "mongodb": "connected", "aiService": "reachable" } }
```

---

## AI Service (Internal)

Base URL: `http://localhost:8000`

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/health` | GET | Health check |
| `/ocr/extract` | POST | Extract text from document |
| `/ai/extract-fields` | POST | Extract structured LC fields |
| `/ai/explain-discrepancies` | POST | Generate banker/customer explanations |
