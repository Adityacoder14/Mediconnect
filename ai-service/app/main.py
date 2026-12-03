"""
MediConnect AI service (Python + FastAPI).

    uvicorn app.main:app --reload --port 8000      (development)
    Swagger docs: http://localhost:8000/docs

Endpoints
    GET  /health    is the service up, which OCR engine, model accuracy
    POST /predict   AI Module 1 - symptom checker (JSON)
    POST /ocr       AI Module 2 - prescription OCR (multipart image upload)

The React app never calls this service directly: React -> Express (/api/ai/...) -> FastAPI.
Express checks the login (JWT) and saves results in MongoDB.
"""
from __future__ import annotations

import logging
import threading
from contextlib import asynccontextmanager
from typing import Literal

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.concurrency import run_in_threadpool
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from app.config import settings
from app.ocr import recognise_prescription
from app.ocr.engine import engine_name, get_engine
from app.ocr.preprocess import ImageError
from app.symptoms import ENGINE_NAME, SymptomInputError, analyse
from app.symptoms.knowledge import load_knowledge
from app.symptoms.model import get_model

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
log = logging.getLogger("ai-service")


@asynccontextmanager
async def lifespan(_app: FastAPI):
    load_knowledge()
    get_model()  # loads (or trains) the symptom model
    if settings.preload:
        # Warm up the OCR model in the background so the first upload is fast
        threading.Thread(target=get_engine, daemon=True).start()
    log.info("AI service ready. OCR engine setting: %s", settings.ocr_engine)
    yield


app = FastAPI(
    title="MediConnect AI Service",
    version="2.0.0",
    description="Symptom checker (scikit-learn + rules) and prescription OCR (OpenCV + PaddleOCR / EasyOCR).",
    lifespan=lifespan,
)
app.add_middleware(CORSMiddleware, allow_origins=settings.allowed_origins, allow_methods=["*"], allow_headers=["*"])


class SymptomRequest(BaseModel):
    symptoms: list[str] = Field(default_factory=list, max_length=60, examples=[["fever", "headache"]])
    text: str | None = Field(default=None, max_length=1000, examples=["pain behind my eyes and joint pain"])
    age: float = Field(default=30, ge=0, le=120)
    gender: Literal["male", "female", "other"] = "other"
    durationDays: float = Field(default=1, ge=0, le=3650)
    severity: Literal["mild", "moderate", "severe"] = "moderate"


@app.get("/")
def root():
    return {"service": "MediConnect AI", "docs": "/docs", "health": "/health"}


@app.get("/health")
def health():
    model = get_model()
    kb = load_knowledge()
    return {
        "status": "ok",
        "ocr_engine": engine_name(),
        "symptom_model": ENGINE_NAME,
        "model_metrics": model.metrics,
        "knowledge": {"symptoms": len(kb.symptoms), "conditions": len(kb.conditions)},
    }


@app.post("/predict")
def predict(body: SymptomRequest):
    try:
        return analyse(body.model_dump())
    except SymptomInputError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/ocr")
async def ocr(file: UploadFile = File(...), binarise: bool = Form(False)):
    if file.content_type and not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="Upload a JPG or PNG photo of the prescription.")
    data = await file.read()
    if not data:
        raise HTTPException(status_code=400, detail="The uploaded file is empty.")
    if len(data) > settings.max_upload_mb * 1024 * 1024:
        raise HTTPException(status_code=400, detail=f"Images must be smaller than {settings.max_upload_mb} MB.")
    try:
        # OCR is CPU-heavy: run it in a worker thread so the server keeps answering other requests
        return await run_in_threadpool(recognise_prescription, data, binarise)
    except ImageError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:  # pragma: no cover - unexpected model errors
        log.exception("OCR failed")
        raise HTTPException(status_code=500, detail="OCR failed on this image. Try a clearer, well-lit photo.") from exc
