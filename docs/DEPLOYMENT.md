# Deployment Architecture

## Production Topology

```
                    ┌──────────────────────────────────────────┐
                    │              Load Balancer               │
                    │         (nginx / AWS ALB / Traefik)    │
                    └───────────────┬──────────────────────────┘
                                    │
              ┌─────────────────────┼─────────────────────┐
              │                     │                     │
              ▼                     ▼                     ▼
     ┌────────────────┐   ┌────────────────┐   ┌────────────────┐
     │   Frontend     │   │   Backend      │   │   AI Service   │
     │   (nginx)      │   │   (Express)    │   │   (FastAPI)    │
     │   :80          │   │   :4000        │   │   :8000        │
     └────────────────┘   └───────┬────────┘   └───────┬────────┘
                                  │                     │
                                  ▼                     ▼
                         ┌────────────────┐   ┌────────────────┐
                         │   MongoDB      │   │   Ollama       │
                         │   Replica Set  │   │   (GPU node)   │
                         └────────────────┘   └────────────────┘
```

## Environment Variables

### Backend

| Variable | Description | Example |
|----------|-------------|---------|
| `MONGODB_URI` | MongoDB connection string | `mongodb://user:pass@host:27017/swash_lc` |
| `JWT_SECRET` | JWT signing secret (32+ chars) | Strong random string |
| `JWT_EXPIRES_IN` | Token expiry | `24h` |
| `AI_SERVICE_URL` | Internal AI service URL | `http://ai-service:8000` |
| `UPLOAD_DIR` | File upload directory | `/app/uploads` |
| `CORS_ORIGIN` | Allowed frontend origin | `https://lc.company.com` |

### AI Service

| Variable | Description | Example |
|----------|-------------|---------|
| `OLLAMA_BASE_URL` | Ollama API endpoint | `http://ollama:11434` |
| `OLLAMA_MODEL` | Model name | `qwen2.5:7b` |
| `OCR_ENGINE` | `tesseract` or `paddleocr` | `tesseract` |

## Scaling Strategy

| Service | Scaling | Notes |
|---------|---------|-------|
| Frontend | Horizontal (CDN + static) | Stateless, cache aggressively |
| Backend | Horizontal | Stateless; shared MongoDB + volume for uploads |
| AI Service | Horizontal (queue-based) | CPU/GPU intensive; use job queue for OCR |
| Ollama | Vertical (GPU) | One GPU instance per model; consider model caching |
| MongoDB | Replica set | 3-node minimum for production |

## Security Checklist

- [ ] Change default JWT secret and MongoDB credentials
- [ ] Enable TLS at load balancer
- [ ] Restrict MongoDB to internal network
- [ ] Set file upload size limits (default: 20MB)
- [ ] Enable rate limiting on auth endpoints
- [ ] Rotate JWT secrets periodically
- [ ] Audit log retention policy (90+ days)

## Monitoring

Recommended stack:
- **Logs:** Winston (backend) + structlog (AI) → ELK or CloudWatch
- **Metrics:** Prometheus + Grafana
- **Health:** `/health` endpoints on all services
- **Alerts:** Failed validations spike, OCR errors, Ollama downtime

## Backup

- MongoDB: daily snapshots via `mongodump` or Atlas backup
- Uploads: S3/MinIO sync for document files
- Reports: same storage as uploads

## CI/CD Pipeline

```
git push → lint + test → build images → push to registry → deploy staging → smoke test → deploy prod
```

Each service has its own `Dockerfile` and can be deployed independently (microservice-ready).
