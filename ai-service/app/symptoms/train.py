"""
Train (or re-train) the symptom checker model:

    python -m app.symptoms.train

Prints the accuracy on a held-out test set and saves models/symptom_model.joblib.
"""
import json

from app.symptoms.model import MODEL_FILE, train

if __name__ == "__main__":
    model = train()
    print(json.dumps(model.metrics, indent=2))
    print(f"Saved to {MODEL_FILE}")
