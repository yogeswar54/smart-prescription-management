"""
Document Loader Service.
Safely ingests and prepares image and PDF prescription files for OCR.
Supports JPG, JPEG, PNG, WEBP, and multi-page PDF documents.
Uses pypdfium2 for reliable PDF rendering with zero external OS dependencies.
"""
import io
from typing import List, NamedTuple
from PIL import Image, ImageOps
import pypdfium2 as pdfium

from app.core.config import settings
from app.core.logging import logger


class DocumentPage(NamedTuple):
    page_number: int
    image: Image.Image
    width: int
    height: int


class DocumentLoaderService:
    """Loads and validates prescription documents into structured page images."""

    @staticmethod
    def load_document(file_bytes: bytes, filename: str, mime_type: str = "") -> List[DocumentPage]:
        """
        Loads document bytes, enforces limits, and returns a list of DocumentPage items.
        Raises ValueError for invalid, oversized, or corrupted documents.
        """
        if not file_bytes:
            raise ValueError("Uploaded document file is empty.")

        file_size_mb = len(file_bytes) / (1024 * 1024)
        if file_size_mb > settings.max_file_size_mb:
            raise ValueError(
                f"Document size ({file_size_mb:.1f} MB) exceeds maximum allowed limit ({settings.max_file_size_mb} MB)."
            )

        lower_name = (filename or "").lower()
        is_pdf = lower_name.endswith(".pdf") or "pdf" in (mime_type or "").lower() or file_bytes.startswith(b"%PDF")

        if is_pdf:
            return DocumentLoaderService._load_pdf(file_bytes)
        else:
            return DocumentLoaderService._load_image(file_bytes)

    @staticmethod
    def _load_pdf(file_bytes: bytes) -> List[DocumentPage]:
        """Renders PDF pages into PIL Images using pypdfium2."""
        try:
            pdf = pdfium.PdfDocument(file_bytes)
        except Exception as e:
            logger.error(f"Failed to open PDF document: {e}")
            raise ValueError("Invalid or corrupted PDF document. Could not parse document pages.")

        page_count = len(pdf)
        if page_count == 0:
            raise ValueError("PDF document contains no pages.")

        if page_count > settings.max_pdf_pages:
            raise ValueError(
                f"PDF has {page_count} pages, which exceeds the safety limit of {settings.max_pdf_pages} pages."
            )

        pages: List[DocumentPage] = []
        for i in range(page_count):
            try:
                page = pdf[i]
                # Render at 200 DPI for high-fidelity OCR reading
                bitmap = page.render(scale=200 / 72.0)
                pil_image = bitmap.to_pil()
                # Ensure RGB mode
                if pil_image.mode != "RGB":
                    pil_image = pil_image.convert("RGB")
                pages.append(
                    DocumentPage(
                        page_number=i + 1,
                        image=pil_image,
                        width=pil_image.width,
                        height=pil_image.height,
                    )
                )
            except Exception as page_err:
                logger.error(f"Failed to render PDF page {i + 1}: {page_err}")
                raise ValueError(f"Could not render page {i + 1} of PDF prescription.")

        return pages

    @staticmethod
    def _load_image(file_bytes: bytes) -> List[DocumentPage]:
        """Loads a single image into a DocumentPage with orientation correction."""
        try:
            image_stream = io.BytesIO(file_bytes)
            pil_image = Image.open(image_stream)
            # Correct EXIF orientation (common on mobile phone camera uploads)
            pil_image = ImageOps.exif_transpose(pil_image)
            if pil_image.mode not in ("RGB", "L"):
                pil_image = pil_image.convert("RGB")
        except Exception as e:
            logger.error(f"Failed to decode prescription image: {e}")
            raise ValueError("Invalid or corrupted image file. Could not read image.")

        if pil_image.width < 50 or pil_image.height < 50:
            raise ValueError(
                f"Image dimensions ({pil_image.width}x{pil_image.height}) are too small for OCR processing."
            )

        if pil_image.width > 12000 or pil_image.height > 12000:
            raise ValueError(
                f"Image dimensions ({pil_image.width}x{pil_image.height}) exceed maximum allowed dimensions."
            )

        return [
            DocumentPage(
                page_number=1,
                image=pil_image,
                width=pil_image.width,
                height=pil_image.height,
            )
        ]
