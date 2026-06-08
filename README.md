# Swash LC — Letter of Credit Validation Platform

Enterprise-grade platform for uploading trade finance documents, extracting structured data via OCR + AI, validating against LC terms, and generating discrepancy reports.

## Architecture

```
┌─────────────┐     ┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│   React     │────▶│   Express   │────▶│  FastAPI    │────▶│   Ollama    │
│  Frontend   │     │   Backend   │     │ AI Service  │     │  (Qwen)     │
└─────────────┘     └──────┬──────┘     └─────────────┘     └─────────────┘
                           │
                           ▼
                    ┌─────────────┐
                    │   MongoDB   │
                    └─────────────┘
```

| Module | Technology | Responsibility |
|--------|------------|----------------|
| **Frontend** | React + TypeScript + MUI | Upload UI, dashboards, reports |
| **Backend** | Node.js + Express | REST API, JWT auth, validation engine, orchestration |
| **AI Service** | Python FastAPI | OCR, field extraction, Ollama-powered explanations |
| **Database** | MongoDB | Users, LC records, documents, validation results, audit logs |
| **Ollama** | Local LLM | Discrepancy explanations and banker observations |

## Quick Start

### Prerequisites

- Docker & Docker Compose
- (Optional) NVIDIA GPU for faster Ollama inference

### Run with Docker

```bash
# Start all services
docker compose up -d --build

# Pull Ollama model (first time only)
docker exec swash-lc-ollama ollama pull qwen2.5:7b

# Access the app
open http://localhost:3000
```

Default credentials: `admin@swashlc.com` / `Admin@123`

### Local Development

```bash
# Backend
cd backend && npm install && npm run dev

# AI Service
cd ai-service && pip install -r requirements.txt && uvicorn app.main:app --reload

# Frontend
cd frontend && npm install && npm run dev
```

## API Documentation

See [docs/API.md](docs/API.md) for full REST API specifications.

## Database Schema

See [docs/DATABASE.md](docs/DATABASE.md) for MongoDB collection designs.

## Deployment

See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for production deployment architecture.

## Document Types Supported

- Letter of Credit (PDF)
- Commercial Invoice
- Bill of Lading
- Insurance Certificate
- Certificate of Origin

## Validation Rules

| Discrepancy | Detection Logic |
|-------------|-----------------|
| Late Shipment | Shipment date > LC latest shipment date |
| Overdrawn Amount | Invoice amount > LC amount |
| Currency Mismatch | Document currency ≠ LC currency |
| Missing Documents | Required doc type not uploaded |
| Expired LC | Current date > LC expiry date |
| Port Mismatch | Loading/discharge ports ≠ LC terms |
| Beneficiary Mismatch | Beneficiary name ≠ LC beneficiary |

## License

Proprietary — Swash LC Platform
