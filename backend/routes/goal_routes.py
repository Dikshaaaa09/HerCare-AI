from datetime import date, timedelta

from flask import Blueprint, g, request

from ..middleware.auth import token_required
from ..models.user import user_store
from ..services.progress_service import (
    CATEGORY_TO_METRIC,
    GOAL_CATEGORIES,
    goal_progress,
    records_in_period,
    tracking_records,
)
from ..utils.response import error_response, success_response

goals_bp = Blueprint("goals_bp", __name__)
GOAL_STATUSES = {"active", "paused", "completed"}
ALLOWED_WINDOWS = {7, 30, 90}


def _validate_goal(payload, existing=None):
    if not isinstance(payload, dict):
        return None, "Request body must be a JSON object."
    existing = existing or {}
    title = payload.get("title", existing.get("title", ""))
    category = payload.get("category", existing.get("category"))
    description = payload.get("description", existing.get("description", ""))
    target_count = payload.get("targetCount", existing.get("targetCount", 1))
    target_window = payload.get("targetWindowDays", existing.get("targetWindowDays", 30))
    status = payload.get("status", existing.get("status", "active"))

    if not isinstance(title, str) or not title.strip() or len(title.strip()) > 120:
        return None, "Goal title is required and must be 120 characters or fewer."
    if not isinstance(category, str) or category not in GOAL_CATEGORIES:
        return None, "Choose a valid goal category."
    if not isinstance(description, str) or len(description) > 1000:
        return None, "Goal description must be text no longer than 1000 characters."
    if isinstance(target_count, bool) or not isinstance(target_count, int) or not 1 <= target_count <= 365:
        return None, "Target count must be a whole number from 1 to 365."
    if isinstance(target_window, bool) or not isinstance(target_window, int) or target_window not in ALLOWED_WINDOWS:
        return None, "Goal window must be 7, 30, or 90 days."
    if not isinstance(status, str) or status not in GOAL_STATUSES:
        return None, "Goal status must be active, paused, or completed."

    metric = CATEGORY_TO_METRIC.get(category)
    if category == "General Wellness":
        metric = "all_tracking"
    if metric is None:
        metric = "unsupported"
    source = payload.get("source", existing.get("source", "personal"))
    if source not in {"personal", "suggested"}:
        source = "personal"
    return {
        "title": title.strip(),
        "category": category,
        "description": description.strip(),
        "targetCount": target_count,
        "targetWindowDays": target_window,
        "metric": metric,
        "status": status,
        "source": source,
    }, None


def _with_progress(goal, records=None):
    return {
        **goal,
        "progress": goal_progress(goal, records or tracking_records(goal["userId"])),
    }


@goals_bp.route("", methods=["POST"])
@token_required
def create_goal():
    payload, error = _validate_goal(request.get_json(silent=True))
    if error:
        return error_response(error, 400)
    payload["status"] = "active"
    goal = user_store.create_goal(g.user_id, payload)
    return success_response(
        "Goal created successfully.",
        {"goal": _with_progress(goal)},
        201,
    )


@goals_bp.route("", methods=["GET"])
@token_required
def get_goals():
    records = tracking_records(g.user_id)
    goals = user_store.get_goals_by_user_id(g.user_id)
    return success_response(
        "Goals fetched successfully.",
        {"goals": [_with_progress(goal, records) for goal in goals]},
    )


@goals_bp.route("/suggestions", methods=["GET"])
@token_required
def get_goal_suggestions():
    profile = user_store.get_profile_by_user_id(g.user_id) or {}
    records = tracking_records(g.user_id)
    today = date.today()
    week_start = today - timedelta(days=6)

    sleep_7d = records_in_period(records["sleep_logs"], "sleep_logs", week_start, today)
    sleep_durations = [
        item["durationMinutes"]
        for item in sleep_7d
        if isinstance(item.get("durationMinutes"), int)
        and not isinstance(item.get("durationMinutes"), bool)
        and 0 < item["durationMinutes"] < 24 * 60
    ]
    avg_sleep_hours = (
        round((sum(sleep_durations) / len(sleep_durations)) / 60, 1)
        if sleep_durations
        else None
    )
    if avg_sleep_hours is None:
        raw_profile_sleep = profile.get("sleepHours")
        if isinstance(raw_profile_sleep, (int, float)) and not isinstance(raw_profile_sleep, bool) and raw_profile_sleep > 0:
            avg_sleep_hours = round(float(raw_profile_sleep), 1)

    if avg_sleep_hours is not None and avg_sleep_hours < 7:
        sleep_goal = {
            "title": "Build toward 7+ hours of sleep on 5 nights this week",
            "category": "Sleep",
            "description": f"Your recent average is {avg_sleep_hours} hrs—an earlier wind-down helps hormone balance.",
            "targetCount": 5,
            "targetWindowDays": 7,
        }
    elif avg_sleep_hours is not None:
        sleep_goal = {
            "title": "Keep up your healthy 7+ hour sleep routine 5 nights this week",
            "category": "Sleep",
            "description": f"You're averaging {avg_sleep_hours} hrs—staying consistent supports steady energy and recovery.",
            "targetCount": 5,
            "targetWindowDays": 7,
        }
    else:
        sleep_goal = {
            "title": "Aim for 7+ hours of sleep on 5 nights this week",
            "category": "Sleep",
            "description": "Logging your sleep helps build a restful, hormone-friendly evening routine.",
            "targetCount": 5,
            "targetWindowDays": 7,
        }

    stress_7d = records_in_period(records["stress_checkins"], "stress_checkins", week_start, today)
    stress_scores = [
        item["stressScore"]
        for item in stress_7d
        if isinstance(item.get("stressScore"), int)
        and not isinstance(item.get("stressScore"), bool)
        and 1 <= item["stressScore"] <= 5
    ]
    avg_stress = round(sum(stress_scores) / len(stress_scores), 1) if stress_scores else None
    profile_stress = str(profile.get("stressLevel") or "").strip()

    if avg_stress is not None and avg_stress >= 3.5:
        stress_desc = f"Your recent stress averaged {avg_stress}/5—gentle 5-minute pauses help calm daily tension."
    elif avg_stress is not None:
        stress_desc = f"Your recent stress averaged {avg_stress}/5—short relaxation breaks keep cortisol steady."
    elif profile_stress:
        stress_desc = f"With a {profile_stress.lower()} stress baseline, quick daily pauses help you recharge."
    else:
        stress_desc = "Short breathing or meditation breaks help ease daily tension and support recovery."

    relaxation_goal = {
        "title": "Take 4 short breathing or meditation breaks this week",
        "category": "Relaxation",
        "description": stress_desc,
        "targetCount": 4,
        "targetWindowDays": 7,
    }

    exercise_types = [
        str(item).strip().lower()
        for item in (profile.get("exerciseTypes") or [])
        if isinstance(item, str) and item.strip() and item.strip().lower() != "none"
    ]
    pref_label = " or ".join(exercise_types[:2]) if exercise_types else "movement"
    activity_7d = records_in_period(records["activity_logs"], "activity_logs", week_start, today)
    activity_level = str(profile.get("activityLevel") or "").lower()
    if "sedentary" in activity_level or "light" in activity_level or len(activity_7d) < 2:
        activity_goal = {
            "title": "Complete 4 light activity sessions this week",
            "category": "Activity",
            "description": f"Gentle {pref_label} sessions support insulin sensitivity and steady mood.",
            "targetCount": 4,
            "targetWindowDays": 7,
        }
    else:
        activity_goal = {
            "title": "Complete 4 movement sessions this week",
            "category": "Activity",
            "description": f"Keep your momentum going with {pref_label} to support energy and hormone balance.",
            "targetCount": 4,
            "targetWindowDays": 7,
        }

    allergies = [
        str(item).strip().lower()
        for item in (profile.get("allergies") or [])
        if isinstance(item, str) and item.strip() and item.strip().lower() not in {"none", "no allergies"}
    ]
    diet_type = str(profile.get("dietType") or "").strip()
    diet_lower = diet_type.lower() if diet_type and diet_type.lower() not in {"none", "no preference"} else ""
    symptom_7d = records_in_period(records["symptom_logs"], "symptom_logs", week_start, today)
    period_7d = records_in_period(records["period_records"], "period_records", week_start, today)

    if allergies or diet_lower or len(symptom_7d) > 0 or len(period_7d) > 0:
        nut_allergy = any("nut" in a for a in allergies)
        dairy_allergy = any("dairy" in a or "lactose" in a for a in allergies)
        gluten_allergy = any("gluten" in a or "wheat" in a for a in allergies)
        qualifiers = []
        if diet_lower:
            qualifiers.append(diet_lower)
        if nut_allergy:
            qualifiers.append("nut-free")
        elif dairy_allergy:
            qualifiers.append("dairy-free")
        elif gluten_allergy:
            qualifiers.append("gluten-free")
        meal_label = ", ".join(qualifiers) if qualifiers else "low-GI"
        fourth_goal = {
            "title": f"Log 10 balanced, {meal_label} meals this week",
            "category": "Nutrition",
            "description": "Steady protein and fiber at meals help keep blood sugar and energy balanced.",
            "targetCount": 10,
            "targetWindowDays": 7,
        }
    else:
        fourth_goal = {
            "title": "Track your cycle & symptoms 3 times this week",
            "category": "Symptom Tracking",
            "description": "Quick check-ins help you spot patterns across your cycle, energy, and mood.",
            "targetCount": 3,
            "targetWindowDays": 7,
        }

    suggestions = [sleep_goal, relaxation_goal, activity_goal, fourth_goal]
    return success_response("Suggested goals fetched successfully.", {"suggestions": suggestions})


@goals_bp.route("/<goal_id>", methods=["GET"])
@token_required
def get_goal(goal_id):
    goal = user_store.get_goal_by_id(g.user_id, goal_id)
    if not goal:
        return error_response("Goal not found.", 404)
    return success_response("Goal fetched successfully.", {"goal": _with_progress(goal)})


@goals_bp.route("/<goal_id>", methods=["PUT"])
@token_required
def update_goal(goal_id):
    existing = user_store.get_goal_by_id(g.user_id, goal_id)
    if not existing:
        return error_response("Goal not found.", 404)
    payload, error = _validate_goal(request.get_json(silent=True), existing)
    if error:
        return error_response(error, 400)
    updated = user_store.update_goal(g.user_id, goal_id, payload)
    if not updated:
        return error_response("Goal not found.", 404)
    return success_response(
        "Goal updated successfully.",
        {"goal": _with_progress(updated)},
    )


@goals_bp.route("/<goal_id>", methods=["DELETE"])
@token_required
def delete_goal(goal_id):
    if not user_store.delete_goal(g.user_id, goal_id):
        return error_response("Goal not found.", 404)
    return success_response("Goal deleted successfully.")
