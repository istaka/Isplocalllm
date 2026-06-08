import pytest
from app.services.ollama_service import _regex_extract_fields, _camel_case_fields


SAMPLE_LC_TEXT = """
Letter of Credit No: LC-2026-00123
Beneficiary: ABC Trading Company Ltd
Applicant: XYZ Imports Inc
Currency: USD
LC Amount: 150,000.00
Expiry Date: 2027-06-30
Latest Shipment: 2026-12-31
Port of Loading: Shanghai, China
Port of Discharge: Rotterdam, Netherlands
"""

SAMPLE_INVOICE_TEXT = """
Commercial Invoice
Invoice No: INV-98765
Beneficiary: ABC Trading Company Ltd
Amount: USD 75,000.00
Currency: USD
Shipment Date: 2026-05-15
"""


def test_regex_extract_lc_fields():
    fields = _regex_extract_fields(SAMPLE_LC_TEXT, "letter_of_credit")
    assert "lcNumber" in fields or "beneficiary" in fields


def test_regex_extract_invoice_fields():
    fields = _regex_extract_fields(SAMPLE_INVOICE_TEXT, "commercial_invoice")
    assert fields.get("currency") == "USD" or fields.get("invoiceNumber") is not None


def test_camel_case_conversion():
    data = {"lc_number": "LC-001", "invoice_amount": 50000}
    result = _camel_case_fields(data)
    assert result["lcNumber"] == "LC-001"
    assert result["invoiceAmount"] == 50000
