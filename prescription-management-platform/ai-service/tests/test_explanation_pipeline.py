"""
Test Suite for Multilingual Patient Explanation Service (Phase 6).
Verifies:
- Explanation generation across all 6 languages (en, te, hi, ta, kn, ml)
- Strict preservation of medicine names, numerical strengths, and units
- Handling of unclear or missing instructions
- FastAPI endpoint POST /api/v1/prescription/explain
"""
import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.schemas.explanation import (
    ExplanationRequest,
    VerifiedMedicineInput,
    SupportedLanguage,
)
from app.services.explanation_service import RuleBasedMultilingualExplanationProvider


class TestMultilingualExplanations:
    @pytest.fixture
    def sample_request(self):
        return ExplanationRequest(
            prescriptionId="rx-123456",
            language=SupportedLanguage.ENGLISH,
            doctorName="Dr. Sneha Patel, MD",
            clinicOrHospital="Apollo Clinic",
            prescriptionDate="2026-11-20",
            generalInstructions="Drink warm fluids. Rest for 3 days.",
            verifiedMedicines=[
                VerifiedMedicineInput(
                    medicineName="Amoxicillin",
                    strength="500 mg",
                    dosage="1 tablet",
                    frequency="Twice daily",
                    duration="5 days",
                    timing="After food",
                    route="Oral",
                ),
                VerifiedMedicineInput(
                    medicineName="Paracetamol",
                    strength="650 mg",
                    dosage="1 tablet",
                    frequency="As needed (when required)",
                    duration="3 days",
                    timing="After food",
                    route="Oral",
                ),
            ],
        )

    @pytest.mark.asyncio
    async def test_explanation_in_all_six_languages(self, sample_request):
        provider = RuleBasedMultilingualExplanationProvider()

        for lang in [
            SupportedLanguage.ENGLISH,
            SupportedLanguage.TELUGU,
            SupportedLanguage.HINDI,
            SupportedLanguage.TAMIL,
            SupportedLanguage.KANNADA,
            SupportedLanguage.MALAYALAM,
        ]:
            sample_request.language = lang
            res = await provider.generate_explanation(sample_request)

            assert res.success is True
            assert res.language == lang.value
            assert len(res.medicineExplanations) == 2

            # Critical Medical Safety Checks:
            # 1. Medicine name MUST be preserved exactly
            assert res.medicineExplanations[0].medicineName == "Amoxicillin"
            assert res.medicineExplanations[1].medicineName == "Paracetamol"

            # 2. Strength must be preserved
            assert res.medicineExplanations[0].strength == "500 mg"
            assert res.medicineExplanations[1].strength == "650 mg"

            # 3. Simple explanation must exist and contain the medicine name
            explanation_text = res.medicineExplanations[0].simpleExplanation
            assert "Amoxicillin" in explanation_text
            assert "500 mg" in explanation_text
            assert len(explanation_text) > 10

    @pytest.mark.asyncio
    async def test_unclear_medicine_generates_warning(self, sample_request):
        provider = RuleBasedMultilingualExplanationProvider()
        sample_request.language = SupportedLanguage.ENGLISH
        sample_request.verifiedMedicines = [
            VerifiedMedicineInput(
                medicineName="UnknownDrug",
                isUnclear=True,
                unclearReason="Handwriting was unreadable on paper",
            )
        ]

        res = await provider.generate_explanation(sample_request)
        explanation = res.medicineExplanations[0].simpleExplanation
        assert "unclear" in explanation.lower()
        assert "verify with your doctor" in explanation.lower()

    def test_fastapi_explanation_endpoint(self):
        client = TestClient(app)
        payload = {
            "prescriptionId": "rx-test-999",
            "language": "hi",
            "doctorName": "Dr. R. K. Sharma",
            "verifiedMedicines": [
                {
                    "medicineName": "Azithromycin",
                    "strength": "500 mg",
                    "dosage": "1 tablet",
                    "frequency": "Once daily",
                    "duration": "3 days",
                    "timing": "After food",
                }
            ],
        }

        response = client.post("/api/v1/prescription/explain", json=payload)
        assert response.status_code == 200
        data = response.json()
        assert data["success"] is True
        assert data["language"] == "hi"
        assert data["medicineExplanations"][0]["medicineName"] == "Azithromycin"
        assert "Azithromycin" in data["medicineExplanations"][0]["simpleExplanation"]
        assert "500 mg" in data["medicineExplanations"][0]["simpleExplanation"]
        assert "disclaimer" in data
