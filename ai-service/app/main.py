import os
import shutil
import uuid
from pathlib import Path

from fastapi import FastAPI, File, UploadFile, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.logger import logger
from app.schemas import (
    ExtractFieldsRequest,
    ExtractFieldsResponse,
    ExplainDiscrepanciesRequest,
    ExplainDiscrepanciesResponse,
    HealthResponse,
    OcrResponse,
)
from app.services.ocr_service import extract_text
from app.services.ollama_service import (
    check_ollama_health,
    extract_fields,
    explain_discrepancies,
)

app = FastAPI(
    title="Swash LC AI Service",
    description="OCR and AI extraction service for Letter of Credit validation",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

Path(settings.upload_dir).mkdir(parents=True, exist_ok=True)


@app.get("/health", response_model=HealthResponse)
async def health():
    ollama_ok = await check_ollama_health()
    return HealthResponse(
        status="ok",
        ocr_engine=settings.ocr_engine,
        ollama_model=settings.ollama_model,
        ollama_reachable=ollama_ok,
    )


@app.post("/ocr/extract", response_model=OcrResponse)
async def ocr_extract(file: UploadFile = File(...)):
    if not file.filename:
        raise HTTPException(status_code=400, detail="No filename provided")

    ext = Path(file.filename).suffix
    temp_path = os.path.join(settings.upload_dir, f"{uuid.uuid4()}{ext}")

    try:
        with open(temp_path, "wb") as f:
            shutil.copyfileobj(file.file, f)

        text, pages = extract_text(temp_path, file.content_type)
        return OcrResponse(text=text, page_count=pages, engine=settings.ocr_engine)
    except Exception as e:
        logger.error("ocr_failed", error=str(e))
        raise HTTPException(status_code=500, detail=f"OCR failed: {str(e)}")
    finally:
        if os.path.exists(temp_path):
            os.remove(temp_path)


@app.post("/ai/extract-fields", response_model=ExtractFieldsResponse)
async def ai_extract_fields(request: ExtractFieldsRequest):
    if not request.text.strip():
        raise HTTPException(status_code=400, detail="Empty text provided")

    fields = await extract_fields(request.text, request.document_type)
    return ExtractFieldsResponse(fields=fields)


@app.post("/ai/explain-discrepancies", response_model=ExplainDiscrepanciesResponse)
async def ai_explain_discrepancies(request: ExplainDiscrepanciesRequest):
    result = await explain_discrepancies(request.discrepancies, request.extracted_fields)
    return ExplainDiscrepanciesResponse(**result)
