from datetime import date, datetime, timedelta

from flask import Blueprint, g, request

from ..middleware.auth import token_required
from ..models.user import user_store
from ..utils.response import error_response, success_response

stress_bp = Blueprint("stress_bp", __name__)
RATING_LABELS = {
    1: "Very low",
    2: "Low",
    3: "Moderate",
    4: "High",
    5: "Very high",
}
LEGACY_RATINGS = {
    "low": 2,
    "moderate": 3,
    "high": 4,
}
STRESS_CATEGORIES = {
    "Work / Studies",
    "Poor Sleep",
    "Cycle / Cramps",
    "Late Screen Time",
    "Personal / Family",
    "Health Worry",
    "Work or study",
    "Relationships",
    "Health",
    "Finances",
    "Daily responsibilities",
    "Other",
}


def _parse_date(value):
    try:
        parsed = date.fromisoformat(value)
        return parsed if parsed.isoformat() == value else None
    except (TypeError, ValueError):
        return None


def _validate_record(payload):
    if not isinstance(payload, dict):
        return None, "Request body must be a JSON object."
    record_date = payload.get("date")
    if not isinstance(record_date, str) or _parse_date(record_date) is None:
        return None, "Date must be a valid date in YYYY-MM-DD format."
    if date.fromisoformat(record_date) > date.today():
        return None, "Stress check-ins cannot be dated in the future."
    time = payload.get("time") or "12:00"
    if not isinstance(time, str):
        return None, "Time must use valid 24-hour HH:MM format."
    try:
        datetime.strptime(time, "%H:%M")
    except ValueError:
        return None, "Time must use valid 24-hour HH:MM format."

    score = payload.get("stressScore")
    if score is None:
        legacy_level = str(payload.get("stressLevel") or "").strip().lower()
        score = LEGACY_RATINGS.get(legacy_level)
    if isinstance(score, bool) or not isinstance(score, int) or score not in RATING_LABELS:
        return None, "Self-reported stress rating must be an integer from 1 to 5."
    category = payload.get("category")
    if isinstance(category, str):
        category = category.strip()
    if category == "":
        category = None
    if category is not None and (not isinstance(category, str) or category not in STRESS_CATEGORIES):
        return None, "Select a valid stress category."
    notes = payload.get("notes", "")
    if not isinstance(notes, str) or len(notes) > 2000:
        return None, "Notes must be text no longer than 2000 characters."

    return {
        "date": record_date,
        "time": time,
        "stressScore": score,
        "stressLevel": RATING_LABELS[score],
        "category": category,
        "notes": notes.strip() or None,
    }, None


def _get_records():
    records = user_store.get_stress_logs_by_user_id(g.user_id)
    start = request.args.get("from")
    end = request.args.get("to")
    start_date = _parse_date(start) if start else None
    end_date = _parse_date(end) if end else None
    if (start and start_date is None) or (end and end_date is None):
        return None, "Date filters must use valid YYYY-MM-DD dates."
    if start_date and end_date and start_date > end_date:
        return None, "The start date cannot be after the end date."
    return [
        item for item in records
        if (start_date is None or item.get("date", "") >= start_date.isoformat())
        and (end_date is None or item.get("date", "") <= end_date.isoformat())
    ], None


def _build_summary(records, days):
    end_date = date.today()
    start_date = end_date - timedelta(days=days - 1)
    filtered = [
        item for item in records
        if start_date.isoformat() <= item.get("date", "") <= end_date.isoformat()
    ]
    ordered = sorted(filtered, key=lambda item: (item.get("date", ""), item.get("time", "")))
    scores = [
        item.get("stressScore")
        for item in ordered
        if isinstance(item.get("stressScore"), int)
        and not isinstance(item.get("stressScore"), bool)
        and item.get("stressScore") in RATING_LABELS
    ]
    trend = "Not enough recorded check-ins to compare."
    if len(scores) >= 2:
        change = scores[-1] - scores[0]
        trend = (
            "Self-reported ratings were unchanged across the period."
            if change == 0
            else "Self-reported ratings were higher in the latest check-in."
            if change > 0
            else "Self-reported ratings were lower in the latest check-in."
        )
    latest_score = scores[-1] if scores else None
    return {
        "periodDays": days,
        "currentStressLevel": RATING_LABELS[latest_score] if latest_score else "Not enough data",
        "averageRating": round(sum(scores) / len(scores), 1) if scores else None,
        "checkIns": len(filtered),
        "trend": trend,
        "recentStressPattern": trend,
        "message": "Stress ratings are self-reported wellness observations, not clinical measurements or diagnoses.",
    }


@stress_bp.route("", methods=["POST"], strict_slashes=False)
@token_required
def create_stress_log():
    record, error = _validate_record(request.get_json(silent=True) or {})
    if error:
        return error_response(error, 400)
    saved = user_store.save_stress_log(g.user_id, record)
    return success_response("Stress check-in saved successfully.", {"stress": saved}, 201)


@stress_bp.route("", methods=["GET"], strict_slashes=False)
@token_required
def get_stress_logs():
    records, error = _get_records()
    if error:
        return error_response(error, 400)
    return success_response("Stress logs fetched successfully.", {"stressLogs": records}, 200)


@stress_bp.route("/summary", methods=["GET"], strict_slashes=False)
@token_required
def get_stress_summary():
    days = request.args.get("days", "30")
    if days not in {"7", "14", "30", "90"}:
        return error_response("The summary period must be 7, 14, 30, or 90 days.", 400)
    summary = _build_summary(user_store.get_stress_logs_by_user_id(g.user_id), int(days))
    return success_response("Stress summary generated successfully.", {"summary": summary}, 200)


@stress_bp.route("/<record_id>", methods=["PUT"], strict_slashes=False)
@token_required
def update_stress_log(record_id):
    record, error = _validate_record(request.get_json(silent=True) or {})
    if error:
        return error_response(error, 400)
    updated = user_store.update_stress_log(g.user_id, record_id, record)
    if not updated:
        return error_response("Stress record not found.", 404)
    return success_response("Stress record updated successfully.", {"stress": updated}, 200)


@stress_bp.route("/<record_id>", methods=["DELETE"], strict_slashes=False)
@token_required
def delete_stress_log(record_id):
    if not user_store.delete_stress_log(g.user_id, record_id):
        return error_response("Stress record not found.", 404)
    return success_response("Stress record deleted successfully.", None, 200)
