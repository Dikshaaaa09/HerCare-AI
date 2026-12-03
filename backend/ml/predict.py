import logging
import os

import joblib
import pandas as pd

from .explain import explain_prediction
from .feature_config import map_risk_probability
from .preprocessing import validate_profile

logger = logging.getLogger(__name__)

ARTIFACT_PATH = os.path.join(os.path.dirname(__file__), "artifacts", "pcos_survey_classifier.joblib")


def load_model():
    if not os.path.exists(ARTIFACT_PATH):
        return None
    try:
        return joblib.load(ARTIFACT_PATH)
    except Exception as exc:
        logger.error("Unable to load the configured risk model (%s).", type(exc).__name__)
        return None


def _profile_to_model_row(profile, feature_columns):
    age = float(profile.get("age")) if profile.get("age") is not None else None
    weight = float(profile.get("weight")) if profile.get("weight") is not None else None
    height = float(profile.get("height")) if profile.get("height") is not None else None
    bmi = profile.get("bmi")
    if bmi is None and height and weight and height > 0:
        bmi = weight / ((height / 100.0) ** 2)
    try:
        bmi = float(bmi) if bmi is not None else None
    except (TypeError, ValueError):
        bmi = None

    cycle_len = profile.get("cycleLength")
    try:
        cycle_len = int(cycle_len) if cycle_len is not None else 28
    except (TypeError, ValueError):
        cycle_len = 28

    cycle_reg = str(profile.get("cycleRegularity") or "").strip().lower()
    is_regular = 1.0 if cycle_reg == "regular" else 0.0
    period_months = max(1.0, round(cycle_len / 30.0)) if is_regular == 0.0 or cycle_len > 35 else 1.0

    symptoms = {str(s).strip().lower() for s in (profile.get("symptoms") or [])}
    eating = {str(e).strip().lower() for e in (profile.get("eatingPattern") or [])}
    activity = str(profile.get("activityLevel") or "").strip().lower()

    mapping = {
        "Age (in Years)": age,
        "Weight (in Kg)": weight,
        "Height (in Cm / Feet)": height,
        "Can you tell us your blood group ?": None,
        "After how many months do you get your periods?\n(select 1- if every month/regular)": period_months,
        "Have you gained weight recently?": 1.0 if (bmi is not None and bmi >= 25.0) else 0.0,
        "Do you have excessive body/facial hair growth ?": 1.0 if "excess hair growth" in symptoms else 0.0,
        "Are you noticing skin darkening recently?": 0.0,
        "Do have hair loss/hair thinning/baldness ?": 1.0 if any(k in symptoms for k in ("hair thinning", "hair fall", "hair changes")) else 0.0,
        "Do you have pimples/acne on your face/jawline ?": 1.0 if "acne" in symptoms else 0.0,
        "Do you eat fast food regularly ?": 1.0 if any(k in eating for k in ("irregular meals", "frequent snacking")) else 0.0,
        "Do you exercise on a regular basis ?": 1.0 if activity in ("moderately active", "very active") else 0.0,
        "Do you experience mood swings ?": 1.0 if any(k in symptoms for k in ("mood changes", "mood swings")) else 0.0,
        "Are your periods regular ?": is_regular,
        "How long does your period last ? (in Days)\nexample- 1,2,3,4.....": None,
    }
    return {col: mapping.get(col) for col in feature_columns}


def predict_risk(profile):
    valid, message = validate_profile(profile)
    if not valid:
        return {"available": False, "message": message}

    artifact = load_model()
    if not isinstance(artifact, dict) or "pipeline" not in artifact:
        return {
            "available": False,
            "message": "The configured ML risk model artifact could not be loaded.",
        }

    pipeline = artifact["pipeline"]
    feature_columns = artifact.get("feature_columns") or []
    input_row = _profile_to_model_row(profile, feature_columns)

    try:
        df = pd.DataFrame([input_row], columns=feature_columns)
        probability = float(pipeline.predict_proba(df)[0, 1])
    except Exception as exc:
        logger.error("The configured risk model failed to process the profile (%s).", type(exc).__name__)
        return {
            "available": False,
            "message": "The configured model could not process the current profile.",
        }

    shap_factors = explain_prediction(artifact, input_row)
    risk_level = map_risk_probability(probability)
    model_name = artifact.get("model_name") or "Random Forest"
    return {
        "available": True,
        "riskScore": round(probability, 4),
        "riskLevel": risk_level,
        "modelName": f"{model_name} (PCOS Survey Classifier)",
        "modelVersion": artifact.get("feature_schema_version") or "1.0",
        "shapFactors": shap_factors,
    }
