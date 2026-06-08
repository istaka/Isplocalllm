import json
import re
import httpx
from app.config import settings
from app.logger import logger

FIELD_EXTRACTION_PROMPT = """You are a trade finance document analyst. Extract structured fields from the following {document_type} document text.

Return ONLY valid JSON with these keys (use null if not found):
{{
  "lc_number": "string",
  "beneficiary": "string",
  "applicant": "string",
  "invoice_number": "string",
  "invoice_amount": number,
  "currency": "string (3-letter ISO code)",
  "shipment_date": "YYYY-MM-DD",
  "expiry_date": "YYYY-MM-DD",
  "port_of_loading": "string",
  "port_of_discharge": "string",
  "latest_shipment_date": "YYYY-MM-DD",
  "lc_amount": number
}}

Document text:
{text}
"""

EXPLANATION_PROMPT = """You are a senior trade finance banker. Analyze these Letter of Credit discrepancies and provide:

1. A formal banker observation (professional, technical language for internal bank use)
2. A customer-facing summary (clear, actionable language for the exporter)
3. Individual explanations for each discrepancy

Discrepancies:
{discrepancies}

Extracted LC Fields:
{fields}

Return ONLY valid JSON:
{{
  "banker_observation": "string",
  "customer_summary": "string",
  "discrepancy_details": ["string", ...]
}}
"""


async def check_ollama_health() -> bool:
    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            response = await client.get(f"{settings.ollama_base_url}/api/tags")
            return response.status_code == 200
    except Exception:
        return False


async def _call_ollama(prompt: str) -> str:
    async with httpx.AsyncClient(timeout=120.0) as client:
        response = await client.post(
            f"{settings.ollama_base_url}/api/generate",
            json={
                "model": settings.ollama_model,
                "prompt": prompt,
                "stream": False,
                "options": {"temperature": 0.1, "num_predict": 2048},
            },
        )
        response.raise_for_status()
        return response.json().get("response", "")


def _parse_json_from_response(text: str) -> dict:
    # Try direct parse
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        pass

    # Extract JSON block from markdown or mixed text
    match = re.search(r"\{[\s\S]*\}", text)
    if match:
        try:
            return json.loads(match.group())
        except json.JSONDecodeError:
            pass

    return {}


def _camel_case_fields(data: dict) -> dict:
    mapping = {
        "lc_number": "lcNumber",
        "beneficiary": "beneficiary",
        "applicant": "applicant",
        "invoice_number": "invoiceNumber",
        "invoice_amount": "invoiceAmount",
        "currency": "currency",
        "shipment_date": "shipmentDate",
        "expiry_date": "expiryDate",
        "port_of_loading": "portOfLoading",
        "port_of_discharge": "portOfDischarge",
        "latest_shipment_date": "latestShipmentDate",
        "lc_amount": "lcAmount",
    }
    result = {}
    for snake, camel in mapping.items():
        if snake in data and data[snake] is not None:
            result[camel] = data[snake]
    return result


async def extract_fields(text: str, document_type: str) -> dict:
    ollama_ok = await check_ollama_health()

    if ollama_ok:
        try:
            prompt = FIELD_EXTRACTION_PROMPT.format(
                document_type=document_type.replace("_", " "),
                text=text[:8000],
            )
            response = await _call_ollama(prompt)
            parsed = _parse_json_from_response(response)
            if parsed:
                logger.info("fields_extracted_via_ollama", document_type=document_type)
                return _camel_case_fields(parsed)
        except Exception as e:
            logger.warning("ollama_extraction_failed", error=str(e))

    # Fallback: regex-based extraction
    return _regex_extract_fields(text, document_type)


def _regex_extract_fields(text: str, document_type: str) -> dict:
    fields: dict = {}
    patterns = {
        "lcNumber": r"(?:LC\s*(?:No|Number|#)?[:\s]*)([A-Z0-9\-/]+)",
        "beneficiary": r"(?:Beneficiary[:\s]*)([^\n]+)",
        "applicant": r"(?:Applicant[:\s]*)([^\n]+)",
        "invoiceNumber": r"(?:Invoice\s*(?:No|Number|#)?[:\s]*)([A-Z0-9\-/]+)",
        "invoiceAmount": r"(?:Amount|Total|Value)[:\s]*(?:USD|EUR|GBP)?\s*([\d,]+\.?\d*)",
        "currency": r"(?:Currency[:\s]*|Amount in\s*)([A-Z]{3})",
        "shipmentDate": r"(?:Shipment\s*Date|Date\s*of\s*Shipment)[:\s]*(\d{4}[-/]\d{2}[-/]\d{2})",
        "expiryDate": r"(?:Expiry\s*Date|Expires)[:\s]*(\d{4}[-/]\d{2}[-/]\d{2})",
        "portOfLoading": r"(?:Port\s*of\s*Loading|Loading\s*Port)[:\s]*([^\n]+)",
        "portOfDischarge": r"(?:Port\s*of\s*Discharge|Discharge\s*Port)[:\s]*([^\n]+)",
        "latestShipmentDate": r"(?:Latest\s*Shipment|Last\s*Shipment)[:\s]*(\d{4}[-/]\d{2}[-/]\d{2})",
        "lcAmount": r"(?:LC\s*Amount|Credit\s*Amount)[:\s]*(?:USD|EUR|GBP)?\s*([\d,]+\.?\d*)",
    }

    for field, pattern in patterns.items():
        match = re.search(pattern, text, re.IGNORECASE)
        if match:
            value = match.group(1).strip()
            if field in ("invoiceAmount", "lcAmount"):
                try:
                    fields[field] = float(value.replace(",", ""))
                except ValueError:
                    fields[field] = value
            else:
                fields[field] = value.replace("/", "-") if "Date" in field else value

    logger.info("fields_extracted_via_regex", document_type=document_type, field_count=len(fields))
    return fields


async def explain_discrepancies(discrepancies: list, extracted_fields: dict) -> dict:
    ollama_ok = await check_ollama_health()

    if ollama_ok and discrepancies:
        try:
            prompt = EXPLANATION_PROMPT.format(
                discrepancies=json.dumps(discrepancies, indent=2),
                fields=json.dumps(extracted_fields, indent=2),
            )
            response = await _call_ollama(prompt)
            parsed = _parse_json_from_response(response)
            if parsed.get("banker_observation"):
                return {
                    "banker_observation": parsed["banker_observation"],
                    "customer_summary": parsed.get("customer_summary", ""),
                    "discrepancy_details": parsed.get("discrepancy_details", []),
                }
        except Exception as e:
            logger.warning("ollama_explanation_failed", error=str(e))

    # Fallback: template-based explanations
    details = [d.get("message", str(d)) for d in discrepancies]
    count = len(discrepancies)
    return {
        "banker_observation": (
            f"Document examination revealed {count} discrepanc{'y' if count == 1 else 'ies'} "
            f"against the Letter of Credit terms. "
            f"Presenting bank should notify the applicant and seek waiver instructions."
        ),
        "customer_summary": (
            f"We found {count} issue{'s' if count != 1 else ''} with your documents. "
            f"Please review the discrepancy list and contact your bank for resolution options."
        ),
        "discrepancy_details": details,
    }
