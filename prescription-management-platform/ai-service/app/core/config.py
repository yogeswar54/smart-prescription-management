"""
MediScript AI Service — Configuration module.
Loads settings from environment variables with pydantic-settings.
"""
from typing import List, Optional
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = "MediScript AI Service"
    app_version: str = "0.2.0"
    environment: str = "development"
    port: int = 8000

    # CORS configuration
    allowed_origins: List[str] = [
        "http://localhost:5173",
        "http://localhost:4000",
        "http://127.0.0.1:5173",
        "http://127.0.0.1:4000",
    ]

    # AI Provider & Model configuration
    # Options: "gemini", "rule-based", "mock"
    ai_provider: str = "gemini"
    ai_model: str = "gemini-2.5-flash"
    gemini_api_key: Optional[str] = None
    ai_api_key: Optional[str] = None

    # OCR Engine configuration
    # Options: "auto", "gemini", "heuristic", "mock"
    ocr_engine: str = "auto"

    # Processing and document safety constraints
    max_pdf_pages: int = 10
    max_file_size_mb: int = 10
    ai_request_timeout: int = 45

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )


settings = Settings()
