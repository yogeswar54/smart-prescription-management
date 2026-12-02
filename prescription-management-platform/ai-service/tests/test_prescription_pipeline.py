"""
Automated Test Suite for MediScript AI Service (Phase 5).
Tests document loading, image preprocessing, OCR engine, rule-based extraction,
confidence evaluation, and the FastAPI endpoint.
"""
import io
import pytest
from PIL import Image, ImageDraw
from fastapi.testclient import TestClient

from app.main import app
from app.core.config import settings
from app.services.document_loader import DocumentLoaderService
from app.services.image_preprocessor import ImagePreprocessorService
from app.services.ocr_service import OcrEngineFactory
from app.services.prescription_parser import PrescriptionParser
from app.services.confidence_service import ConfidenceService
from app.schemas.ocr import OCRResult, OCRPage, OCRLine
from app.schemas.extraction import FieldStatus


def create_test_image(width=600, height=800, text="Rx: Tab. Amoxicillin 500 mg BD") -> bytes:
    """Generates an in-memory test prescription image."""
    img = Image.new("RGB", (width, height), color=(255, 255, 255))
    draw = ImageDraw.Draw(img)
    draw.text((40, 40), "Dr. Rajesh Gupta, MD", fill=(0, 0, 0))
    draw.text((40, 80), "City Care Hospital - Date: 15/10/2026", fill=(0, 0, 0))
    draw.text((40, 120), "Patient: Amit Kumar", fill=(0, 0, 0))
    draw.text((40, 180), text, fill=(0, 0, 0))
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


class TestDocumentLoader:
    def test_load_valid_image(self):
        img_bytes = create_test_image()
        pages = DocumentLoaderService.load_document(img_bytes, "rx.png", "image/png")
        assert len(pages) == 1
        assert pages[0].page_number == 1
        assert pages[0].width == 600
        assert pages[0].height == 800

    def test_reject_empty_file(self):
        with pytest.raises(ValueError, match="empty"):
            DocumentLoaderService.load_document(b"", "rx.png", "image/png")

    def test_reject_corrupted_image(self):
        with pytest.raises(ValueError, match="corrupted"):
            DocumentLoaderService.load_document(b"not an image byte sequence", "corrupted.jpg", "image/jpeg")


class TestImagePreprocessor:
    def test_preprocess_enhancement(self):
        img_bytes = create_test_image()
        pages = DocumentLoaderService.load_document(img_bytes, "rx.png", "image/png")
        enhanced, metrics = ImagePreprocessorService.preprocess_for_ocr(pages[0].image)
        assert enhanced is not None
        assert metrics["contrast_enhanced"] is True
        assert metrics["denoised"] is True


class TestPrescriptionParser:
    def test_parse_complete_prescription(self):
        sample_text = (
            "Dr. Sneha Patel, MD (Medicine)\n"
            "Apollo Clinic, Bangalore\n"
            "Date: 20/11/2026\n"
            "Patient: Priya Sharma | Age: 30\n"
            "Rx:\n"
            "1. Tab. Amoxicillin 500 mg - 1 tablet BD after food for 5 days\n"
            "2. Tab. Paracetamol 650 mg - 1 tablet SOS for fever\n"
            "Advice: Drink warm water. Rest well.\n"
        )
        details, medicines = PrescriptionParser.parse(sample_text)

        # Check prescription details
        assert details.doctorName.status == FieldStatus.EXTRACTED
        assert "Sneha Patel" in details.doctorName.value
        assert details.clinicOrHospital.status == FieldStatus.EXTRACTED
        assert "Apollo Clinic" in details.clinicOrHospital.value
        assert details.prescriptionDate.status == FieldStatus.EXTRACTED
        assert "20/11/2026" in details.prescriptionDate.value

        # Check medicines
        assert len(medicines) == 2
        med1 = medicines[0]
        assert "Amoxicillin" in med1.medicineName.value
        assert med1.strength.value == "500 mg"
        assert med1.dosage.value == "1 tablet"
        assert med1.frequency.value == "Twice daily"
        assert med1.duration.value == "5 days"
        assert med1.timing.value == "After food"

        med2 = medicines[1]
        assert "Paracetamol" in med2.medicineName.value
        assert med2.strength.value == "650 mg"
        assert med2.frequency.value == "As needed (when required)"

    def test_unclear_medicine_flagged(self):
        sample_text = (
            "Dr. John Doe\n"
            "Rx:\n"
            "1. Tab. [UNCLEAR: Amox???] 500 mg - 1 tab OD\n"
        )
        details, medicines = PrescriptionParser.parse(sample_text)
        assert len(medicines) == 1
        assert medicines[0].medicineName.status == FieldStatus.UNCLEAR
        assert medicines[0].needsReview is True

    def test_missing_dosage_triggers_review(self):
        sample_text = (
            "Dr. John Doe\n"
            "Rx:\n"
            "1. Tab. Azithromycin 250 mg\n"
        )
        details, medicines = PrescriptionParser.parse(sample_text)
        assert len(medicines) == 1
        assert medicines[0].dosage.status == FieldStatus.NOT_FOUND
        assert medicines[0].needsReview is True


class TestConfidenceService:
    def test_confidence_evaluation_clean_doc(self):
        sample_text = "1. Tab. Amoxicillin 500 mg - 1 tablet BD for 5 days"
        details, medicines = PrescriptionParser.parse(sample_text)
        ocr_res = OCRResult(
            pages=[OCRPage(pageNumber=1, text=sample_text, confidence=0.92)],
            fullText=sample_text,
            pageCount=1,
            averageConfidence=0.92,
            engine="Test",
            status="COMPLETED",
        )
        review_req, reasons, status = ConfidenceService.evaluate(ocr_res, details, medicines)
        # Amoxicillin has strength, dosage, frequency, duration -> clean
        assert status == "EXTRACTION_COMPLETED"
        assert review_req is False

    def test_confidence_evaluation_low_ocr_triggers_review(self):
        sample_text = "1. Tab. Amoxicillin 500 mg - 1 tablet BD for 5 days"
        details, medicines = PrescriptionParser.parse(sample_text)
        ocr_res = OCRResult(
            pages=[OCRPage(pageNumber=1, text=sample_text, confidence=0.45)],
            fullText=sample_text,
            pageCount=1,
            averageConfidence=0.45,
            engine="Test",
            status="COMPLETED",
        )
        review_req, reasons, status = ConfidenceService.evaluate(ocr_res, details, medicines)
        assert review_req is True
        assert status == "REVIEW_REQUIRED"
        assert any("safety threshold" in r for r in reasons)


class TestFastApiEndpoint:
    def test_analyze_endpoint(self):
        client = TestClient(app)
        img_bytes = create_test_image(
            text="Rx: 1. Tab. Ciprofloxacin 500 mg - 1 tablet BD after food for 7 days"
        )
        response = client.post(
            "/api/v1/prescription/analyze",
            files={"file": ("prescription.png", img_bytes, "image/png")},
        )
        assert response.status_code == 200
        data = response.json()
        assert data["success"] is True
        assert "ocrResult" in data
        assert "prescriptionDetails" in data
        assert "extractedMedicines" in data
        assert data["pageCount"] == 1
        assert "disclaimer" in data

    def test_analyze_endpoint_rejects_oversized_upload(self, monkeypatch):
        monkeypatch.setattr(settings, "max_file_size_mb", 0)
        client = TestClient(app)
        response = client.post(
            "/api/v1/prescription/analyze",
            files={"file": ("prescription.png", b"x", "image/png")},
        )

        assert response.status_code == 413
        assert response.json()["detail"] == "Document exceeds the maximum allowed size of 0 MB."

    def test_analyze_endpoint_does_not_expose_internal_errors(self, monkeypatch):
        def raise_provider_error():
            raise RuntimeError("private provider details")

        monkeypatch.setattr(OcrEngineFactory, "get_engine", staticmethod(raise_provider_error))
        client = TestClient(app)
        response = client.post(
            "/api/v1/prescription/analyze",
            files={"file": ("prescription.png", create_test_image(), "image/png")},
        )

        assert response.status_code == 500
        assert response.json()["detail"] == "Prescription intelligence processing failed. Please try again later."
        assert "private provider details" not in response.text
