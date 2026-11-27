"""
Prescription Extraction Schema Definitions.
Structured healthcare information extraction models adhering to safety rules:
- No guessing or hallucination.
- Explicit status tracking: EXTRACTED, UNCLEAR, NOT_FOUND, NEEDS_REVIEW.
- Retains original source text for traceability.
"""
from enum import Enum
from typing import List, Optional
from pydantic import BaseModel, Field
from app.schemas.ocr import OCRResult


class FieldStatus(str, Enum):
    EXTRACTED = "EXTRACTED"
    UNCLEAR = "UNCLEAR"
    NOT_FOUND = "NOT_FOUND"
    NEEDS_REVIEW = "NEEDS_REVIEW"


class ExtractedField(BaseModel):
    value: Optional[str] = Field(default=None, description="Extracted value or null if not found/unclear")
    status: FieldStatus = Field(default=FieldStatus.NOT_FOUND, description="Extraction certainty status")
    confidence: Optional[float] = Field(default=None, ge=0.0, le=1.0, description="Extraction confidence score (0.0 to 1.0)")
    sourceText: Optional[str] = Field(default=None, description="Raw text snippet supporting this field")
    reason: Optional[str] = Field(default=None, description="Explanation if unclear or requiring review")


class MedicineExtraction(BaseModel):
    medicineName: ExtractedField = Field(default_factory=lambda: ExtractedField())
    brandName: ExtractedField = Field(default_factory=lambda: ExtractedField())
    genericName: ExtractedField = Field(default_factory=lambda: ExtractedField())
    strength: ExtractedField = Field(default_factory=lambda: ExtractedField())
    dosage: ExtractedField = Field(default_factory=lambda: ExtractedField())
    frequency: ExtractedField = Field(default_factory=lambda: ExtractedField())
    duration: ExtractedField = Field(default_factory=lambda: ExtractedField())
    route: ExtractedField = Field(default_factory=lambda: ExtractedField())
    timing: ExtractedField = Field(default_factory=lambda: ExtractedField())
    instructions: ExtractedField = Field(default_factory=lambda: ExtractedField())
    rawText: Optional[str] = Field(default=None, description="Raw OCR line or block representing this medicine")
    needsReview: bool = Field(default=False, description="Flagged for manual pharmacist/doctor review")
    reviewReason: Optional[str] = Field(default=None, description="Specific reason why review is needed")


class PrescriptionDetails(BaseModel):
    doctorName: ExtractedField = Field(default_factory=lambda: ExtractedField())
    clinicOrHospital: ExtractedField = Field(default_factory=lambda: ExtractedField())
    prescriptionDate: ExtractedField = Field(default_factory=lambda: ExtractedField())
    patientName: ExtractedField = Field(default_factory=lambda: ExtractedField())
    generalInstructions: ExtractedField = Field(default_factory=lambda: ExtractedField())
    additionalNotes: ExtractedField = Field(default_factory=lambda: ExtractedField())


class PrescriptionAnalysisResponse(BaseModel):
    success: bool = True
    processingStatus: str = Field(..., description="EXTRACTION_COMPLETED, REVIEW_REQUIRED, or FAILED")
    ocrStatus: str = Field(..., description="COMPLETED, UNREADABLE, or FAILED")
    extractionStatus: str = Field(..., description="COMPLETED, PARTIAL, REVIEW_REQUIRED, or FAILED")
    reviewRequired: bool = False
    reviewReasons: List[str] = Field(default_factory=list)
    ocrResult: OCRResult
    prescriptionDetails: PrescriptionDetails
    extractedMedicines: List[MedicineExtraction] = Field(default_factory=list)
    medicineCount: int = 0
    pageCount: int = 1
    providerName: str = "Rule-based/Deterministic"
    modelName: str = "default"
    processingStartedAt: str = ""
    processingCompletedAt: str = ""
    disclaimer: str = (
        "AI-extracted information may contain errors. Always verify prescription details "
        "with your doctor or pharmacist before following them."
    )
