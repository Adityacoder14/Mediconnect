"""Settings read from environment variables (or ai-service/.env)."""
from __future__ import annotations

import os
from pathlib import Path


def _load_dotenv() -> None:
    """Tiny .env reader so no extra package is needed."""
    env_file = Path(__file__).resolve().parent.parent / ".env"
    if not env_file.exists():
        return
    for line in env_file.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))


_load_dotenv()


class Settings:
    port: int = int(os.getenv("PORT", "8000"))
    # paddle | easyocr | auto
    ocr_engine: str = os.getenv("OCR_ENGINE", "paddle").lower()
    # Comma-separated origins allowed to call the service directly (normally only Express calls it)
    allowed_origins: list[str] = [o.strip() for o in os.getenv("ALLOWED_ORIGINS", "http://localhost:5000").split(",") if o.strip()]
    max_upload_mb: int = int(os.getenv("MAX_UPLOAD_MB", "8"))
    # Load the OCR model at start-up instead of on the first request
    preload: bool = os.getenv("PRELOAD_MODELS", "true").lower() == "true"


settings = Settings()
