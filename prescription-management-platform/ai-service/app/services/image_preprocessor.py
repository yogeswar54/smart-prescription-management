"""
Image Preprocessor Service.
Preprocesses prescription images to improve OCR accuracy on mobile photos,
addressing shadows, low lighting, noise, and mild skew while keeping original images intact.
"""
from typing import Tuple, Dict, Any
import numpy as np
import cv2
from PIL import Image


class ImagePreprocessorService:
    """Provides non-destructive image enhancement operations for OCR."""

    @staticmethod
    def preprocess_for_ocr(pil_image: Image.Image) -> Tuple[Image.Image, Dict[str, Any]]:
        """
        Applies grayscale conversion, bilateral denoising, CLAHE contrast enhancement,
        and deskewing. Returns the enhanced PIL image and a dictionary of applied metrics.
        """
        # Convert PIL Image to OpenCV BGR
        np_image = np.array(pil_image)
        if len(np_image.shape) == 2:
            gray = np_image
        elif np_image.shape[2] == 4:
            gray = cv2.cvtColor(np_image, cv2.COLOR_RGBA2GRAY)
        else:
            gray = cv2.cvtColor(np_image, cv2.COLOR_RGB2GRAY)

        metrics = {
            "original_width": pil_image.width,
            "original_height": pil_image.height,
            "deskew_angle": 0.0,
            "contrast_enhanced": True,
            "denoised": True,
        }

        # 1. Bilateral filter for edge-preserving noise reduction
        denoised = cv2.bilateralFilter(gray, 9, 75, 75)

        # 2. CLAHE (Contrast Limited Adaptive Histogram Equalization)
        clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8))
        contrast_enhanced = clahe.apply(denoised)

        # 3. Deskew detection
        deskew_angle, rotated = ImagePreprocessorService._detect_and_deskew(contrast_enhanced)
        metrics["deskew_angle"] = round(deskew_angle, 2)

        # Convert back to PIL Image (L mode)
        processed_pil = Image.fromarray(rotated)

        return processed_pil, metrics

    @staticmethod
    def _detect_and_deskew(gray_image: np.ndarray) -> Tuple[float, np.ndarray]:
        """Detects text skew angle and rotates image if angle is significant."""
        try:
            # Invert and threshold to find text contours
            thresh = cv2.threshold(gray_image, 0, 255, cv2.THRESH_BINARY_INV | cv2.THRESH_OTSU)[1]
            coords = np.column_stack(np.where(thresh > 0))
            if coords.shape[0] < 50:
                return 0.0, gray_image

            angle = cv2.minAreaRect(coords)[-1]
            if angle < -45:
                angle = -(90 + angle)
            elif angle > 45:
                angle = 90 - angle
            else:
                angle = -angle

            # Only correct mild skew (between -15 and 15 degrees)
            if abs(angle) > 0.5 and abs(angle) < 15.0:
                (h, w) = gray_image.shape[:2]
                center = (w // 2, h // 2)
                matrix = cv2.getRotationMatrix2D(center, angle, 1.0)
                rotated = cv2.warpAffine(
                    gray_image,
                    matrix,
                    (w, h),
                    flags=cv2.INTER_CUBIC,
                    borderMode=cv2.BORDER_REPLICATE,
                )
                return angle, rotated
        except Exception:
            pass

        return 0.0, gray_image
