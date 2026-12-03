"""
OpenCV image preprocessing before OCR.

Phone photos of prescriptions are often dim, slightly rotated and noisy. These steps make the
text clearer for the OCR model:

  1. Resize       very large photos are scaled down (faster), tiny ones scaled up (more readable)
  2. Grayscale    colour does not help reading text
  3. Denoise      removes camera grain without blurring the strokes
  4. CLAHE        local contrast boost, fixes shadows and uneven lighting
  5. Deskew       straightens text that is rotated by a few degrees
  6. Binarise     (optional) Otsu thresholding -> pure black text on white paper
"""
from __future__ import annotations

import cv2
import numpy as np

MAX_SIDE = 2000
MIN_SIDE = 900


class ImageError(ValueError):
    """The upload is not a readable image"""


def decode_image(data: bytes) -> np.ndarray:
    array = np.frombuffer(data, dtype=np.uint8)
    image = cv2.imdecode(array, cv2.IMREAD_COLOR)
    if image is None:
        raise ImageError("The file is not a readable image. Upload a JPG or PNG photo.")
    return image


def _resize(image: np.ndarray) -> np.ndarray:
    h, w = image.shape[:2]
    longest = max(h, w)
    if longest > MAX_SIDE:
        scale = MAX_SIDE / longest
    elif longest < MIN_SIDE:
        scale = MIN_SIDE / longest
    else:
        return image
    interpolation = cv2.INTER_AREA if scale < 1 else cv2.INTER_CUBIC
    return cv2.resize(image, (round(w * scale), round(h * scale)), interpolation=interpolation)


def _rotate(gray: np.ndarray, angle: float) -> np.ndarray:
    h, w = gray.shape[:2]
    matrix = cv2.getRotationMatrix2D((w / 2, h / 2), angle, 1.0)
    return cv2.warpAffine(gray, matrix, (w, h), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)


def _deskew(gray: np.ndarray) -> tuple[np.ndarray, float]:
    """Straightens text rotated by up to 10 degrees (projection-profile method).

    Text lines that are perfectly horizontal give a "spiky" row histogram: dark rows (text)
    alternate with white rows (gaps). We try small rotations on a shrunken copy and keep the
    one with the spikiest histogram.
    """
    h, w = gray.shape[:2]
    scale = 600 / w if w > 600 else 1.0
    small = cv2.resize(gray, (round(w * scale), round(h * scale)), interpolation=cv2.INTER_AREA)
    _, ink = cv2.threshold(small, 0, 255, cv2.THRESH_BINARY_INV | cv2.THRESH_OTSU)
    if cv2.countNonZero(ink) < 200:
        return gray, 0.0

    def sharpness(angle: float) -> float:
        rows = _rotate(ink, angle).sum(axis=1, dtype=np.float64)
        return float(np.sum(np.diff(rows) ** 2))

    coarse = max(np.arange(-10, 10.01, 1.0), key=sharpness)
    best = max(np.arange(coarse - 1, coarse + 1.01, 0.2), key=sharpness)
    best = round(float(best), 1)
    if abs(best) < 0.3:
        return gray, 0.0
    return _rotate(gray, best), best


def preprocess(image: np.ndarray, binarise: bool = False) -> tuple[np.ndarray, list[str]]:
    """Returns the cleaned image and the list of steps applied (shown in the API response)."""
    steps: list[str] = []
    image = _resize(image)
    steps.append(f"resize {image.shape[1]}x{image.shape[0]}")

    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY) if image.ndim == 3 else image
    steps.append("grayscale")

    gray = cv2.fastNlMeansDenoising(gray, None, h=7, templateWindowSize=7, searchWindowSize=21)
    steps.append("denoise")

    clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8))
    gray = clahe.apply(gray)
    steps.append("contrast (CLAHE)")

    gray, angle = _deskew(gray)
    if angle:
        steps.append(f"deskew {angle:+.1f}°")

    if binarise:
        blurred = cv2.GaussianBlur(gray, (3, 3), 0)
        _, gray = cv2.threshold(blurred, 0, 255, cv2.THRESH_BINARY | cv2.THRESH_OTSU)
        steps.append("binarise (Otsu)")

    # OCR models expect 3 channels
    return cv2.cvtColor(gray, cv2.COLOR_GRAY2BGR), steps
