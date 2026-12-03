"""
OCR engines. Two are supported; choose with OCR_ENGINE in .env:

  paddle   (default)  PaddleOCR PP-OCR detection + recognition models, run with ONNX Runtime
                      through the RapidOCR package. Small (about 15 MB), fast on a CPU and fits in
                      the free Render instance (512 MB RAM).
  easyocr             EasyOCR (PyTorch). Needs `pip install -r requirements-easyocr.txt`
                      (about 2 GB with PyTorch) and downloads its models on first use.
  auto                EasyOCR if it is installed, otherwise PaddleOCR.

Both return the text line by line with a confidence score, so the rest of the code does not care
which one ran.
"""
from __future__ import annotations

import logging
import threading
from dataclasses import dataclass

import numpy as np

from app.config import settings

log = logging.getLogger("ocr")


@dataclass
class OcrLine:
    text: str
    confidence: float
    top: float
    left: float
    height: float


class OcrEngine:
    name = "base"

    def read(self, image: np.ndarray) -> list[OcrLine]:  # pragma: no cover - interface
        raise NotImplementedError


class PaddleOnnxEngine(OcrEngine):
    name = "PaddleOCR PP-OCR (ONNX Runtime via RapidOCR)"

    def __init__(self) -> None:
        from rapidocr_onnxruntime import RapidOCR

        self._ocr = RapidOCR()

    def read(self, image: np.ndarray) -> list[OcrLine]:
        result, _ = self._ocr(image)
        lines: list[OcrLine] = []
        for box, text, conf in result or []:
            ys = [p[1] for p in box]
            xs = [p[0] for p in box]
            lines.append(OcrLine(text=text, confidence=float(conf), top=min(ys), left=min(xs), height=max(ys) - min(ys)))
        return lines


class EasyOcrEngine(OcrEngine):
    name = "EasyOCR (PyTorch)"

    def __init__(self) -> None:
        import easyocr

        self._reader = easyocr.Reader(["en"], gpu=False, verbose=False)

    def read(self, image: np.ndarray) -> list[OcrLine]:
        # paragraph=False keeps a confidence per text segment
        result = self._reader.readtext(image, detail=1, paragraph=False)
        segments = []
        for box, text, conf in result:
            ys = [p[1] for p in box]
            xs = [p[0] for p in box]
            segments.append(OcrLine(text=text, confidence=float(conf), top=min(ys), left=min(xs), height=max(ys) - min(ys)))
        return segments


def merge_into_lines(segments: list[OcrLine]) -> list[OcrLine]:
    """Groups text boxes whose vertical centres are close into one line, read left to right.
    ("Name: Rahul Verma" and "Age: 35" printed on the same row become one line.)"""
    segments = sorted(segments, key=lambda s: s.top + s.height / 2)
    lines: list[list[OcrLine]] = []
    for seg in segments:
        centre = seg.top + seg.height / 2
        if lines:
            last = lines[-1]
            last_centre = sum(s.top + s.height / 2 for s in last) / len(last)
            if abs(centre - last_centre) < max(seg.height, last[0].height) * 0.5:
                last.append(seg)
                continue
        lines.append([seg])
    merged = []
    for group in lines:
        group.sort(key=lambda s: s.left)
        merged.append(
            OcrLine(
                text=" ".join(s.text for s in group),
                confidence=sum(s.confidence for s in group) / len(group),
                top=min(s.top for s in group),
                left=min(s.left for s in group),
                height=max(s.height for s in group),
            )
        )
    return merged


_engine: OcrEngine | None = None
_lock = threading.Lock()


def get_engine() -> OcrEngine:
    """Loads the OCR model once (the first call takes a few seconds) and reuses it."""
    global _engine
    if _engine is not None:
        return _engine
    with _lock:
        if _engine is None:
            choice = settings.ocr_engine
            if choice in ("easyocr", "auto"):
                try:
                    _engine = EasyOcrEngine()
                except ImportError:
                    if choice == "easyocr":
                        log.warning("EasyOCR is not installed (pip install -r requirements-easyocr.txt); using PaddleOCR instead.")
            if _engine is None:
                _engine = PaddleOnnxEngine()
            log.info("OCR engine ready: %s", _engine.name)
    return _engine


def engine_name() -> str:
    return _engine.name if _engine else f"{settings.ocr_engine} (loads on first use)"
