from pydantic import BaseModel, Field
from typing import Optional


class ExtractedFields(BaseModel):
    lc_number: Optional[str] = None
    beneficiary: Optional[str] = None
    applicant: Optional[str] = None
    invoice_number: Optional[str] = None
    invoice_amount: Optional[float] = None
    currency: Optional[str] = None
    shipment_date: Optional[str] = None
    expiry_date: Optional[str] = None
    port_of_loading: Optional[str] = None
    port_of_discharge: Optional[str] = None
    latest_shipment_date: Optional[str] = None
    lc_amount: Optional[float] = None


class OcrResponse(BaseModel):
    text: str
    page_count: int = 1
    engine: str


class ExtractFieldsRequest(BaseModel):
    text: str
    document_type: str


class ExtractFieldsResponse(BaseModel):
    fields: dict


class Discrepancy(BaseModel):
    type: str
    severity: str
    field: str
    expected: Optional[str] = None
    actual: Optional[str] = None
    message: str


class ExplainDiscrepanciesRequest(BaseModel):
    discrepancies: list[dict]
    extracted_fields: dict = Field(default_factory=dict)


class ExplainDiscrepanciesResponse(BaseModel):
    banker_observation: str
    customer_summary: str
    discrepancy_details: list[str] = Field(default_factory=list)


class HealthResponse(BaseModel):
    status: str
    ocr_engine: str
    ollama_model: str
    ollama_reachable: bool
