"""
Health check routes for the AI service.
These routes allow the Node.js backend and monitoring tools to verify
that the AI service is running.
"""
from fastapi import APIRouter
from datetime import datetime, timezone

from app.core.config import settings

router = APIRouter()


@router.get("/health", tags=["Health"])
async def health_check():
    """
    Returns the health status of the AI service.

    This endpoint is used by:
    - The Node.js backend to check if the AI service is available
    - Monitoring tools in future deployments
    """
    return {
        "success": True,
        "service": "mediscript-ai-service",
        "status": "running",
        "version": settings.app_version,
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "environment": settings.environment,
        "capabilities": {
            "prescription_analysis": "available",
            "multilingual_explanations": "available",
            "voice_assistant": "available",
        },
    }
