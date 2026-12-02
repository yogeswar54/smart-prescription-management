"""
Prescription Analysis API Route.
Receives prescription documents (PDF, JPG, PNG, WEBP), performs document loading,
image preprocessing, OCR, AI/clinical extraction, and confidence assessment.
Returns structured JSON matching PrescriptionAnalysisResponse.
"""
from datetime import datetime, timezone
import json
from typing import Optional
from fastapi import APIRouter, File, UploadFile, Form, HTTPException, status

from app.core.config import settings
from app.core.logging import logger
from app.schemas.extraction import PrescriptionAnalysisResponse
from app.services.document_loader import DocumentLoaderService
from app.services.ocr_service import OcrEngineFactory
from app.services.text_extraction_service import ExtractionProviderFactory
from app.services.confidence_service import ConfidenceService

router = APIRouter(prefix="/api/v1/prescription", tags=["Prescription Intelligence"])


@router.post(
    "/analyze",
    response_model=PrescriptionAnalysisResponse,
    summary="Analyze prescription document with OCR and AI extraction",
)
async def analyze_prescription(
    file: UploadFile = File(..., description="Prescription image or PDF file"),
    metadata: Optional[str] = Form(None, description="Optional JSON metadata"),
):
    started_at = datetime.now(timezone.utc).isoformat()
    logger.info("Received prescription analysis request (mime=%s)", file.content_type or "unknown")

    try:
        # 1. Read file bytes
        max_file_size_bytes = settings.max_file_size_mb * 1024 * 1024
        file_bytes = await file.read(max_file_size_bytes + 1)
        if len(file_bytes) > max_file_size_bytes:
            raise HTTPException(
                status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                detail=f"Document exceeds the maximum allowed size of {settings.max_file_size_mb} MB.",
            )
        if not file_bytes:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Empty file uploaded. Please upload a valid prescription document.",
            )

        # 2. Document loading and page rendering
        try:
            pages = DocumentLoaderService.load_document(
                file_bytes=file_bytes,
                filename=file.filename or "prescription.jpg",
                mime_type=file.content_type or "",
            )
        except ValueError as val_err:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=str(val_err),
            )

        # 3. OCR execution
        ocr_engine = OcrEngineFactory.get_engine()
        ocr_result = await ocr_engine.extract_text(pages)

        # 4. AI/Clinical text extraction
        extraction_provider = ExtractionProviderFactory.get_provider()
        details, medicines, provider_name, model_name = (
            await extraction_provider.extract_information(ocr_result)
        )

        # 5. Confidence and healthcare safety review
        review_required, review_reasons, processing_status = ConfidenceService.evaluate(
            ocr_result, details, medicines
        )

        completed_at = datetime.now(timezone.utc).isoformat()

        logger.info(
            f"Prescription analysis complete: pages={len(pages)}, medicines={len(medicines)}, "
            f"status={processing_status}, review_required={review_required}"
        )

        return PrescriptionAnalysisResponse(
            success=True,
            processingStatus=processing_status,
            ocrStatus=ocr_result.status,
            extractionStatus="COMPLETED" if medicines else "REVIEW_REQUIRED",
            reviewRequired=review_required,
            reviewReasons=review_reasons,
            ocrResult=ocr_result,
            prescriptionDetails=details,
            extractedMedicines=medicines,
            medicineCount=len(medicines),
            pageCount=len(pages),
            providerName=provider_name,
            modelName=model_name,
            processingStartedAt=started_at,
            processingCompletedAt=completed_at,
        )

    except HTTPException:
        raise
    except Exception as e:
        logger.error("Unexpected error during prescription analysis (%s)", type(e).__name__)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Prescription intelligence processing failed. Please try again later.",
        )
