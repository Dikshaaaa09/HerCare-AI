from flask import Blueprint, g, request

from ..middleware.auth import token_required
from ..models.user import user_store
from ..utils.response import error_response, success_response


profile_bp = Blueprint("profile_bp", __name__)


def normalize_list(value):
    if value is None:
        return []
    if isinstance(value, list):
        return value
    if isinstance(value, str):
        return [item.strip() for item in value.split(",") if item.strip()]
    return [value]


def normalize_profile_data(raw_data):
    data = raw_data or {}
    # Convert empty strings to None for numeric fields to avoid conversion errors
    def clean_numeric(val):
        return None if val == "" else val

    profile = {
        "age": clean_numeric(data.get("age")),
        "height": clean_numeric(data.get("height")),
        "weight": clean_numeric(data.get("weight")),
        "bmi": clean_numeric(data.get("bmi")),
        "activityLevel": data.get("activityLevel"),
        "sleepHours": data.get("sleepHours"),
        "stressLevel": data.get("stressLevel"),
        "exerciseTypes": normalize_list(data.get("exerciseTypes")),
        "dietType": data.get("dietType"),
        "foodPreferences": normalize_list(data.get("foodPreferences")),
        "allergies": normalize_list(data.get("allergies")),
        "eatingPattern": normalize_list(data.get("eatingPattern")),
        "cycleRegularity": data.get("cycleRegularity"),
        "cycleLength": clean_numeric(data.get("cycleLength")),
        "symptoms": normalize_list(data.get("symptoms")),
        "symptomSeverity": data.get("symptomSeverity"),
        "profileCompleted": bool(data.get("profileCompleted", True)),
    }

    try:
        if profile["age"] is not None:
            profile["age"] = int(profile["age"])
        if profile["height"] is not None:
            profile["height"] = float(profile["height"])
        if profile["weight"] is not None:
            profile["weight"] = float(profile["weight"])
        if profile["bmi"] is not None:
            profile["bmi"] = float(profile["bmi"])
        if profile["cycleLength"] is not None:
            profile["cycleLength"] = int(profile["cycleLength"])
    except (TypeError, ValueError):
        return None

    return profile


@profile_bp.route("", methods=["GET"], strict_slashes=False)
@token_required
def get_profile():
    profile = user_store.get_profile_by_user_id(g.user_id)
    return success_response("Profile fetched successfully.", {"profile": profile}, 200)


@profile_bp.route("", methods=["POST"], strict_slashes=False)
@token_required
def create_profile():
    payload = request.get_json(silent=True) or {}
    sanitized = normalize_profile_data(payload)
    if sanitized is None:
        return error_response("Profile values must be valid numbers.", 400)

    if sanitized["age"] is None or sanitized["age"] < 18 or sanitized["age"] > 70:
        return error_response("Age must be between 18 and 70.", 400)
    if sanitized["height"] is None or sanitized["height"] <= 0:
        return error_response("Height must be a positive number.", 400)
    if sanitized["weight"] is None or sanitized["weight"] <= 0:
        return error_response("Weight must be a positive number.", 400)

    profile = user_store.save_profile(g.user_id, sanitized)
    return success_response("Profile saved successfully.", {"profile": profile}, 201)


@profile_bp.route("", methods=["PUT"], strict_slashes=False)
@token_required
def update_profile():
    payload = request.get_json(silent=True) or {}
    sanitized = normalize_profile_data(payload)
    if sanitized is None:
        return error_response("Profile values must be valid numbers.", 400)

    if sanitized["age"] is None or sanitized["age"] < 18 or sanitized["age"] > 70:
        return error_response("Age must be between 18 and 70.", 400)
    if sanitized["height"] is None or sanitized["height"] <= 0:
        return error_response("Height must be a positive number.", 400)
    if sanitized["weight"] is None or sanitized["weight"] <= 0:
        return error_response("Weight must be a positive number.", 400)

    profile = user_store.save_profile(g.user_id, sanitized)
    return success_response("Profile updated successfully.", {"profile": profile}, 200)
