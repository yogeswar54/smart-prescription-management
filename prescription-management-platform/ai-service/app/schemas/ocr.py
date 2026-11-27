"""
OCR Schema Definitions.
Represents layout-aware OCR extraction results with page numbers, lines, and bounding boxes.
"""
from typing import List, Optional
from pydantic import BaseModel, Field


class BoundingBox(BaseModel):
    x: float = Field(default=0.0, description="X coordinate or normalized offset")
    y: float = Field(default=0.0, description="Y coordinate or normalized offset")
    width: float = Field(default=0.0, description="Bounding box width")
    height: float = Field(default=0.0, description="Bounding box height")


class OCRLine(BaseModel):
    text: str = Field(..., description="Recognized line of text")
    confidence: float = Field(default=0.0, ge=0.0, le=1.0, description="OCR engine confidence score (0.0 to 1.0)")
    boundingBox: Optional[BoundingBox] = None


class OCRPage(BaseModel):
    pageNumber: int = Field(..., ge=1, description="1-based page index")
    text: str = Field(..., description="Full text for this page")
    lines: List[OCRLine] = Field(default_factory=list, description="Ordered text lines on this page")
    confidence: float = Field(default=0.0, ge=0.0, le=1.0, description="Average confidence for this page")


class OCRResult(BaseModel):
    pages: List[OCRPage] = Field(default_factory=list, description="Extracted pages")
    fullText: str = Field(default="", description="Aggregated prescription text across all pages")
    pageCount: int = Field(default=1, ge=1)
    averageConfidence: float = Field(default=0.0, ge=0.0, le=1.0)
    engine: str = Field(default="auto", description="Name of OCR engine used")
    status: str = Field(default="COMPLETED", description="COMPLETED, UNREADABLE, or FAILED")
