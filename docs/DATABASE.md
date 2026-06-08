# MongoDB Database Schema

Database: `swash_lc`

---

## Collection: `users`

```javascript
{
  _id: ObjectId,
  email: String,          // unique, indexed
  passwordHash: String,
  name: String,
  role: String,           // "admin" | "analyst" | "viewer"
  isActive: Boolean,
  createdAt: Date,
  updatedAt: Date
}
```

**Indexes:** `{ email: 1 }` unique

---

## Collection: `lc_records`

```javascript
{
  _id: ObjectId,
  referenceNumber: String,    // unique, indexed
  description: String,
  status: String,             // "pending" | "processing" | "validated" | "failed"
  createdBy: ObjectId,        // ref users
  extractedFields: {
    lcNumber: String,
    beneficiary: String,
    applicant: String,
    invoiceNumber: String,
    invoiceAmount: Number,
    currency: String,
    shipmentDate: Date,
    expiryDate: Date,
    portOfLoading: String,
    portOfDischarge: String,
    latestShipmentDate: Date,
    lcAmount: Number
  },
  validationResult: {
    isValid: Boolean,
    validatedAt: Date,
    discrepancyCount: Number
  },
  aiExplanations: {
    bankerObservation: String,
    customerSummary: String,
    discrepancyDetails: [String]
  },
  reportPath: String,
  createdAt: Date,
  updatedAt: Date
}
```

**Indexes:**
- `{ referenceNumber: 1 }` unique
- `{ createdBy: 1, createdAt: -1 }`
- `{ status: 1 }`

---

## Collection: `documents`

```javascript
{
  _id: ObjectId,
  lcRecordId: ObjectId,       // ref lc_records, indexed
  documentType: String,       // letter_of_credit | commercial_invoice | bill_of_lading | insurance_certificate | certificate_of_origin
  filename: String,
  originalName: String,
  mimeType: String,
  filePath: String,
  fileSize: Number,
  status: String,             // uploaded | ocr_processing | ocr_complete | extraction_complete | failed
  ocrText: String,
  extractedFields: Object,    // per-document extracted fields
  errorMessage: String,
  uploadedBy: ObjectId,
  createdAt: Date,
  updatedAt: Date
}
```

**Indexes:**
- `{ lcRecordId: 1, documentType: 1 }`
- `{ lcRecordId: 1, createdAt: -1 }`

---

## Collection: `validation_results`

```javascript
{
  _id: ObjectId,
  lcRecordId: ObjectId,       // ref lc_records, indexed
  isValid: Boolean,
  discrepancies: [{
    type: String,             // late_shipment | overdrawn_amount | currency_mismatch | missing_document | expired_lc | port_mismatch | beneficiary_mismatch
    severity: String,         // low | medium | high | critical
    field: String,
    expected: Mixed,
    actual: Mixed,
    message: String,
    documentType: String
  }],
  rulesExecuted: [String],
  executedAt: Date,
  executedBy: ObjectId
}
```

**Indexes:** `{ lcRecordId: 1, executedAt: -1 }`

---

## Collection: `audit_logs`

```javascript
{
  _id: ObjectId,
  lcRecordId: ObjectId,       // optional, indexed
  userId: ObjectId,           // ref users
  action: String,             // lc_created | document_uploaded | ocr_started | validation_run | report_generated | user_login | ...
  entityType: String,         // lc_record | document | validation | user
  entityId: ObjectId,
  details: Object,
  ipAddress: String,
  userAgent: String,
  createdAt: Date
}
```

**Indexes:**
- `{ lcRecordId: 1, createdAt: -1 }`
- `{ userId: 1, createdAt: -1 }`
- `{ createdAt: -1 }`

---

## Entity Relationships

```
users ──creates──▶ lc_records
                      │
                      ├──has many──▶ documents
                      ├──has many──▶ validation_results
                      └──tracked in──▶ audit_logs
```
