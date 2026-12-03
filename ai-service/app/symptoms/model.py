"""
Machine-learning part of the symptom checker (scikit-learn).

There is no public labelled dataset of Indian outpatient visits we could use, so the model is
trained on synthetic patients generated from the knowledge base:

  * for every condition, simulate many patients;
  * a key symptom (weight 3) appears in ~90% of them, a common one (2) in ~60%,
    an occasional one (1) in ~30%;
  * add noise: patients forget symptoms and mention unrelated ones.

A multinomial Logistic Regression then learns P(condition | symptoms). It generalises over the
symptom combinations instead of only counting matches, and it outputs real probabilities.
The trained model is saved to models/symptom_model.joblib (python -m app.symptoms.train).
"""
from __future__ import annotations

import json
import logging
import time
from dataclasses import dataclass
from pathlib import Path

import joblib
import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import train_test_split

from app.symptoms.knowledge import Knowledge, load_knowledge

log = logging.getLogger("symptom-model")

MODEL_DIR = Path(__file__).resolve().parent.parent.parent / "models"
MODEL_FILE = MODEL_DIR / "symptom_model.joblib"
APPEAR_PROBABILITY = {3: 0.9, 2: 0.6, 1: 0.3}


@dataclass
class TrainedModel:
    classifier: LogisticRegression
    symptom_ids: list[str]
    condition_ids: list[str]
    metrics: dict

    def vectorise(self, symptoms: set[str], gender: str) -> np.ndarray:
        index = {s: i for i, s in enumerate(self.symptom_ids)}
        x = np.zeros(len(self.symptom_ids) + 2, dtype=np.float32)
        for s in symptoms:
            if s in index:
                x[index[s]] = 1.0
        x[-2] = 1.0 if gender == "male" else 0.0
        x[-1] = 1.0 if gender == "female" else 0.0
        return x

    def predict(self, symptoms: set[str], gender: str) -> dict[str, float]:
        probs = self.classifier.predict_proba(self.vectorise(symptoms, gender).reshape(1, -1))[0]
        return {self.condition_ids[i]: float(p) for i, p in enumerate(probs)}


def generate_dataset(kb: Knowledge, per_condition: int = 400, seed: int = 42) -> tuple[np.ndarray, np.ndarray]:
    rng = np.random.default_rng(seed)
    symptom_ids = kb.symptom_ids
    index = {s: i for i, s in enumerate(symptom_ids)}
    rows, labels = [], []
    for label, cond in enumerate(kb.conditions):
        weighted = list(cond.symptoms.items())
        for _ in range(per_condition):
            x = np.zeros(len(symptom_ids) + 2, dtype=np.float32)
            present = [s for s, w in weighted if rng.random() < APPEAR_PROBABILITY.get(w, 0.3)]
            if not present:  # every simulated patient reports at least one key symptom
                present = [max(weighted, key=lambda sw: sw[1])[0]]
            for s in present:
                if s in index:
                    x[index[s]] = 1.0
            # Noise: 0-2 unrelated symptoms
            for _ in range(rng.integers(0, 3)):
                x[rng.integers(0, len(symptom_ids))] = 1.0
            gender = cond.gender or ("male" if rng.random() < 0.5 else "female")
            x[-2] = 1.0 if gender == "male" else 0.0
            x[-1] = 1.0 if gender == "female" else 0.0
            rows.append(x)
            labels.append(label)
    return np.vstack(rows), np.array(labels)


def train(per_condition: int = 400) -> TrainedModel:
    kb = load_knowledge()
    started = time.perf_counter()
    x, y = generate_dataset(kb, per_condition)
    x_train, x_test, y_train, y_test = train_test_split(x, y, test_size=0.2, random_state=7, stratify=y)
    clf = LogisticRegression(max_iter=2000, C=2.0)
    clf.fit(x_train, y_train)

    probs = clf.predict_proba(x_test)
    top1 = float(np.mean(np.argmax(probs, axis=1) == y_test))
    top3 = float(np.mean([y_test[i] in np.argsort(probs[i])[-3:] for i in range(len(y_test))]))
    metrics = {
        "algorithm": "Multinomial Logistic Regression (scikit-learn)",
        "trainingSamples": int(len(x_train)),
        "testSamples": int(len(x_test)),
        "features": int(x.shape[1]),
        "classes": len(kb.conditions),
        "top1Accuracy": round(top1, 3),
        "top3Accuracy": round(top3, 3),
        "trainSeconds": round(time.perf_counter() - started, 1),
    }
    model = TrainedModel(clf, kb.symptom_ids, [c.id for c in kb.conditions], metrics)
    MODEL_DIR.mkdir(parents=True, exist_ok=True)
    joblib.dump(model, MODEL_FILE)
    (MODEL_DIR / "symptom_model.metrics.json").write_text(json.dumps(metrics, indent=2))
    return model


_model: TrainedModel | None = None


def get_model() -> TrainedModel:
    """Loads the saved model, or trains one (about 10 seconds) if it is missing or out of date."""
    global _model
    if _model is not None:
        return _model
    kb = load_knowledge()
    if MODEL_FILE.exists():
        try:
            loaded = joblib.load(MODEL_FILE)
            if loaded.symptom_ids == kb.symptom_ids and loaded.condition_ids == [c.id for c in kb.conditions]:
                _model = loaded
                return _model
            log.info("Knowledge base changed since the model was trained; retraining.")
        except Exception as exc:  # corrupt file or scikit-learn version change
            log.warning("Could not load %s (%s); retraining.", MODEL_FILE.name, exc)
    log.info("Training the symptom model...")
    _model = train()
    log.info("Model trained: %s", _model.metrics)
    return _model
