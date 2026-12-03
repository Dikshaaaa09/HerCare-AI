from pathlib import Path
import re
import warnings

import joblib
import pandas as pd

from sklearn.model_selection import train_test_split
from sklearn.compose import ColumnTransformer
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler
from sklearn.impute import SimpleImputer

from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import RandomForestClassifier
from sklearn.svm import SVC

from sklearn.metrics import (
    classification_report,
    confusion_matrix,
    accuracy_score,
    balanced_accuracy_score,
    roc_auc_score,
)

warnings.filterwarnings("ignore")

# --------------------------------------------------
# 1. Locate dataset
# --------------------------------------------------

ROOT = Path(__file__).parent
DATASET_DIR = ROOT / "dataset"
OUTPUT_DIR = ROOT / "backend" / "ml" / "artifacts"

csv_files = list(DATASET_DIR.glob("*.csv"))

if len(csv_files) != 1:
    raise RuntimeError(
        f"Expected exactly one CSV in {DATASET_DIR}; "
        f"found {len(csv_files)}."
    )

df = pd.read_csv(csv_files[0])

# --------------------------------------------------
# 2. Identify target
# --------------------------------------------------

target_matches = [
    column for column in df.columns
    if column.strip().lower()
    == "have you been diagnosed with pcos/pcod?"
]

if len(target_matches) != 1:
    raise ValueError(
        "Could not identify the expected target column. "
        "Check inspect_dataset.py output."
    )

target = target_matches[0]

print("Dataset:", csv_files[0].name)
print("Target:", target)
print("Original shape:", df.shape)

# Remove rows without a target.
df = df.dropna(subset=[target]).copy()

# Normalize target labels conservatively.
# The inspected dataset uses 0 and 1.
y = pd.to_numeric(df[target], errors="coerce")

valid_target = y.isin([0, 1])
df = df.loc[valid_target].copy()
y = y.loc[valid_target].astype(int)

print("\nTarget distribution:")
print(y.value_counts().sort_index())

if y.nunique() != 2:
    raise ValueError("Expected a binary target with labels 0 and 1.")

# --------------------------------------------------
# 3. Prepare features
# --------------------------------------------------

X = df.drop(columns=[target]).copy()

# Exclude columns that duplicate or directly reveal
# the target. Review this list against the data dictionary.
leakage_terms = [
    "diagnos",
    "pcos/pcod",
    "pcos diagnosis",
    "pcod diagnosis",
]

columns_to_drop = [
    column for column in X.columns
    if any(term in column.strip().lower() for term in leakage_terms)
]

if columns_to_drop:
    print("\nExcluded potential leakage columns:")
    print(columns_to_drop)
    X = X.drop(columns=columns_to_drop)

# Remove entirely empty columns.
empty_columns = [
    column for column in X.columns
    if X[column].isna().all()
]

if empty_columns:
    print("\nExcluded entirely empty columns:", empty_columns)
    X = X.drop(columns=empty_columns)

if X.shape[1] == 0:
    raise ValueError("No usable features remain.")

# Convert text columns to strings consistently.
for column in X.columns:
    if X[column].dtype == "object":
        X[column] = X[column].map(
            lambda value: value.strip()
            if isinstance(value, str)
            else value
        )

# --------------------------------------------------
# 4. Split before fitting preprocessing
# --------------------------------------------------

X_train, X_test, y_train, y_test = train_test_split(
    X,
    y,
    test_size=0.25,
    random_state=42,
    stratify=y,
)

numeric_features = X_train.select_dtypes(
    include=["number", "bool"]
).columns.tolist()

categorical_features = [
    column for column in X_train.columns
    if column not in numeric_features
]

numeric_pipeline = Pipeline([
    ("imputer", SimpleImputer(strategy="median")),
    ("scaler", StandardScaler()),
])

categorical_pipeline = Pipeline([
    ("imputer", SimpleImputer(strategy="most_frequent")),
    ("encoder", OneHotEncoder(handle_unknown="ignore")),
])

preprocessor = ColumnTransformer([
    ("numeric", numeric_pipeline, numeric_features),
    ("categorical", categorical_pipeline, categorical_features),
])

# --------------------------------------------------
# 5. Candidate models
# --------------------------------------------------

models = {
    "Logistic Regression": LogisticRegression(
        class_weight="balanced",
        max_iter=2000,
        random_state=42,
    ),

    "Random Forest": RandomForestClassifier(
        n_estimators=300,
        class_weight="balanced",
        random_state=42,
    ),

    "SVM": SVC(
        class_weight="balanced",
        probability=True,
        random_state=42,
    ),
}

results = []
trained_models = {}

# --------------------------------------------------
# 6. Train and evaluate
# --------------------------------------------------

for name, classifier in models.items():
    print(f"\n{'=' * 55}")
    print("Training:", name)

    pipeline = Pipeline([
        ("preprocessor", preprocessor),
        ("classifier", classifier),
    ])

    pipeline.fit(X_train, y_train)

    predictions = pipeline.predict(X_test)
    probabilities = pipeline.predict_proba(X_test)[:, 1]

    accuracy = accuracy_score(y_test, predictions)
    balanced_acc = balanced_accuracy_score(y_test, predictions)

    try:
        auc = roc_auc_score(y_test, probabilities)
    except ValueError:
        auc = float("nan")

    print("Accuracy:", round(accuracy, 4))
    print("Balanced accuracy:", round(balanced_acc, 4))
    print("ROC-AUC:", round(auc, 4))

    print("\nClassification report:")
    print(
        classification_report(
            y_test,
            predictions,
            labels=[0, 1],
            zero_division=0,
        )
    )

    print("Confusion matrix [labels 0, 1]:")
    print(confusion_matrix(y_test, predictions, labels=[0, 1]))

    results.append({
        "model": name,
        "accuracy": accuracy,
        "balanced_accuracy": balanced_acc,
        "roc_auc": auc,
    })

    trained_models[name] = pipeline

# --------------------------------------------------
# 7. Save metrics and selected pipeline
# --------------------------------------------------

results_df = pd.DataFrame(results)

print("\n========== MODEL COMPARISON ==========")
print(results_df.to_string(index=False))

# Select by balanced accuracy as an initial criterion.
# This does not establish clinical suitability.
best_name = max(
    results,
    key=lambda result: result["balanced_accuracy"],
)["model"]

best_pipeline = trained_models[best_name]

OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

artifact_path = OUTPUT_DIR / "pcos_survey_classifier.joblib"
metrics_path = OUTPUT_DIR / "training_metrics.csv"

joblib.dump({
    "pipeline": best_pipeline,
    "model_name": best_name,
    "target_column": target,
    "target_meaning": "Survey-reported existing PCOS/PCOD diagnosis label",
    "feature_columns": X.columns.tolist(),
    "feature_schema_version": "survey-v1",
    "limitations": [
        "Educational classification experiment",
        "Small survey dataset",
        "Class imbalance",
        "No established clinical validity",
        "Not a validated predictor of future PCOS risk",
    ],
}, artifact_path)

results_df.to_csv(metrics_path, index=False)

print("\n========== TRAINING COMPLETE ==========")
print("Selected model:", best_name)
print("Model saved to:", artifact_path)
print("Metrics saved to:", metrics_path)
print("Training rows:", len(X_train))
print("Testing rows:", len(X_test))