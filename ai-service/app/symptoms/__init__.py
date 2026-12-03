"""
AI Module 1: Symptom Checker.

Pipeline for one request:
  1. NLP-lite: read symptoms from the chips the patient picked and from free text
     ("pain behind my eyes" -> eye_pain), skipping negated ones ("no fever").
  2. Two scorers rank every condition:
       a. Knowledge rules  - weighted match (coverage of the condition + precision for the patient),
                             adjusted for age, gender and duration.
       b. ML model         - scikit-learn Logistic Regression trained on simulated patients.
     The final score blends both (60% rules, 40% model). Rules keep answers explainable;
     the model smooths over unusual symptom combinations.
  3. Probabilities, risk score (0-100), risk level and red-flag safety rules
     (chest pain + sweating, stroke signs ...) that always override the model.
  4. Recommended specialist / department and plain-language advice.
"""
from __future__ import annotations

import re

from app.symptoms.knowledge import Condition, load_knowledge
from app.symptoms.model import get_model

ENGINE_NAME = "MediConnect AI v2: scikit-learn Logistic Regression + clinical rules (Python FastAPI)"
RULE_WEIGHT = 0.6
URGENCY_SCORE = {"self_care": 15, "see_doctor": 38, "urgent": 62, "emergency": 88}
NEGATIONS = {"no", "not", "without", "never", "don't", "dont", "denies"}
DISCLAIMER = "This is an AI-based educational tool, not a medical diagnosis. Always consult a qualified doctor. In an emergency, call 108."


class SymptomInputError(ValueError):
    pass


def extract_symptoms(text: str) -> list[str]:
    """Finds symptom ids mentioned in free text, ignoring negated ones ("no fever")."""
    kb = load_knowledge()
    lower = " " + re.sub(r"\s+", " ", re.sub(r"[^a-z0-9'\s]", " ", text.lower())) + " "
    found: list[str] = []
    for symptom in kb.symptoms:
        for phrase in symptom.synonyms:
            idx = lower.find(f" {phrase} ")
            if idx == -1:
                continue
            before = lower[max(0, idx - 20) : idx].strip().split(" ")[-3:]
            if any(w in NEGATIONS for w in before):
                continue
            if symptom.id not in found:
                found.append(symptom.id)
            break
    # "dry cough" / "cough with phlegm" also count as a cough
    if "dry_cough" in found or "wet_cough" in found:
        found = [s for s in found if s != "cough"]
    return found


def rule_score(cond: Condition, selected: set[str], age: float, gender: str, duration_days: float) -> tuple[float, list[str]] | None:
    weights = cond.symptoms
    matched_weight = 0.0
    matched: list[str] = []
    for s in selected:
        if s in weights:
            matched_weight += weights[s]
            matched.append(s)
            continue
        # A dry or wet cough partly matches a condition that lists plain "cough", and the other way round
        related = ""
        if s in ("dry_cough", "wet_cough"):
            related = "cough"
        elif s == "cough":
            related = "dry_cough" if "dry_cough" in weights else "wet_cough" if "wet_cough" in weights else ""
        if related and related in weights:
            matched_weight += weights[related] * 0.6
            matched.append(s)
    if matched_weight == 0:
        return None
    coverage = matched_weight / cond.total_weight
    precision = len(matched) / len(selected)
    score = 0.6 * coverage + 0.4 * precision

    if cond.gender and cond.gender != gender:
        score *= 0.05
    if cond.course == "acute" and duration_days > 21:
        score *= 0.75
    if cond.course == "chronic" and duration_days <= 3:
        score *= 0.85
    if cond.id == "tuberculosis" and duration_days >= 14:
        score *= 1.25
    if cond.id == "typhoid" and duration_days >= 5:
        score *= 1.15
    if cond.id in ("osteoarthritis", "hypertension") and age >= 45:
        score *= 1.15
    if cond.id == "acne" and age > 35:
        score *= 0.8
    return score, matched


def analyse(payload: dict) -> dict:
    kb = load_knowledge()
    known = set(kb.symptom_ids)
    age = float(payload.get("age") or 30)
    gender = payload.get("gender") or "other"
    duration = float(payload.get("durationDays") or 1)
    severity = payload.get("severity") or "moderate"
    text = payload.get("text") or ""

    detected = extract_symptoms(text) if text else []
    selected_list = [s for s in payload.get("symptoms", []) if s in known]
    for s in detected:
        if s not in selected_list:
            selected_list.append(s)
    selected = set(selected_list)
    if not selected:
        raise SymptomInputError("Add at least one symptom so the checker can analyse it.")

    # 1. Knowledge-rule scores (only conditions sharing at least one symptom)
    rules: dict[str, tuple[float, list[str]]] = {}
    for cond in kb.conditions:
        r = rule_score(cond, selected, age, gender, duration)
        if r:
            rules[cond.id] = r

    # 2. ML probabilities, rescaled so the best candidate is 1.0 (same scale as rule scores)
    ml = get_model().predict(selected, gender)
    best_ml = max((ml.get(cid, 0.0) for cid in rules), default=0.0) or 1.0
    by_id = {c.id: c for c in kb.conditions}
    blended = []
    for cid, (score, matched) in rules.items():
        ml_part = ml.get(cid, 0.0) / best_ml
        final = RULE_WEIGHT * score + (1 - RULE_WEIGHT) * ml_part * max(score, 0.35)
        blended.append((by_id[cid], final, matched, score))
    blended.sort(key=lambda x: x[1], reverse=True)
    top5 = blended[:5]

    # 3. Scores -> probabilities (sharpened so the best match stands out)
    powered = [s ** 2.2 for _, s, _, _ in top5]
    total = sum(powered) or 1.0
    top_score = top5[0][3] if top5 else 0.0
    confidence = min(1.0, 0.45 + top_score * 0.75)  # weak matches give smaller probabilities
    conditions = [
        {
            "id": c.id,
            "name": c.name,
            "probability": max(1, round(powered[i] / total * 100 * confidence)),
            "description": c.description,
            "specialist": c.specialist,
            "departmentId": c.department_id,
            "urgency": c.urgency,
            "precautions": list(c.precautions),
            "matchedSymptoms": [kb.label(s) for s in matched],
            "modelProbability": round(ml.get(c.id, 0.0), 3),
        }
        for i, (c, _, matched, _) in enumerate(top5)
    ]

    # 4. Risk score and safety rules
    risk = sum(c["probability"] / 100 * URGENCY_SCORE[c["urgency"]] for c in conditions)
    risk = max(risk, URGENCY_SCORE[conditions[0]["urgency"]] * 0.7 if conditions else 10)
    risk += {"moderate": 8, "severe": 18}.get(severity, 0)
    if duration > 7:
        risk += 4
    if duration > 21:
        risk += 6
    if age < 5 or age > 65:
        risk += 8
    red_flags = [kb.red_flags[s] for s in selected_list if s in kb.red_flags]
    risk += len(red_flags) * 12

    has = selected.__contains__
    cardiac = has("chest_pain") and (has("arm_jaw_pain") or has("sweating") or has("breathlessness"))
    stroke = has("one_sided_weakness") or has("slurred_speech")
    collapse = has("seizures") or has("fainting") or (has("confusion") and has("fever"))
    if cardiac or stroke or collapse:
        risk = max(risk, 92)
    if has("coughing_blood") or has("blood_in_stool") or (has("right_lower_pain") and (has("vomiting") or has("fever"))):
        risk = max(risk, 72)
    if severity == "severe" and has("breathlessness"):
        risk = max(risk, 85)

    risk_score = min(100, round(risk))
    risk_level = "emergency" if risk_score >= 82 else "high" if risk_score >= 55 else "moderate" if risk_score >= 30 else "low"

    top = conditions[0] if conditions else None
    specialist = top["specialist"] if top else "General Physician"
    department = (top["departmentId"] if top else None) or "dep_gen"
    if age < 14 and risk_level != "emergency":
        specialist, department = "Pediatrician", "dep_ped"
    if risk_level == "emergency":
        specialist = "Emergency care"
        department = top["departmentId"] if top else None

    advice = []
    if risk_level == "emergency":
        advice.append("Call 108 for an ambulance or go to the nearest emergency room now.")
    elif risk_level == "high":
        advice.append(f"See a {specialist.lower()} today.")
    elif risk_level == "moderate":
        advice.append(f"Book a visit with a {specialist.lower()} in the next 1 to 2 days.")
    else:
        advice.append("Home care is usually enough. Book a visit if it lasts or gets worse.")
    if top_score < 0.4:
        advice.append("The match is weak. Add more symptoms for a more reliable result.")
    if red_flags:
        advice.append(f"Warning signs noticed: {', '.join(red_flags)}.")

    return {
        "input": {"symptoms": selected_list, "text": text, "age": age, "gender": gender, "durationDays": duration, "severity": severity},
        "detectedSymptoms": detected,
        "conditions": conditions,
        "riskLevel": risk_level,
        "riskScore": risk_score,
        "redFlags": red_flags,
        "recommendedSpecialist": specialist,
        "recommendedDepartmentId": department,
        "advice": advice,
        "disclaimer": DISCLAIMER,
        "engine": ENGINE_NAME,
    }
