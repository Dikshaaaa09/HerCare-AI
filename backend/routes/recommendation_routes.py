from datetime import date, timedelta

from flask import Blueprint, g, request

from ..middleware.auth import token_required
from ..models.user import user_store
from ..recommendations.lifestyle_engine import generate_lifestyle_recommendations
from ..recommendations.nutrition_engine import generate_nutrition_recommendations
from ..recommendations.relaxation_engine import recommend_relaxation_activity
from ..recommendations.sleep_engine import build_sleep_summary, generate_sleep_guidance
from ..utils.response import error_response, success_response

recommend_bp = Blueprint("recommend_bp", __name__)


def _latest_risk_assessment(user_id):
    history = user_store.get_risk_assessments_by_user_id(user_id)
    return history[0] if history else None


def _build_stress_summary(stress_logs):
    ratings = [
        record.get("stressScore")
        for record in stress_logs
        if isinstance(record.get("stressScore"), int)
        and not isinstance(record.get("stressScore"), bool)
        and 1 <= record["stressScore"] <= 5
    ]
    trend = "Not enough recorded check-ins to compare."
    if len(ratings) >= 2:
        change = ratings[-1] - ratings[-2]
        trend = (
            "The latest self-reported rating was unchanged from the previous check-in."
            if change == 0
            else "The latest self-reported rating was higher than the previous check-in."
            if change > 0
            else "The latest self-reported rating was lower than the previous check-in."
        )
    labels = {1: "Very low", 2: "Low", 3: "Moderate", 4: "High", 5: "Very high"}
    return {
        "currentStressLevel": labels.get(ratings[-1], "Not enough data") if ratings else "Not enough data",
        "checkIns": len(stress_logs),
        "trend": trend,
        "message": "Self-reported ratings describe personal observations and are not clinical measurements or diagnoses.",
    }


@recommend_bp.route("/nutrition/recommendations", methods=["GET"], strict_slashes=False)
@token_required
def get_nutrition_recommendations():
    profile = user_store.get_profile_by_user_id(g.user_id)
    if not profile:
        return error_response("Complete your profile to receive personalized guidance.", 400)

    assessment = _latest_risk_assessment(g.user_id)
    recommendations = generate_nutrition_recommendations(profile, assessment)
    today_str = date.today().isoformat()
    today_meals = user_store.get_meal_logs_by_user_id(g.user_id, today_str)
    water = user_store.get_water_log(g.user_id, today_str)
    recommendations["todayCompletion"] = {
        "date": today_str,
        "mealsLogged": len(today_meals),
        "targetMeals": 4,
        "waterGlasses": water.get("glasses", 0),
        "targetWater": 8,
    }
    return success_response("Nutrition recommendations generated successfully.", recommendations, 200)


@recommend_bp.route("/nutrition/meals", methods=["GET"], strict_slashes=False)
@token_required
def get_nutrition_meals():
    date_str = request.args.get("date")
    meals = user_store.get_meal_logs_by_user_id(g.user_id, date_str)
    return success_response("Meals fetched successfully.", {"meals": meals}, 200)


@recommend_bp.route("/nutrition/meals", methods=["POST"], strict_slashes=False)
@token_required
def create_nutrition_meal():
    payload = request.get_json(silent=True) or {}
    if not isinstance(payload, dict):
        return error_response("Request body must be a JSON object.", 400)
    name = str(payload.get("name") or "").strip()
    if not name:
        return error_response("Meal name is required.", 400)
    meal_type = str(payload.get("mealType") or "breakfast").strip()
    meal_date = payload.get("date") or date.today().isoformat()
    saved = user_store.save_meal_log(
        g.user_id,
        {
            "date": meal_date,
            "mealType": meal_type,
            "name": name,
            "notes": str(payload.get("notes") or "").strip() or None,
        },
    )
    return success_response("Meal logged successfully.", {"meal": saved}, 201)


@recommend_bp.route("/nutrition/meals/<record_id>", methods=["PUT"], strict_slashes=False)
@token_required
def update_nutrition_meal(record_id):
    payload = request.get_json(silent=True) or {}
    if not isinstance(payload, dict):
        return error_response("Request body must be a JSON object.", 400)
    updated = user_store.update_meal_log(g.user_id, record_id, payload)
    if not updated:
        return error_response("Meal record not found.", 404)
    return success_response("Meal updated successfully.", {"meal": updated}, 200)


@recommend_bp.route("/nutrition/meals/<record_id>", methods=["DELETE"], strict_slashes=False)
@token_required
def delete_nutrition_meal(record_id):
    if not user_store.delete_meal_log(g.user_id, record_id):
        return error_response("Meal record not found.", 404)
    return success_response("Meal deleted successfully.", None, 200)


@recommend_bp.route("/nutrition/water", methods=["GET"], strict_slashes=False)
@token_required
def get_nutrition_water():
    date_str = request.args.get("date") or date.today().isoformat()
    water = user_store.get_water_log(g.user_id, date_str)
    return success_response("Water intake fetched successfully.", {"water": water}, 200)


@recommend_bp.route("/nutrition/water", methods=["POST"], strict_slashes=False)
@token_required
def save_nutrition_water():
    payload = request.get_json(silent=True) or {}
    date_str = payload.get("date") or date.today().isoformat()
    glasses = payload.get("glasses", 0)
    if isinstance(glasses, bool) or not isinstance(glasses, int) or glasses < 0 or glasses > 8:
        return error_response("Water glasses must be an integer between 0 and 8.", 400)
    saved = user_store.save_water_log(g.user_id, date_str, glasses)
    return success_response("Water intake saved successfully.", {"water": saved}, 200)


@recommend_bp.route("/lifestyle/recommendations", methods=["GET"], strict_slashes=False)
@token_required
def get_lifestyle_recommendations():
    profile = user_store.get_profile_by_user_id(g.user_id)
    if not profile:
        return error_response("Complete your profile to receive personalized guidance.", 400)

    assessment = _latest_risk_assessment(g.user_id)
    recommendations = generate_lifestyle_recommendations(profile, assessment)
    activity_logs = user_store.get_activity_logs_by_user_id(g.user_id)
    if activity_logs:
        week_ago = (date.today() - timedelta(days=6)).isoformat()
        recent_logs = [log for log in activity_logs if (log.get("date") or "") >= week_ago]
        active_days = len({log.get("date") for log in recent_logs if log.get("date")})
        total_minutes = sum(
            log.get("minutes", 0)
            for log in recent_logs
            if isinstance(log.get("minutes"), int) and not isinstance(log.get("minutes"), bool)
        )
        recommendations["snapshot"]["activeDays"] = f"{active_days} day(s) (last 7 days)"
        recommendations["snapshot"]["exerciseMinutes"] = f"{total_minutes} min (last 7 days)"
    return success_response("Lifestyle recommendations generated successfully.", recommendations, 200)


@recommend_bp.route("/lifestyle/activity", methods=["GET"], strict_slashes=False)
@token_required
def get_lifestyle_activity():
    logs = user_store.get_activity_logs_by_user_id(g.user_id)
    return success_response("Activity logs fetched successfully.", {"activityLogs": logs}, 200)


@recommend_bp.route("/lifestyle/activity", methods=["POST"], strict_slashes=False)
@token_required
def create_lifestyle_activity():
    payload = request.get_json(silent=True) or {}
    if not isinstance(payload, dict):
        return error_response("Request body must be a JSON object.", 400)
    log_date = payload.get("date") or date.today().isoformat()
    try:
        parsed_date = date.fromisoformat(log_date)
    except (TypeError, ValueError):
        return error_response("Date must be a valid YYYY-MM-DD date.", 400)
    if parsed_date > date.today():
        return error_response("Activity logs cannot be dated in the future.", 400)
    activity_type = str(payload.get("activityType") or "").strip()
    if not activity_type or len(activity_type) > 80:
        return error_response("Activity type is required.", 400)
    minutes = payload.get("minutes")
    if isinstance(minutes, bool) or not isinstance(minutes, int) or minutes < 1 or minutes > 600:
        return error_response("Minutes must be an integer between 1 and 600.", 400)
    notes = str(payload.get("notes") or "").strip() or None
    saved = user_store.save_activity_log(
        g.user_id,
        {
            "date": log_date,
            "activityType": activity_type,
            "minutes": minutes,
            "completed": bool(payload.get("completed", True)),
            "notes": notes,
        },
    )
    return success_response("Activity logged successfully.", {"activity": saved}, 201)


@recommend_bp.route("/sleep-stress/recommendations", methods=["GET"], strict_slashes=False)
@token_required
def get_sleep_stress_recommendations():
    profile = user_store.get_profile_by_user_id(g.user_id)
    sleep_logs = user_store.get_sleep_logs_by_user_id(g.user_id)
    relaxation_history = user_store.get_relaxation_sessions_by_user_id(g.user_id)

    sleep_summary = build_sleep_summary(sleep_logs)

    payload = {
        "sleep": generate_sleep_guidance(profile, sleep_summary),
        "stress": [
            "Take a short breathing break if stress feels elevated.",
            "Keep stress-management habits simple and realistic.",
            "Protect regular sleep and break times during busy periods.",
        ],
        "relaxation": [
            recommend_relaxation_activity(
                profile.get("stressLevel") if profile else "Moderate",
                sleep_summary,
                relaxation_history,
            )
        ],
    }
    return success_response("Sleep, stress, and relaxation recommendations generated successfully.", payload, 200)


@recommend_bp.route("/preventive-plan", methods=["GET"], strict_slashes=False)
@token_required
def get_preventive_plan():
    profile = user_store.get_profile_by_user_id(g.user_id)
    if not profile:
        return error_response("Complete your profile to receive personalized guidance.", 400)

    assessment = _latest_risk_assessment(g.user_id)
    nutrition = generate_nutrition_recommendations(profile, assessment)
    lifestyle = generate_lifestyle_recommendations(profile, assessment)
    sleep_logs = user_store.get_sleep_logs_by_user_id(g.user_id)
    stress_logs = user_store.get_stress_logs_by_user_id(g.user_id)
    relaxation_history = user_store.get_relaxation_sessions_by_user_id(g.user_id)
    sleep_summary = build_sleep_summary(sleep_logs)
    stress_summary = _build_stress_summary(stress_logs)

    risk_level = (assessment or {}).get("riskLevel") or "Not assessed yet"

    payload = {
        "riskContext": {
            "estimatedRisk": risk_level,
            "assessmentExists": bool(assessment),
        },
        "nutrition": nutrition,
        "lifestyle": lifestyle,
        "sleep": {
            "summary": sleep_summary,
            "guidance": generate_sleep_guidance(profile, sleep_summary),
        },
        "stress": {
            "summary": stress_summary,
            "guidance": [
                "Take a short breathing pause or brief mindful reset.",
                "Keep stress-management routines simple and realistic.",
                "Protect regular rest and focus breaks during busy days.",
            ],
        },
        "relaxation": {
            "recommendedActivity": recommend_relaxation_activity(profile.get("stressLevel") or "Moderate", sleep_summary, relaxation_history),
        },
        "preventiveSummary": "These recommendations are for educational and preventive wellness purposes and do not replace professional medical advice.",
    }
    return success_response("Preventive plan generated successfully.", payload, 200)
