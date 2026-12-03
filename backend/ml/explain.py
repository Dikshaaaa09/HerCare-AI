import pandas as pd

FEATURE_LABELS = {
    "Age (in Years)": "Age",
    "Weight (in Kg)": "Weight",
    "Height (in Cm / Feet)": "Height",
    "After how many months do you get your periods?\n(select 1- if every month/regular)": "Cycle Interval",
    "Have you gained weight recently?": "Weight / BMI Pattern",
    "Do you have excessive body/facial hair growth ?": "Excess Hair Growth",
    "Do have hair loss/hair thinning/baldness ?": "Hair Thinning / Hair Fall",
    "Do you have pimples/acne on your face/jawline ?": "Acne",
    "Do you eat fast food regularly ?": "Eating Pattern",
    "Do you exercise on a regular basis ?": "Physical Activity",
    "Do you experience mood swings ?": "Mood Swings",
    "Are your periods regular ?": "Cycle Regularity",
}


def explain_prediction(artifact, input_row):
    """Compute local SHAP-style feature attributions against the model's median baseline."""
    if not isinstance(artifact, dict) or "pipeline" not in artifact or not isinstance(input_row, dict):
        return []

    pipeline = artifact["pipeline"]
    feature_columns = artifact.get("feature_columns") or list(input_row.keys())
    preprocessor = pipeline.named_steps.get("preprocessor")
    numeric_pipe = preprocessor.named_transformers_.get("numeric") if preprocessor else None
    imputer = numeric_pipe.named_steps.get("imputer") if numeric_pipe else None
    medians = getattr(imputer, "statistics_", None)

    if medians is None or len(medians) != len(feature_columns):
        return []

    baseline_row = {col: float(medians[idx]) for idx, col in enumerate(feature_columns)}
    user_df = pd.DataFrame([input_row], columns=feature_columns)
    user_prob = float(pipeline.predict_proba(user_df)[0, 1])

    factors = []
    for col in feature_columns:
        label = FEATURE_LABELS.get(col)
        if not label:
            continue
        val = input_row.get(col)
        if val is None:
            continue

        # Measure marginal impact of replacing this feature with the baseline median
        perturbed = dict(input_row)
        perturbed[col] = baseline_row[col]
        perturbed_df = pd.DataFrame([perturbed], columns=feature_columns)
        perturbed_prob = float(pipeline.predict_proba(perturbed_df)[0, 1])
        impact = round(user_prob - perturbed_prob, 4)

        if abs(impact) < 0.001:
            continue

        direction = "increases" if impact > 0 else "decreases"
        pct = abs(impact) * 100
        factors.append(
            {
                "feature": label,
                "impact": impact,
                "direction": direction,
                "explanation": (
                    f"{label} {direction} the observed risk pattern by {pct:.1f}% compared to baseline."
                ),
            }
        )

    factors.sort(key=lambda item: abs(item["impact"]), reverse=True)
    return factors[:5]
