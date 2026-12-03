"""
Turns raw OCR text from a prescription into structured medicine rows.

    "1. Tab. Paracetamo1 650mg 1-1-1 x 5 days after food"
      -> {name: "Tab Paracetamol", dosage: "650 mg", frequency: "1-1-1 (Thrice daily)",
          duration: "5 days", instructions: "After food", confidence: 0.93}

Steps for every line:
  1. Fix typical OCR mistakes in timing patterns ("I-l-/" -> "1-1-1", "x S days" -> "x 5 days").
  2. Find the dosage form (Tab, Cap, Syp ...), strength (650 mg), frequency (1-0-1, BD, TDS ...),
     duration (5 days) and instructions (after food).
  3. The medicine name is the text between the form and the first number.
  4. Correct the spelling against a list of 158 common Indian medicines with Levenshtein distance.

This is a line-by-line port of client/src/ai/prescriptionParser.ts, so the browser fallback
and the Python service give the same answers.
"""
from __future__ import annotations

import json
import re
from functools import lru_cache
from pathlib import Path

DATA_DIR = Path(__file__).resolve().parent.parent / "data"

FORM_RE = re.compile(
    r"\b(tab(?:let)?s?|cap(?:sule)?s?|syp|syr(?:up)?|susp(?:ension)?|inj(?:ection)?|oint(?:ment)?|cream|gel|lotion|drops?|inhaler|sachet|spray|neb)\b\.?",
    re.I,
)
DOSE_RE = re.compile(r"\b(\d+(?:\.\d+)?)\s*(mg|mcg|ug|µg|gm|g|ml|iu|units?|%)(?![a-z])", re.I)
FREQ_PATTERN_RE = re.compile(r"(?<![\d/])([0-2½](?:\s*[-–—]\s*[0-2½]){2,3})(?![\d/])")
FREQ_WORD_RE = re.compile(
    r"\b(o\.?d\.?|b\.?d\.?|b\.?i\.?d\.?|t\.?d\.?s\.?|t\.?i\.?d\.?|q\.?i\.?d\.?|h\.?s\.?|sos|stat|"
    r"once\s+(?:a\s+)?(?:day|daily|week|weekly)|twice\s+(?:a\s+)?(?:day|daily)|thrice\s+(?:a\s+)?(?:day|daily)|"
    r"three\s+times\s+(?:a\s+)?day|four\s+times\s+(?:a\s+)?day|at\s+(?:bed\s*time|night)|every\s+\d+\s+hours?|weekly|daily)(?![a-z])",
    re.I,
)
DURATION_RE = re.compile(r"(?:x|×|for)?\s*(\d+)\s*(days?|d|weeks?|wks?|w|months?|mths?)(?![a-z])", re.I)
INSTRUCTION_RE = re.compile(
    r"\b(after\s+(?:food|meals?)|before\s+(?:food|meals?|breakfast)|empty\s+stomach|with\s+(?:food|milk|water)|at\s+bed\s*time)\b", re.I
)
HEADER_RE = re.compile(
    r"^(dr\.?\s|reg|regd|phone|ph\b|mob|tel|email|clinic|hospital|address|name|patient|age|sex|date|diagnosis|dx|advice|adv|"
    r"follow|signature|c/o|complaints?|weight|bp\b|pulse)",
    re.I,
)
RX_RE = re.compile(r"^r\s*[x/]\b|^℞", re.I)

FREQ_WORDS = {
    "od": "Once daily", "bd": "Twice daily", "bid": "Twice daily", "tds": "Thrice daily", "tid": "Thrice daily",
    "qid": "Four times daily", "hs": "At bedtime", "sos": "When needed", "stat": "Immediately (one dose)",
}
PATTERN_WORDS = {
    "1-0-0": "Once daily, morning", "0-1-0": "Once daily, afternoon", "0-0-1": "Once daily, night",
    "1-0-1": "Twice daily", "1-1-0": "Twice daily", "0-1-1": "Twice daily", "1-1-1": "Thrice daily",
    "1-1-1-1": "Four times daily", "2-0-2": "Twice daily, 2 at a time",
}
FORM_NAMES = {
    "tab": "Tab", "tabs": "Tab", "tablet": "Tab", "tablets": "Tab", "cap": "Cap", "caps": "Cap", "capsule": "Cap",
    "capsules": "Cap", "syp": "Syrup", "syr": "Syrup", "syrup": "Syrup", "susp": "Suspension", "suspension": "Suspension",
    "inj": "Inj", "injection": "Inj", "oint": "Ointment", "ointment": "Ointment", "cream": "Cream", "gel": "Gel",
    "lotion": "Lotion", "drop": "Drops", "drops": "Drops", "inhaler": "Inhaler", "sachet": "Sachet", "spray": "Spray",
    "neb": "Nebulisation",
}

# ---------- OCR clean-up for numbers ----------
# Handwritten digits are often misread: 1 as I, l, L, | or /, 0 as O or o, 5 as S or $.
# Letters are only turned into digits where a number must be: x-x-x patterns, doses and durations.
_ONE = "Il|/!iL"
_ZERO = "oOD"
_FREQ_CHAR = rf"[0-2½{re.escape(_ONE)}{_ZERO}]"
_SEP = r"\s*[-–—]\s*"
# "x" may stick to the pattern ("1-1-1x 5 days"), so it is allowed right after it
OCR_FREQ_RE = re.compile(rf"(?<![\w/]){_FREQ_CHAR}{_SEP}{_FREQ_CHAR}{_SEP}{_FREQ_CHAR}(?:{_SEP}{_FREQ_CHAR})?(?![0-9A-Za-wyz/])")
OCR_DOSE_RE = re.compile(r"\b([0-9SOoIlZ]{1,4}(?:\.[0-9]+)?)\s*(mg|mcg|ml|gm)\b")
OCR_DURATION_RE = re.compile(r"(?:(?<=[\d\s])|^)([x×]|for)\s*([0-9SsOoIl$]{1,3})\s*(days?|weeks?|wks?|months?)\b", re.I)
_TO_DIGIT = str.maketrans({"S": "5", "s": "5", "$": "5", "O": "0", "o": "0", "I": "1", "l": "1", "Z": "2"})


def _fix_digit(ch: str) -> str:
    if ch in _ONE:
        return "1"
    if ch in _ZERO:
        return "0"
    return ch


def clean_ocr_line(line: str) -> str:
    """'Tab Domperidone 1Omg I-l-/x S days' -> 'Tab Domperidone 10mg 1-1-1 x 5 days'"""
    line = OCR_FREQ_RE.sub(lambda m: re.sub(r"[^\s\-–—]", lambda c: _fix_digit(c.group(0)), m.group(0)) + " ", line)

    def fix_dose(m: re.Match[str]) -> str:
        number = m.group(1)
        if not any(ch.isdigit() for ch in number) and len(number) > 3:
            return m.group(0)  # a longer word glued to "mg" is left alone
        return f"{number.translate(_TO_DIGIT)}{m.group(2)}"  # "Smg" -> 5mg, "IOml" -> 10ml

    line = OCR_DOSE_RE.sub(fix_dose, line)
    line = OCR_DURATION_RE.sub(lambda m: f"{m.group(1)} {m.group(2).translate(_TO_DIGIT)} {m.group(3)}", line)
    return re.sub(r"[ \t]{2,}", " ", line).strip()


# ---------- spelling correction ----------
@lru_cache(maxsize=1)
def medicine_list() -> tuple[str, ...]:
    return tuple(json.loads((DATA_DIR / "medicines.json").read_text(encoding="utf-8")))


def levenshtein(a: str, b: str) -> int:
    """Edit distance: how many letters must change to turn a into b"""
    prev = list(range(len(b) + 1))
    for i, ca in enumerate(a, 1):
        cur = [i] + [0] * len(b)
        for j, cb in enumerate(b, 1):
            cur[j] = min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (ca != cb))
        prev = cur
    return prev[-1]


def _normalise_word(w: str) -> str:
    """Common OCR letter mix-ups inside words: 0->o, 1->l, 5->s"""
    w = w.lower().replace("0", "o").replace("1", "l").replace("5", "s")
    return re.sub(r"[^a-z+ ]", "", w)


def match_medicine(raw: str) -> tuple[str, float] | None:
    cleaned = _normalise_word(raw).strip()
    if len(cleaned) < 3:
        return None
    best: tuple[str, float] | None = None
    for med in medicine_list():
        target = med.lower()
        first_word = re.split(r"[\s(]", target)[0]
        for t in (target, first_word):
            compare = cleaned[: len(t)] if len(cleaned) > len(t) + 3 else cleaned
            sim = 1 - levenshtein(compare, t) / max(len(compare), len(t))
            if best is None or sim > best[1]:
                best = (med, sim)
    return best if best and best[1] >= 0.72 else None


# ---------- field normalisation ----------
def normalise_frequency(text: str) -> str:
    pattern = FREQ_PATTERN_RE.search(text)
    if pattern:
        key = re.sub(r"\s", "", pattern.group(1)).replace("–", "-").replace("—", "-")
        return f"{key} ({PATTERN_WORDS[key]})" if key in PATTERN_WORDS else key
    word = FREQ_WORD_RE.search(text)
    if word:
        key = re.sub(r"[.\s]", "", word.group(1).lower())
        if key in FREQ_WORDS:
            return FREQ_WORDS[key]
        value = re.sub(r"\s+", " ", word.group(1))
        return value[:1].upper() + value[1:]
    return ""


def normalise_duration(text: str) -> str:
    m = DURATION_RE.search(text)
    if not m:
        return ""
    n = int(m.group(1))
    unit = m.group(2).lower()
    plural = "s" if n > 1 else ""
    if unit.startswith("w"):
        return f"{n} week{plural}"
    if unit.startswith("m"):
        return f"{n} month{plural}"
    return f"{n} day{plural}"


def _search_index(regex: re.Pattern[str], text: str) -> int:
    m = regex.search(text)
    return m.start() if m else -1


def parse_medicine_line(line: str) -> dict | None:
    raw = line.strip()
    text = re.sub(r"^\s*(?:\d+\s*[.)]|[-•*>])\s*", "", raw)
    text = re.sub(r"\s+", " ", text)
    form = FORM_RE.search(text)
    dose = DOSE_RE.search(text)
    freq = normalise_frequency(text)
    duration = normalise_duration(DOSE_RE.sub(" ", text))
    instruction = INSTRUCTION_RE.search(text)

    # The name sits between the form ("Tab.") and the first number / frequency word
    name_start = form.end() if form and form.start() < 6 else 0
    stops = [
        dose.start() if dose else -1,
        _search_index(FREQ_PATTERN_RE, text),
        _search_index(FREQ_WORD_RE, text),
        _search_index(re.compile(r"\b(x|for)\s*\d", re.I), text),
    ]
    stops = [i for i in stops if i > name_start]
    name_end = min(stops) if stops else len(text)
    name = re.sub(r"\s+", " ", re.sub(r"[^A-Za-z0-9+\-\s]", " ", text[name_start:name_end])).strip()
    if len(name) < 3:
        return None

    match = match_medicine(name)
    looks_like_medicine = bool(form) or bool(match) or (bool(dose) and bool(freq or duration))
    if not looks_like_medicine:
        return None
    name = match[0] if match else re.sub(r"\b\w", lambda c: c.group(0).upper(), name)

    form_name = FORM_NAMES.get(form.group(1).lower(), "") if form else ""
    confidence = 0.35
    if match:
        confidence += 0.3 * match[1]
    if dose:
        confidence += 0.13
    if freq:
        confidence += 0.12
    if duration:
        confidence += 0.1

    dosage = f"{dose.group(1)} {dose.group(2).lower().replace('gm', 'g')}" if dose else ""
    instructions = ""
    if instruction:
        instructions = instruction.group(1)[:1].upper() + instruction.group(1)[1:]
    show_form = form_name and not re.search(r"(drops|spray|inhaler|lotion)", name, re.I)
    return {
        "name": f"{form_name} {name}" if show_form else name,
        "dosage": dosage,
        "frequency": freq,
        "duration": duration,
        "instructions": instructions,
        "confidence": round(min(0.99, confidence), 2),
        "raw": raw,
    }


def _find(regex: str, text: str, flags: int = re.I) -> str | None:
    m = re.search(regex, text, flags)
    return m.group(1).strip() if m else None


def parse_prescription(text: str) -> dict:
    lines = [clean_ocr_line(l.strip()) for l in re.split(r"\r?\n", text)]
    lines = [l for l in lines if len(l) > 1]

    medicines: list[dict] = []
    in_rx = False
    i = 0
    while i < len(lines):
        line = lines[i]
        if RX_RE.search(line):
            in_rx = True
            line = re.sub(r"^r\s*[x/]\s*[:.]?", "", line, flags=re.I).strip()
            if not line:
                i += 1
                continue
        if HEADER_RE.search(line) and not FORM_RE.search(line):
            i += 1
            continue
        # A medicine written across two lines: join the next line if it only holds timing
        nxt = lines[i + 1] if i + 1 < len(lines) else None
        if (
            nxt
            and not FORM_RE.search(nxt)
            and not match_medicine((nxt.split(" ") or [""])[0])
            and (FREQ_PATTERN_RE.search(nxt) or DURATION_RE.search(nxt))
            and not FREQ_PATTERN_RE.search(line)
        ):
            line = f"{line} {nxt}"
            i += 1
        med = parse_medicine_line(line)
        if med and (in_rx or med["confidence"] >= 0.5):
            medicines.append(med)
        i += 1

    cleaned = "\n".join(lines)
    detected = {
        "patientName": _find(r"(?:patient(?:'s)?\s*name|name)\s*[:\-]\s*([A-Za-z][A-Za-z .]{2,40}?)(?:\s{2,}|\s+age|\s+date|$)", cleaned, re.I | re.M),
        "date": _find(r"(?:date|dt)\s*[:\-]?\s*(\d{1,2}[/\-.]\d{1,2}[/\-.]\d{2,4})", cleaned),
        "diagnosis": _find(r"(?:diagnosis|dx|impression)\s*[:\-]\s*(.+)", cleaned),
        "doctorName": _find(r"\b([Dd]r[.:]?\s*[A-Z][A-Za-z._]*(?:[ \t]+[A-Z][A-Za-z.]+){0,2})", cleaned, 0),
        "advice": _find(r"(?:advice|adv)\s*[:\-]\s*(.+)", cleaned),
    }
    return {"medicines": medicines, "detected": {k: v for k, v in detected.items() if v}}
