"""
Confidence Assessment Service.
Calculates extraction confidence, identifies unreadable or missing healthcare fields,
and flags prescriptions requiring manual clinician or pharmacist review.
Healthcare safety principle: Ambiguous medicine names, strengths, or dosages must ALWAYS trigger review.
"""
from typing import List, Tuple
from app.schemas.extraction import (
    PrescriptionDetails,
    MedicineExtraction,
    FieldStatus,
)
from app.schemas.ocr import OCRResult


class ConfidenceService:
    """Evaluates safety flags, confidence thresholds, and review requirements."""

    CONFIDENCE_THRESHOLD = 0.70
    OCR_MIN_THRESHOLD = 0.60

    @classmethod
    def evaluate(
        cls,
        ocr_result: OCRResult,
        details: PrescriptionDetails,
        medicines: List[MedicineExtraction],
    ) -> Tuple[bool, List[str], str]:
        """
        Returns (review_required: bool, review_reasons: List[str], processing_status: str).
        """
        review_reasons: List[str] = []

        # 1. OCR Confidence check
        if ocr_result.averageConfidence < cls.OCR_MIN_THRESHOLD:
            review_reasons.append(
                f"Overall OCR confidence ({ocr_result.averageConfidence * 100:.1f}%) is below the safety threshold (60%). Document may be blurry or difficult to read."
            )

        # 2. No medicines found check
        if len(medicines) == 0:
            review_reasons.append(
                "No medicines were detected in the prescription. Please verify the uploaded document."
            )

        # 3. Medicine-level uncertainty checks
        for idx, med in enumerate(medicines, start=1):
            name_val = med.medicineName.value or f"Medicine #{idx}"

            # Unclear medicine name
            if med.medicineName.status in (FieldStatus.UNCLEAR, FieldStatus.NEEDS_REVIEW):
                review_reasons.append(
                    f"'{name_val}' name is unclear or ambiguous in the source document."
                )

            # Missing or unclear strength
            if med.strength.status in (FieldStatus.UNCLEAR, FieldStatus.NEEDS_REVIEW):
                review_reasons.append(
                    f"Strength for '{name_val}' is unclear and requires verification."
                )
            elif med.strength.status == FieldStatus.NOT_FOUND:
                review_reasons.append(
                    f"No strength or concentration found for '{name_val}'."
                )

            # Missing or unclear dosage
            if med.dosage.status in (FieldStatus.UNCLEAR, FieldStatus.NEEDS_REVIEW):
                review_reasons.append(
                    f"Dosage quantity for '{name_val}' is ambiguous."
                )

            # Low confidence check
            if (
                med.medicineName.confidence
                and med.medicineName.confidence < cls.CONFIDENCE_THRESHOLD
            ):
                review_reasons.append(
                    f"Low confidence ({med.medicineName.confidence * 100:.1f}%) on medicine name '{name_val}'."
                )

        review_required = len(review_reasons) > 0
        processing_status = "REVIEW_REQUIRED" if review_required else "EXTRACTION_COMPLETED"

        return review_required, review_reasons, processing_status
