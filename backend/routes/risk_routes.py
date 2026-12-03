from datetime import datetime, timezone

from flask import Blueprint, g, request

from ..middleware.auth import token_required
from ..ml.predict import predict_risk
from ..models.user import user_store
from ..utils.response import error_response, success_response
from ..services.preventive_assessment import create_preventive_assessment


risk_bp = Blueprint("risk_bp", __name__)


def _build_input_snapshot(profile):
    """Capture the profile information used for this assessment."""
    if not profile:
        return {}

    return {
        "age": profile.get("age"),
        "height": profile.get("height"),
        "weight": profile.get("weight"),
        "bmi": profile.get("bmi"),
        "activityLevel": profile.get("activityLevel"),
        "sleepHours": profile.get("sleepHours"),
        "stressLevel": profile.get("stressLevel"),
        "dietType": profile.get("dietType"),
        "cycleRegularity": profile.get("cycleRegularity"),
        "cycleLength": profile.get("cycleLength"),
        "symptomSeverity": profile.get("symptomSeverity"),
        "symptoms": profile.get("symptoms", []),
        "allergies": profile.get("allergies", []),
        "eatingPattern": profile.get("eatingPattern", []),
    }


@risk_bp.route("", methods=["POST"], strict_slashes=False)
@token_required
def run_assessment():
    """Generate and save a personalized ML + SHAP preventive risk assessment."""

    profile = user_store.get_profile_by_user_id(g.user_id)

    if not profile or not profile.get("profileCompleted"):
        return error_response(
            "Please complete your profile before running an assessment.",
            400,
        )

    overrides = request.get_json(silent=True)
    effective_profile = {**profile, **(overrides if isinstance(overrides, dict) else {})}
    if effective_profile.get("height") and effective_profile.get("weight"):
        try:
            h = float(effective_profile["height"])
            w = float(effective_profile["weight"])
            if h > 0 and w > 0:
                effective_profile["bmi"] = round(w / ((h / 100.0) ** 2), 1)
        except (TypeError, ValueError):
            pass

    ml_result = predict_risk(effective_profile)
    assessment = create_preventive_assessment(effective_profile)

    if not assessment.get("available"):
        return error_response(
            assessment.get(
                "message",
                "Preventive assessment is unavailable.",
            ),
            400,
        )

    shap_factors = ml_result.get("shapFactors", []) if ml_result.get("available") else []
    recommendations = list(assessment.get("recommendations", []))

    assessment_date = datetime.now(timezone.utc).isoformat()
    risk_score = ml_result.get("riskScore") if ml_result.get("available") else assessment.get("riskScore", 0.0)
    risk_level = ml_result.get("riskLevel") if ml_result.get("available") else assessment.get("riskLevel", "Low")
    model_name = ml_result.get("modelName") if ml_result.get("available") else assessment.get("modelName", "Preventive Wellness Model")
    model_version = ml_result.get("modelVersion") if ml_result.get("available") else "1.0"
    input_snapshot = _build_input_snapshot(effective_profile)

    record_data = {
        "assessmentType": "ml_shap_preventive_assessment",
        "title": assessment.get(
            "title",
            "Your Preventive Health Summary",
        ),
        "insights": assessment.get("insights", []),
        "recommendations": recommendations,
        "preventivePlan": assessment.get("preventivePlan"),
        "disclaimer": assessment.get("disclaimer", ""),
        "assessmentDate": assessment_date,
        "inputSnapshot": input_snapshot,
        "riskScore": risk_score,
        "riskLevel": risk_level,
        "modelName": model_name,
        "modelVersion": model_version,
        "shapFactors": shap_factors,
    }

    risk_record = user_store.save_risk_assessment(
        g.user_id,
        record_data,
    )

    assessment_payload = {
        **assessment,
        "recommendations": recommendations,
        "preventivePlan": assessment.get("preventivePlan"),
        "inputSnapshot": input_snapshot,
        "riskScore": risk_score,
        "riskLevel": risk_level,
        "modelName": model_name,
        "modelVersion": model_version,
        "shapFactors": shap_factors,
        "recordId": risk_record.get("id"),
        "savedAt": risk_record.get("createdAt", assessment_date),
    }

    return success_response(
        "Preventive health assessment completed successfully.",
        {
            "assessment": assessment_payload,
            "history": user_store.get_risk_assessments_by_user_id(
                g.user_id
            ),
        },
        200,
    )


@risk_bp.route("/history", methods=["GET"], strict_slashes=False)
@token_required
def get_history():
    """Return assessment history belonging to the authenticated user."""

    history = user_store.get_risk_assessments_by_user_id(g.user_id)

    return success_response(
        "Assessment history fetched successfully.",
        {"history": history},
        200,
    )