import os
import tempfile
from pathlib import Path

from app.config import settings
from app.logger import logger

try:
    import pytesseract
    from PIL import Image
    from pdf2image import convert_from_path
    OCR_AVAILABLE = True
except ImportError:
    OCR_AVAILABLE = False


def extract_text_from_image(image_path: str) -> str:
    if not OCR_AVAILABLE:
        raise RuntimeError("OCR dependencies not installed")
    image = Image.open(image_path)
    text = pytesseract.image_to_string(image, lang="eng")
    return text.strip()


def extract_text_from_pdf(pdf_path: str) -> tuple[str, int]:
    if not OCR_AVAILABLE:
        raise RuntimeError("OCR dependencies not installed")

    with tempfile.TemporaryDirectory() as tmpdir:
        images = convert_from_path(pdf_path, dpi=200, output_folder=tmpdir)
        texts = []
        for i, image in enumerate(images):
            page_text = pytesseract.image_to_string(image, lang="eng")
            texts.append(f"--- Page {i + 1} ---\n{page_text.strip()}")
        return "\n\n".join(texts), len(images)


def extract_text(file_path: str, mime_type: str | None = None) -> tuple[str, int]:
    ext = Path(file_path).suffix.lower()
    logger.info("ocr_started", file=file_path, engine=settings.ocr_engine)

    if ext == ".pdf" or mime_type == "application/pdf":
        text, pages = extract_text_from_pdf(file_path)
    elif ext in (".png", ".jpg", ".jpeg", ".tiff", ".tif"):
        text = extract_text_from_image(file_path)
        pages = 1
    else:
        raise ValueError(f"Unsupported file type: {ext}")

    logger.info("ocr_completed", pages=pages, text_length=len(text))
    return text, pages
