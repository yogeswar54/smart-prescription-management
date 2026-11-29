"""
MediScript AI Service — FastAPI application entry point.

This microservice handles all AI-related operations for the prescription platform:
- Prescription OCR (Phase 5)
- Structured Information Extraction (Phase 5)
- Document Preprocessing & Confidence Assessment (Phase 5)
- Patient-friendly multilingual explanations in 6 Indian languages (Phase 6)
"""
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.routes.health import router as health_router
from app.routes.prescription import router as prescription_router
from app.routes.explanation import router as explanation_router
from app.routes.voice_assistant import router as voice_assistant_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    print(f"\n[AI Service] {settings.app_name} v{settings.app_version} starting")
    print(f"[AI Service] Environment   : {settings.environment}")
    print(f"[AI Service] AI Provider   : {settings.ai_provider}")
    print(f"[AI Service] OCR Engine    : {settings.ocr_engine}")
    print(f"[AI Service] Docs URL      : http://localhost:{settings.port}/docs")
    print(f"[AI Service] Health URL    : http://localhost:{settings.port}/health\n")
    yield


def create_application() -> FastAPI:
    """Creates and configures the FastAPI application."""
    application = FastAPI(
        title=settings.app_name,
        version=settings.app_version,
        description=(
            "AI microservice for the AI-Powered Multilingual Prescription Intelligence "
            "and Smart Medication Management Platform. "
            "Handles OCR, extraction, validation, and multilingual patient explanations."
        ),
        docs_url="/docs",
        redoc_url="/redoc",
        lifespan=lifespan,
    )

    # CORS configuration — allow Node.js backend and React frontend
    application.add_middleware(
        CORSMiddleware,
        allow_origins=settings.allowed_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    # Register routers
    application.include_router(health_router)
    application.include_router(prescription_router)
    application.include_router(explanation_router)
    application.include_router(voice_assistant_router)

    return application


app = create_application()
