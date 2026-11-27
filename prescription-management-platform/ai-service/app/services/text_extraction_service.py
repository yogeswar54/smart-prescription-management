"""
AI Text Extraction Service Layer.
Extracts structured prescription details and medications from OCR text.
Implements a pluggable provider abstraction:
- GeminiExtractionProvider: Calls Gemini API with structured medical extraction prompt
- RuleBasedExtractionProvider: High-precision deterministic parser (offline/local fallback)
- MockExtractionProvider: Test fixtures for automated test suites
"""
from abc import ABC, abstractmethod
import json
import re
from typing import List, Tuple, Optional

from app.core.config import settings
from app.core.logging import logger
from app.schemas.extraction import (
    PrescriptionDetails,
    MedicineExtraction,
    ExtractedField,
    FieldStatus,
)
from app.schemas.ocr import OCRResult
from app.services.prescription_parser import PrescriptionParser


class BaseExtractionProvider(ABC):
    """Abstract base provider for structured prescription extraction."""

    @abstractmethod
    async def extract_information(
        self, ocr_result: OCRResult
    ) -> Tuple[PrescriptionDetails, List[MedicineExtraction], str, str]:
        """
        Returns (details, medicines, provider_name, model_name).
        """
        pass


class RuleBasedExtractionProvider(BaseExtractionProvider):
    """High-precision deterministic clinical NLP parser."""

    async def extract_information(
        self, ocr_result: OCRResult
    ) -> Tuple[PrescriptionDetails, List[MedicineExtraction], str, str]:
        details, medicines = PrescriptionParser.parse(ocr_result.fullText)
        return details, medicines, "RuleBased-Clinical-Parser", "regex-clinical-v1"


class GeminiExtractionProvider(BaseExtractionProvider):
    """Gemini API LLM extraction provider."""

    def __init__(self, api_key: str, model_name: str = "gemini-2.5-flash"):
        self.api_key = api_key
        self.model_name = model_name

    async def extract_information(
        self, ocr_result: OCRResult
    ) -> Tuple[PrescriptionDetails, List[MedicineExtraction], str, str]:
        try:
            from google import genai

            client = genai.Client(api_key=self.api_key)

            system_instruction = (
                "You are an expert healthcare document extraction system. "
                "Your task is to extract structured prescription information strictly from the provided OCR text. "
                "\n\nHIPAA & Healthcare Safety Rules:\n"
                "1. NEVER invent, extrapolate, or guess medicine names, strengths, dosages, or durations.\n"
                "2. If a field is not present in the text, set its status to 'NOT_FOUND' and value to null.\n"
                "3. If handwriting or text is ambiguous, illegible, or unclear, set status to 'UNCLEAR', value to the best candidate or null, and provide a clear reason.\n"
                "4. Only assign high confidence (0.85-1.0) when text is explicitly readable.\n"
                "5. Return a valid JSON object matching the requested schema.\n"
                "6. Do not provide medical diagnoses or recommendations."
            )

            prompt = f"""
OCR Extracted Prescription Text:
\"\"\"
{ocr_result.fullText}
\"\"\"

Extract structured JSON strictly with this schema:
{{
  "doctorName": {{"value": "Dr. ...", "status": "EXTRACTED|NOT_FOUND|UNCLEAR", "confidence": 0.95, "sourceText": "..."}},
  "clinicOrHospital": {{"value": "...", "status": "EXTRACTED|NOT_FOUND|UNCLEAR", "confidence": 0.90, "sourceText": "..."}},
  "prescriptionDate": {{"value": "YYYY-MM-DD or string", "status": "EXTRACTED|NOT_FOUND|UNCLEAR", "confidence": 0.95, "sourceText": "..."}},
  "patientName": {{"value": "...", "status": "EXTRACTED|NOT_FOUND|UNCLEAR", "confidence": 0.90, "sourceText": "..."}},
  "generalInstructions": {{"value": "...", "status": "EXTRACTED|NOT_FOUND|UNCLEAR", "confidence": 0.85, "sourceText": "..."}},
  "medicines": [
    {{
      "medicineName": {{"value": "...", "status": "EXTRACTED|UNCLEAR", "confidence": 0.95, "sourceText": "...", "reason": null}},
      "brandName": {{"value": "...", "status": "EXTRACTED|NOT_FOUND", "confidence": 0.90, "sourceText": null}},
      "genericName": {{"value": "...", "status": "EXTRACTED|NOT_FOUND", "confidence": 0.85, "sourceText": null}},
      "strength": {{"value": "500 mg", "status": "EXTRACTED|NOT_FOUND|UNCLEAR", "confidence": 0.92, "sourceText": "500 mg"}},
      "dosage": {{"value": "1 tablet", "status": "EXTRACTED|NOT_FOUND|UNCLEAR", "confidence": 0.90, "sourceText": "1 tab"}},
      "frequency": {{"value": "Twice daily", "status": "EXTRACTED|NOT_FOUND|UNCLEAR", "confidence": 0.90, "sourceText": "BD"}},
      "duration": {{"value": "5 days", "status": "EXTRACTED|NOT_FOUND|UNCLEAR", "confidence": 0.90, "sourceText": "5 days"}},
      "route": {{"value": "Oral", "status": "EXTRACTED|NOT_FOUND", "confidence": 0.88, "sourceText": "Oral"}},
      "timing": {{"value": "After food", "status": "EXTRACTED|NOT_FOUND", "confidence": 0.88, "sourceText": "after meals"}},
      "instructions": {{"value": "...", "status": "EXTRACTED|NOT_FOUND", "confidence": 0.88, "sourceText": "..."}},
      "rawText": "full line text"
    }}
  ]
}}
"""

            response = client.models.generate_content(
                model=self.model_name,
                contents=prompt,
                config={
                    "system_instruction": system_instruction,
                    "response_mime_type": "application/json",
                },
            )

            response_json = json.loads(response.text)
            details = PrescriptionDetails(
                doctorName=ExtractedField(**response_json.get("doctorName", {})),
                clinicOrHospital=ExtractedField(**response_json.get("clinicOrHospital", {})),
                prescriptionDate=ExtractedField(**response_json.get("prescriptionDate", {})),
                patientName=ExtractedField(**response_json.get("patientName", {})),
                generalInstructions=ExtractedField(**response_json.get("generalInstructions", {})),
            )

            medicines: List[MedicineExtraction] = []
            for item in response_json.get("medicines", []):
                med = MedicineExtraction(
                    medicineName=ExtractedField(**item.get("medicineName", {})),
                    brandName=ExtractedField(**item.get("brandName", {})),
                    genericName=ExtractedField(**item.get("genericName", {})),
                    strength=ExtractedField(**item.get("strength", {})),
                    dosage=ExtractedField(**item.get("dosage", {})),
                    frequency=ExtractedField(**item.get("frequency", {})),
                    duration=ExtractedField(**item.get("duration", {})),
                    route=ExtractedField(**item.get("route", {})),
                    timing=ExtractedField(**item.get("timing", {})),
                    instructions=ExtractedField(**item.get("instructions", {})),
                    rawText=item.get("rawText"),
                )
                medicines.append(med)

            return details, medicines, "Gemini-GenAI", self.model_name
        except Exception as e:
            logger.error(f"Gemini AI extraction error: {e}. Falling back to Rule-Based parser.")
            fallback = RuleBasedExtractionProvider()
            details, medicines, p_name, m_name = await fallback.extract_information(ocr_result)
            return details, medicines, f"{p_name} (Gemini fallback)", m_name


class MockExtractionProvider(BaseExtractionProvider):
    """Mock extraction provider for test fixtures and unit tests."""

    async def extract_information(
        self, ocr_result: OCRResult
    ) -> Tuple[PrescriptionDetails, List[MedicineExtraction], str, str]:
        # Parse using deterministic parser on the mock OCR
        details, medicines = PrescriptionParser.parse(ocr_result.fullText)
        return details, medicines, "Mock-Extraction-Provider", "mock-v1"


class ExtractionProviderFactory:
    """Factory selecting the extraction provider based on environment configuration."""

    @staticmethod
    def get_provider(preferred: Optional[str] = None) -> BaseExtractionProvider:
        choice = (preferred or settings.ai_provider).lower()
        api_key = settings.gemini_api_key or settings.ai_api_key

        if choice in ("mock", "test"):
            return MockExtractionProvider()

        if choice == "gemini" and api_key:
            logger.info(f"Using Gemini AI extraction provider ({settings.ai_model})")
            return GeminiExtractionProvider(api_key=api_key, model_name=settings.ai_model)

        logger.info("Using RuleBased-Clinical-Parser (deterministic fallback)")
        return RuleBasedExtractionProvider()
