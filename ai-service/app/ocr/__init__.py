"""AI Module 2: prescription OCR (OpenCV preprocessing + OCR model + medicine parser)."""
from __future__ import annotations

import re
import time

from app.ocr.engine import get_engine, merge_into_lines
from app.ocr.parser import parse_prescription
from app.ocr.preprocess import decode_image, preprocess

_CAMEL = re.compile(r"(?<=[a-z])(?=[A-Z][a-z])")


def _tidy_name(value: str | None) -> str | None:
    """OCR sometimes drops spaces: 'Dr.AnanyaSharma' -> 'Dr. Ananya Sharma'"""
    if not value:
        return value
    value = re.sub(r"^[Dd]r[.:]?\s*", "Dr. ", value).replace("_", ".")
    return _CAMEL.sub(" ", value)


def recognise_prescription(data: bytes, binarise: bool = False) -> dict:
    started = time.perf_counter()
    image = decode_image(data)
    clean, steps = preprocess(image, binarise=binarise)
    engine = get_engine()
    lines = merge_into_lines(engine.read(clean))  # top-to-bottom, left-to-right reading order
    text = "\n".join(l.text for l in lines)
    confidence = sum(l.confidence for l in lines) / len(lines) if lines else 0.0

    parsed = parse_prescription(text)
    detected = parsed["detected"]
    for key in ("doctorName", "patientName"):
        if detected.get(key):
            detected[key] = _tidy_name(detected[key])

    return {
        "text": text,
        "confidence": round(confidence, 3),
        "medicines": parsed["medicines"],
        "detected": detected,
        "engine": f"{engine.name} + OpenCV ({', '.join(steps)})",
        "durationMs": round((time.perf_counter() - started) * 1000),
    }
