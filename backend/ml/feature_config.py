import os

FEATURES = [
    "age",
    "bmi",
    "activityLevel",
    "sleepHours",
    "stressLevel",
    "dietType",
    "cycleRegularity",
    "cycleLength",
    "symptoms",
    "exerciseTypes",
    "foodPreferences",
    "allergies",
]

RISK_THRESHOLDS = {
    "low_max": 0.33,
    "moderate_max": 0.66,
}

DATASET_INSTRUCTIONS = {
    "expected_file": "pcos_dataset.csv",
    "placement": "Place a research CSV dataset in backend/ml/data/pcos_dataset.csv",
    "required_columns": [
        "age",
        "bmi",
        "activityLevel",
        "sleepHours",
        "stressLevel",
        "dietType",
        "cycleRegularity",
        "cycleLength",
        "symptoms",
        "exerciseTypes",
        "foodPreferences",
        "allergies",
        "target",
    ],
    "note": "Thresholds below are project-defined and not clinically validated.",
}

MODEL_PATH = os.path.join(os.path.dirname(__file__), "model.pkl")
MODEL_NAME = "LogisticRegression"
MODEL_VERSION = "draft-v1"


def map_risk_probability(probability):
    if probability is None:
        return "Not Available"
    if probability <= RISK_THRESHOLDS["low_max"]:
        return "Low"
    if probability <= RISK_THRESHOLDS["moderate_max"]:
        return "Moderate"
    return "Higher"
