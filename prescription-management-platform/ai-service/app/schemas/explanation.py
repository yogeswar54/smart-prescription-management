"""
Prescription Explanation Schema Definitions.
Represents multilingual patient-friendly explanations for verified prescription details.
Supported languages: English (en), Telugu (te), Hindi (hi), Tamil (ta), Kannada (kn), Malayalam (ml).
"""
from enum import Enum
from typing import List, Optional, Dict, Any
from pydantic import BaseModel, Field


class SupportedLanguage(str, Enum):
    ENGLISH = "en"
    TELUGU = "te"
    HINDI = "hi"
    TAMIL = "ta"
    KANNADA = "kn"
    MALAYALAM = "ml"


LANGUAGE_NAMES: Dict[str, str] = {
    "en": "English",
    "te": "తెలుగు (Telugu)",
    "hi": "हिन्दी (Hindi)",
    "ta": "தமிழ் (Tamil)",
    "kn": "ಕನ್ನಡ (Kannada)",
    "ml": "മലയാളം (Malayalam)",
}


class VerifiedMedicineInput(BaseModel):
    medicineName: str = Field(..., description="Medicine name (strictly preserved)")
    brandName: Optional[str] = None
    genericName: Optional[str] = None
    strength: Optional[str] = None
    dosage: Optional[str] = None
    frequency: Optional[str] = None
    duration: Optional[str] = None
    route: Optional[str] = None
    timing: Optional[str] = None
    instructions: Optional[str] = None
    verificationStatus: Optional[str] = "CONFIRMED"
    isUnclear: Optional[bool] = False
    unclearReason: Optional[str] = None


class ExplanationRequest(BaseModel):
    prescriptionId: str
    language: SupportedLanguage = Field(default=SupportedLanguage.ENGLISH)
    doctorName: Optional[str] = None
    clinicOrHospital: Optional[str] = None
    prescriptionDate: Optional[str] = None
    generalInstructions: Optional[str] = None
    verifiedMedicines: List[VerifiedMedicineInput] = Field(default_factory=list)
    unresolvedWarnings: List[str] = Field(default_factory=list)


class MedicineExplanationItem(BaseModel):
    medicineName: str = Field(..., description="Exact medicine name preserved")
    strength: Optional[str] = Field(default=None, description="Exact strength preserved")
    prescribedDosage: Optional[str] = None
    frequency: Optional[str] = None
    duration: Optional[str] = None
    route: Optional[str] = None
    timing: Optional[str] = None
    instructions: Optional[str] = None
    simpleExplanation: str = Field(..., description="Simple explanation in requested language")
    unresolvedFlags: List[str] = Field(default_factory=list)


class PrescriptionExplanationResponse(BaseModel):
    success: bool = True
    prescriptionId: str
    language: str
    languageName: str
    summaryText: str
    medicineExplanations: List[MedicineExplanationItem] = Field(default_factory=list)
    generalAdviceExplanation: Optional[str] = None
    safetyWarning: str = ""
    providerName: str = "RuleBased-Multilingual-Engine"
    modelName: str = "clinical-multilingual-v1"
    generatedAt: str = ""
    disclaimer: str = (
        "These explanations are generated to help you understand your doctor's prescription. "
        "They are not a replacement for medical advice. If any instruction is unclear, "
        "contact your doctor or pharmacist before taking action."
    )
