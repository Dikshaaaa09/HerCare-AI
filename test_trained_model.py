from pathlib import Path
import joblib

project_dir = Path(__file__).parent

model_path = (
    project_dir
    / "backend"
    / "ml"
    / "artifacts"
    / "pcos_survey_classifier.joblib"
)

if not model_path.exists():
    raise FileNotFoundError(
        f"Trained model not found: {model_path}"
    )

artifact = joblib.load(model_path)

pipeline = artifact["pipeline"]

print("Model loaded successfully!")
print("Model name:", artifact["model_name"])
print("Target:", artifact["target_column"])
print("Feature schema:", artifact["feature_schema_version"])

print("\nExpected input features:")

for feature in artifact["feature_columns"]:
    print("-", feature)

print("\nModel-loading test completed.")