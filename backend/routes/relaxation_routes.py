import logging
from datetime import datetime, timedelta, timezone

from flask import Blueprint, g, request

from ..middleware.auth import token_required
from ..models.user import user_store
from ..recommendations.relaxation_engine import recommend_relaxation_activity
from ..utils.response import error_response, success_response

relaxation_bp = Blueprint("relaxation_bp", __name__)
logger = logging.getLogger(__name__)
SESSION_DURATIONS = {
    "breathing": {5},
    "meditation": {5, 10, 15},
    "mindfulness": {1},
    "bedtime relaxation": {5},
    "body relaxation": {5},
    "memory match": set(range(1, 61))
}


def _normalize_session_type(value):
    normalized = " ".join(str(value or "").strip().lower().replace("-", " ").split())
    if "meditation" in normalized:
        return "meditation"
    if "mindfulness" in normalized:
        return "mindfulness"
    if "breathing" in normalized:
        return "breathing"
    if "memory" in normalized:
        return "memory match"
    return normalized


@relaxation_bp.route("/session", methods=["POST"], strict_slashes=False)
@token_required
def create_relaxation_session():
    payload = request.get_json(silent=True) or {}
    if not isinstance(payload, dict):
        return error_response("Request body must be a JSON object.", 400)
    session_type = _normalize_session_type(payload.get("sessionType"))
    duration_minutes = payload.get("durationMinutes")

    if session_type not in SESSION_DURATIONS:
        return error_response("Choose a valid relaxation session type.", 400)
    if (
        isinstance(duration_minutes, bool)
        or not isinstance(duration_minutes, int)
        or duration_minutes not in SESSION_DURATIONS[session_type]
    ):
        return error_response("The selected duration is not available for this session.", 400)
    if payload.get("completed") is not True:
        return error_response("Only completed sessions can be saved.", 400)

    completed_at = datetime.now(timezone.utc).isoformat()
    record = user_store.save_relaxation_session(
        g.user_id,
        {
            "sessionType": session_type,
            "durationMinutes": duration_minutes,
            "completed": True,
            "date": completed_at[:10],
            "completedAt": completed_at,
            "createdAt": completed_at,
        },
    )

    return success_response("Relaxation session saved successfully.", {"session": record}, 201)


@relaxation_bp.route("/history", methods=["GET"], strict_slashes=False)
@token_required
def get_relaxation_history():
    sessions = user_store.get_relaxation_sessions_by_user_id(g.user_id)
    return success_response("Relaxation history fetched successfully.", {"sessions": sessions}, 200)


@relaxation_bp.route("/summary", methods=["GET"], strict_slashes=False)
@token_required
def get_relaxation_summary():
    sessions = [
        session for session in user_store.get_relaxation_sessions_by_user_id(g.user_id)
        if session.get("completed") is True
        and isinstance(session.get("durationMinutes"), int)
        and not isinstance(session.get("durationMinutes"), bool)
        and session.get("durationMinutes") > 0
    ]
    total_minutes = sum(session["durationMinutes"] for session in sessions)
    total_sessions = len(sessions)
    this_week = 0
    today = datetime.utcnow().date()
    week_start = today - timedelta(days=today.weekday())
    for session in sessions:
        session_date = session.get("date")
        if session_date:
            try:
                item_date = datetime.strptime(session_date, "%Y-%m-%d").date()
                if week_start <= item_date <= today:
                    this_week += session["durationMinutes"]
            except (TypeError, ValueError):
                logger.warning("Ignoring relaxation session with an invalid date for summary.")

    most_used = "Not enough data"
    if sessions:
        counts = {}
        for session in sessions:
            key = session.get("sessionType") or "general"
            counts[key] = counts.get(key, 0) + 1
        most_used = max(counts, key=counts.get)

    return success_response(
        "Relaxation summary generated successfully.",
        {
            "summary": {
                "totalSessions": total_sessions,
                "thisWeekMinutes": this_week,
                "totalMinutes": total_minutes,
                "mostUsedSession": most_used,
                "message": "No completed sessions recorded yet." if total_sessions == 0 else "Summary of your completed relaxation sessions.",
            }
        },
        200,
    )


@relaxation_bp.route("/recommendation", methods=["GET"], strict_slashes=False)
@token_required
def get_relaxation_recommendation():
    profile = user_store.get_profile_by_user_id(g.user_id) or {}
    sleep_logs = user_store.get_sleep_logs_by_user_id(g.user_id)
    sessions = user_store.get_relaxation_sessions_by_user_id(g.user_id)
    sleep_summary = {
        "sleepConsistency": "Not enough data",
        "loggedDays": len(sleep_logs),
    }
    if sleep_logs:
        sleep_summary = {
            "sleepConsistency": "Variable" if len(sleep_logs) >= 2 else "Not enough data",
            "loggedDays": len(sleep_logs),
        }
    stress_level = (profile.get("stressLevel") or "Moderate")
    result = recommend_relaxation_activity(stress_level, sleep_summary, sessions)
    return success_response("Relaxation recommendation generated successfully.", {"recommendation": result}, 200)
