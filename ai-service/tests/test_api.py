"""Run with:  pytest -q   (from the ai-service folder)"""
from pathlib import Path

from fastapi.testclient import TestClient

from app.main import app
from app.ocr.parser import clean_ocr_line, parse_prescription

SAMPLES = Path(__file__).resolve().parent.parent.parent / "client" / "public" / "samples"


def test_health():
    with TestClient(app) as client:
        body = client.get("/health").json()
        assert body["status"] == "ok"
        assert body["model_metrics"]["top3Accuracy"] > 0.9


def test_symptom_checker_dengue():
    with TestClient(app) as client:
        res = client.post("/predict", json={"symptoms": ["fever"], "text": "pain behind my eyes and joint pain", "age": 30, "gender": "male", "durationDays": 3})
        body = res.json()
        assert res.status_code == 200
        assert body["conditions"][0]["id"] == "dengue"
        assert "eye_pain" in body["detectedSymptoms"]


def test_red_flags_force_emergency():
    with TestClient(app) as client:
        body = client.post("/predict", json={"symptoms": ["chest_pain", "sweating"], "age": 58, "gender": "male"}).json()
        assert body["riskLevel"] == "emergency"


def test_negation_is_ignored():
    with TestClient(app) as client:
        body = client.post("/predict", json={"text": "headache but no fever", "age": 25}).json()
        assert "fever" not in body["detectedSymptoms"]
        assert "headache" in body["detectedSymptoms"]


def test_empty_input_is_rejected():
    with TestClient(app) as client:
        assert client.post("/predict", json={"symptoms": []}).status_code == 400


def test_parser_fixes_handwriting_mistakes():
    assert clean_ocr_line("Tab Domperidone 10mg I-l-/ x S days") == "Tab Domperidone 10mg 1-1-1 x 5 days"
    meds = parse_prescription("Rx\nTab Paracetamo1 650mg 1-1-1 x 5 days after food")["medicines"]
    assert meds[0]["name"] == "Tab Paracetamol"
    assert meds[0]["frequency"].startswith("1-1-1")
    assert meds[0]["duration"] == "5 days"


def test_ocr_on_sample_image():
    sample = SAMPLES / "prescription-printed.jpg"
    if not sample.exists():
        return
    with TestClient(app) as client:
        res = client.post("/ocr", files={"file": ("p.jpg", sample.read_bytes(), "image/jpeg")})
        body = res.json()
        assert res.status_code == 200
        names = [m["name"] for m in body["medicines"]]
        assert "Tab Paracetamol" in names
        assert body["detected"]["diagnosis"] == "Acute pharyngitis"


def test_ocr_rejects_non_images():
    with TestClient(app) as client:
        res = client.post("/ocr", files={"file": ("x.jpg", b"not an image", "image/jpeg")})
        assert res.status_code == 400
