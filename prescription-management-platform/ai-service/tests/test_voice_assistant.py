"""
Unit and endpoint tests for Phase 9 Multilingual Voice Assistant.
"""
import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.schemas.explanation import SupportedLanguage
from app.schemas.voice_assistant import (
    VoiceAssistantRequest,
    PatientContextSnapshot,
    VoiceResponseType,
    SafeNavigationAction,
)
from app.services.voice_assistant_service import RuleBasedVoiceAssistantProvider


client = TestClient(app)


def sample_context() -> PatientContextSnapshot:
    return PatientContextSnapshot(
        verifiedPrescriptions=[
            {
                "id": "rx-1",
                "medicines": [
                    {
                        "medicineName": "Amoxicillin",
                        "strength": "500 mg",
                        "dosage": "1 capsule",
                        "frequency": "Twice daily",
                        "duration": "5 days",
                    },
                    {
                        "medicineName": "Paracetamol",
                        "strength": "650 mg",
                        "dosage": "1 tablet",
                        "frequency": "As needed",
                        "duration": "3 days",
                    },
                ],
            }
        ],
        activeSchedules=[
            {
                "id": "sched-1",
                "medicineName": "Amoxicillin",
                "strength": "500 mg",
                "prescribedDosage": "1 capsule",
                "frequency": "Twice daily",
                "patientReminderTimes": ["08:00", "20:00"],
            }
        ],
        todayReminders=[
            {
                "id": "rem-1",
                "medicineName": "Amoxicillin",
                "strength": "500 mg",
                "prescribedDosage": "1 capsule",
                "localTime": "08:00 AM",
                "adherenceStatus": "PENDING",
            }
        ],
        adherenceSummary={
            "totalScheduled": 4,
            "taken": 2,
            "skipped": 1,
            "missed": 0,
            "pending": 1,
            "adherencePercentage": 67,
        },
    )


@pytest.mark.asyncio
async def test_voice_assistant_supports_all_six_languages():
    provider = RuleBasedVoiceAssistantProvider()
    ctx = sample_context()

    for lang in SupportedLanguage:
        req = VoiceAssistantRequest(
            message="Explain my prescription",
            language=lang,
            patient_context=ctx,
        )
        res = await provider.respond(req)
        assert res.language == lang
        assert res.responseType == VoiceResponseType.PRESCRIPTION_INFO
        assert "Amoxicillin" in res.responseText
        assert "500 mg" in res.responseText


@pytest.mark.asyncio
async def test_voice_assistant_followup_and_safety_refusal():
    provider = RuleBasedVoiceAssistantProvider()
    ctx = sample_context()

    # Follow-up about second medicine
    followup = await provider.respond(
        VoiceAssistantRequest(
            message="What about the second one?",
            language=SupportedLanguage.ENGLISH,
            patient_context=ctx,
        )
    )
    assert "Paracetamol" in followup.responseText
    assert "650 mg" in followup.responseText

    # Unsafe dosage modification attempt must be refused
    unsafe = await provider.respond(
        VoiceAssistantRequest(
            message="Can I change my dosage to double?",
            language=SupportedLanguage.ENGLISH,
            patient_context=ctx,
        )
    )
    assert unsafe.safetyBlocked is True
    assert "consult" in unsafe.responseText.lower()


@pytest.mark.asyncio
async def test_voice_assistant_schedule_adherence_and_navigation():
    provider = RuleBasedVoiceAssistantProvider()
    ctx = sample_context()

    sched_res = await provider.respond(
        VoiceAssistantRequest(
            message="What medicines do I need to take today?",
            language=SupportedLanguage.ENGLISH,
            patient_context=ctx,
        )
    )
    assert sched_res.responseType == VoiceResponseType.SCHEDULE_INFO
    assert "Amoxicillin" in sched_res.responseText

    adh_res = await provider.respond(
        VoiceAssistantRequest(
            message="What is my medication adherence summary?",
            language=SupportedLanguage.ENGLISH,
            patient_context=ctx,
        )
    )
    assert adh_res.responseType == VoiceResponseType.ADHERENCE_INFO
    assert "67%" in adh_res.responseText

    nav_res = await provider.respond(
        VoiceAssistantRequest(
            message="Open guardian settings",
            language=SupportedLanguage.ENGLISH,
            patient_context=ctx,
        )
    )
    assert nav_res.responseType == VoiceResponseType.NAVIGATION
    assert nav_res.safeAction == SafeNavigationAction.OPEN_GUARDIAN_SETTINGS


def test_fastapi_voice_assistant_endpoint():
    payload = {
        "message": "What medicines are scheduled today?",
        "language": "te",
        "patient_context": sample_context().model_dump(),
    }
    response = client.post("/api/v1/voice-assistant/respond", json=payload)
    assert response.status_code == 200
    body = response.json()
    assert body["language"] == "te"
    assert body["responseType"] == "SCHEDULE_INFO"
    assert "Amoxicillin" in body["responseText"]
