"""
Pydantic schemas for Phase 9 Multilingual AI Voice Assistant.
"""
from enum import Enum
from typing import List, Optional, Dict, Any
from pydantic import BaseModel, Field

from app.schemas.explanation import SupportedLanguage


class VoiceResponseType(str, Enum):
    TEXT = "TEXT"
    PRESCRIPTION_INFO = "PRESCRIPTION_INFO"
    SCHEDULE_INFO = "SCHEDULE_INFO"
    ADHERENCE_INFO = "ADHERENCE_INFO"
    NAVIGATION = "NAVIGATION"


class SafeNavigationAction(str, Enum):
    OPEN_PRESCRIPTIONS = "OPEN_PRESCRIPTIONS"
    OPEN_MEDICATION_SCHEDULE = "OPEN_MEDICATION_SCHEDULE"
    OPEN_MEDICATION_HISTORY = "OPEN_MEDICATION_HISTORY"
    OPEN_GUARDIAN_SETTINGS = "OPEN_GUARDIAN_SETTINGS"
    OPEN_PROFILE = "OPEN_PROFILE"


class VoiceMessageContext(BaseModel):
    sender: str = Field(..., description="PATIENT or ASSISTANT")
    messageText: str = Field(..., max_length=2000)
    responseType: Optional[str] = "TEXT"


class PatientContextSnapshot(BaseModel):
    verifiedPrescriptions: List[Dict[str, Any]] = Field(default_factory=list)
    activeSchedules: List[Dict[str, Any]] = Field(default_factory=list)
    todayReminders: List[Dict[str, Any]] = Field(default_factory=list)
    adherenceSummary: Dict[str, Any] = Field(default_factory=dict)
    recentAdherence: List[Dict[str, Any]] = Field(default_factory=list)


class VoiceAssistantRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=1000)
    language: SupportedLanguage = SupportedLanguage.ENGLISH
    conversation_history: List[VoiceMessageContext] = Field(default_factory=list)
    patient_context: PatientContextSnapshot = Field(default_factory=PatientContextSnapshot)


class VoiceAssistantResponse(BaseModel):
    responseText: str
    language: SupportedLanguage
    responseType: VoiceResponseType = VoiceResponseType.TEXT
    safeAction: Optional[SafeNavigationAction] = None
    referencedRecordId: Optional[str] = None
    providerName: str = "rule_based"
    safetyBlocked: bool = False
