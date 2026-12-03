"""
Loads the medical knowledge base (89 symptoms, 43 conditions) from data/symptoms.json.
The same data is used by the Express fallback engine (server/src/ai-fallback/symptomData.ts);
`npm run export:ai-data` in server/ regenerates the JSON file.
"""
from __future__ import annotations

import json
from dataclasses import dataclass, field
from functools import lru_cache
from pathlib import Path

DATA_FILE = Path(__file__).resolve().parent.parent / "data" / "symptoms.json"


@dataclass(frozen=True)
class Symptom:
    id: str
    label: str
    category: str
    synonyms: tuple[str, ...]


@dataclass(frozen=True)
class Condition:
    id: str
    name: str
    description: str
    symptoms: dict[str, int]  # symptom id -> weight (3 key, 2 common, 1 sometimes)
    specialist: str
    urgency: str  # self_care | see_doctor | urgent | emergency
    precautions: tuple[str, ...]
    department_id: str | None = None
    gender: str | None = None
    course: str | None = None  # acute | chronic
    total_weight: int = field(default=0)


@dataclass(frozen=True)
class Knowledge:
    symptoms: tuple[Symptom, ...]
    conditions: tuple[Condition, ...]
    red_flags: dict[str, str]

    @property
    def symptom_ids(self) -> list[str]:
        return [s.id for s in self.symptoms]

    def label(self, symptom_id: str) -> str:
        for s in self.symptoms:
            if s.id == symptom_id:
                return s.label
        return symptom_id


@lru_cache(maxsize=1)
def load_knowledge() -> Knowledge:
    raw = json.loads(DATA_FILE.read_text(encoding="utf-8"))
    symptoms = tuple(Symptom(s["id"], s["label"], s["category"], tuple(s["synonyms"])) for s in raw["symptoms"])
    conditions = tuple(
        Condition(
            id=c["id"],
            name=c["name"],
            description=c["description"],
            symptoms=dict(c["symptoms"]),
            specialist=c["specialist"],
            urgency=c["urgency"],
            precautions=tuple(c["precautions"]),
            department_id=c.get("departmentId"),
            gender=c.get("gender"),
            course=c.get("course"),
            total_weight=sum(c["symptoms"].values()),
        )
        for c in raw["conditions"]
    )
    return Knowledge(symptoms=symptoms, conditions=conditions, red_flags=dict(raw["redFlags"]))
