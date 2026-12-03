from pathlib import Path
import joblib
import pandas as pd

ROOT = Path(__file__).parent

MODEL_PATH = (
    ROOT
    / "backend"
    / "ml"
    / "artifacts"
    / "pcos_survey_classifier.joblib"
)

DATASET_DIR = ROOT / "dataset"

# Load the trained artifact
artifact = joblib.load(MODEL_PATH)
pipeline = artifact["pipeline"]

# Load an actual dataset row to test the pipeline.
# This tests technical compatibility, not clinical validity.
csv_files = list(DATASET_DIR.glob("*.csv"))

if len(csv_files) != 1:
    raise RuntimeError(
        "Expected exactly one CSV file in the dataset folder."
    )

df = pd.read_csv(csv_files[0])

target = artifact["target_column"]
features = artifact["feature_columns"]

# Select a row that has a valid target and complete feature values.
df = df.dropna(subset=[target])
df = df[df[target].isin([0, 1])]

if df.empty:
    raise RuntimeError("No valid labelled dataset rows found.")

row = df.iloc[[0]]
X_sample = row[features]

# Generate the model's actual output.
prediction = pipeline.predict(X_sample)[0]

print("Prediction test completed successfully.")
print("Model:", artifact["model_name"])
print("Predicted survey label:", int(prediction))

if hasattr(pipeline, "predict_proba"):
    probabilities = pipeline.predict_proba(X_sample)[0]

    print("\nModel output probabilities by class:")

    for label, probability in zip(
        pipeline.classes_, probabilities
    ):
        print(f"Class {label}: {probability:.4f}")

print(
    "\nNote: This is a technical test on an existing dataset row, "
    "not an independent clinical prediction."
)