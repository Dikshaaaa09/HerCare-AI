import logging
import os

import joblib

from ml.feature_config import MODEL_PATH, MODEL_VERSION, map_risk_probability
from ml.preprocessing import build_feature_vector, validate_profile

logger = logging.getLogger(__name__)


def load_model():
    if not os.path.exists(MODEL_PATH):
        return None
    try:
        return joblib.load(MODEL_PATH)
    except Exception as exc:
        logger.error("Unable to load the configured risk model (%s).", type(exc).__name__)
        return None


def predict_risk(profile):
    valid, message = validate_profile(profile)
    if not valid:
        return {
            "available": False,
            "message": message,
        }

    model = load_model()
    if model is None:
        if os.path.isfile(MODEL_PATH):
            message = "The configured risk model could not be loaded; check the backend logs for model compatibility details."
        else:
            message = "No trained risk model is installed. Add a validated model artifact at backend/ml/model.pkl."
        return {
            "available": False,
            "message": message,
        }

    feature_vector = build_feature_vector(profile)
    if feature_vector is None:
        return {
            "available": False,
            "message": "The profile is missing required fields needed for risk estimation.",
        }

    try:
        probability = model.predict_proba([feature_vector])[0, 1]
    except Exception as exc:
        logger.error("The configured risk model failed to process the profile (%s).", type(exc).__name__)
        return {
            "available": False,
            "message": "The configured model could not process the current profile.",
        }

    risk_level = map_risk_probability(probability)
    return {
        "available": True,
        "riskScore": round(float(probability), 4),
        "riskLevel": risk_level,
        "modelName": getattr(model, "__class__", type(model)).__name__,
        "modelVersion": MODEL_VERSION,
        "feature_vector": feature_vector,
    }
