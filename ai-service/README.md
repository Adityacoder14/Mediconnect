# MediConnect AI service (Python + FastAPI)

```bash
py -3.12 -m venv .venv            # needs Python 3.12 (macOS/Linux: python3.12 -m venv .venv)
.venv\Scripts\activate            # Windows      (macOS/Linux: source .venv/bin/activate)
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Open http://localhost:8000/docs to try the endpoints in Swagger UI.

| Endpoint | What |
|---|---|
| `GET /health` | OCR engine, model accuracy, knowledge-base size |
| `POST /predict` | AI Module 1: symptom checker |
| `POST /ocr` | AI Module 2: prescription OCR (multipart `file`, optional `binarise=true`) |

The React app never calls this service directly. Express (`/api/ai/...`) checks the login,
forwards the request here and saves the result in MongoDB.

## AI Module 1: Symptom checker (`app/symptoms/`)

1. **Text understanding**: free text such as "pain behind my eyes, no cough" is matched against
   89 symptoms and their synonyms; negated phrases ("no", "without") are skipped.
2. **Machine learning**: a multinomial **Logistic Regression** (scikit-learn) trained on ~17,000
   simulated patients generated from the knowledge base of 43 conditions
   (key symptoms appear in 90% of cases, common ones in 60%, occasional ones in 30%, plus noise).
   Test accuracy: about 94% top-1 and 99% top-3 (`python -m app.symptoms.train` prints it).
3. **Clinical rules**: weighted symptom matching adjusted for age, gender and duration, blended
   with the model (60/40), so every result can be explained by its matched symptoms.
4. **Safety rules** always win: chest pain with sweating, stroke signs, seizures and similar
   red flags force an "emergency" risk level, whatever the model says.

## AI Module 2: Prescription OCR (`app/ocr/`)

1. **OpenCV preprocessing**: resize, grayscale, denoise (non-local means), CLAHE contrast,
   deskew (projection-profile search, up to ±10°), optional Otsu binarisation.
2. **OCR model**: PaddleOCR PP-OCR detection + recognition models running on ONNX Runtime
   (`rapidocr-onnxruntime`): about 15 MB, fast on a normal CPU, fits Render's free plan.
   EasyOCR is also supported: `pip install -r requirements-easyocr.txt` (adds PyTorch, ~2 GB)
   and set `OCR_ENGINE=easyocr` in `.env`.
3. **Parsing**: fixes handwriting digit mistakes in timings ("I-l-/" -> "1-1-1", "x S days" -> "x 5 days"),
   then extracts form, medicine, strength, frequency (1-0-1, BD, TDS ...), duration and instructions,
   and corrects medicine spelling against 158 common medicines with Levenshtein distance.

## Tests

```bash
pip install -r requirements-dev.txt
pytest -q
```
