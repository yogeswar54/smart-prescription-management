"""
Prescription Multilingual Explanation Route.
Translates and explains verified prescription instructions in simple patient-friendly
language across 6 Indian regional languages (en, te, hi, ta, kn, ml).
"""
from fastapi import APIRouter, HTTPException, status
from app.core.logging import logger
from app.schemas.explanation import (
    ExplanationRequest,
    PrescriptionExplanationResponse,
)
from app.services.explanation_service import ExplanationServiceFactory

router = APIRouter(prefix="/api/v1/prescription", tags=["Prescription Explanation"])


@router.post(
    "/explain",
    response_model=PrescriptionExplanationResponse,
    summary="Generate multilingual patient-friendly prescription explanation",
)
async def explain_prescription(request: ExplanationRequest):
    try:
        logger.info(
            f"Generating prescription explanation for ID='{request.prescriptionId}', "
            f"lang='{request.language.value}', medicines_count={len(request.verifiedMedicines)}"
        )

        provider = ExplanationServiceFactory.get_provider()
        response = await provider.generate_explanation(request)
        return response

    except Exception as e:
        logger.error(f"Failed to generate prescription explanation: {e}", exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Could not generate multilingual explanation: {str(e)}",
        )
