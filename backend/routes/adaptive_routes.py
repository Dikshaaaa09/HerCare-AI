from datetime import datetime, timezone

from flask import Blueprint, g, request

from ..middleware.auth import token_required
from ..models.user import user_store
from ..recommendations.adaptive_engine import (
    INSUFFICIENT_MESSAGE,
    build_adaptive_plan,
    plan_fingerprint,
)
from ..services.progress_service import goal_progress, tracking_records
from ..utils.response import error_response, success_response

adaptive_bp = Blueprint("adaptive_bp", __name__)
FEEDBACK_RATINGS = {"Completed", "Helpful", "Skip", "Neutral", "Not helpful"}
FEEDBACK_REASONS = {
    "Too difficult",
    "Not suitable for me",
    "Too time-consuming",
    "I prefer another option",
    "Other",
}


def _current_plan(user_id, plans=None):
    plans = plans if plans is not None else user_store.get_adaptive_plans_by_user_id(user_id, 1)
    return plans[0] if plans else None


def _with_feedback(plan, user_id):
    if not plan:
        return None
    feedback_items = user_store.get_recommendation_feedback_by_user_id(user_id)
    enriched = {**plan}
    enriched["recommendations"] = [
        {
            **item,
            "feedback": next(
                (feedback for feedback in feedback_items if feedback.get("recommendationId") == item.get("id")),
                None,
            ),
        }
        for item in plan.get("recommendations", [])
    ]
    return enriched


def _build_current_result(user_id, previous=None):
    goals = user_store.get_goals_by_user_id(user_id)
    records = tracking_records(user_id)
    for goal in goals:
        goal["progress"] = goal_progress(goal, records)
    feedback = user_store.get_recommendation_feedback_by_user_id(user_id)
    profile = user_store.get_profile_by_user_id(user_id) or {}
    assessments = user_store.get_risk_assessments_by_user_id(user_id)
    latest_risk = assessments[0] if assessments else None
    result = build_adaptive_plan(
        records,
        goals,
        feedback,
        previous,
        preferences={"exerciseTypes": profile.get("exerciseTypes", [])},
        risk_assessment=latest_risk,
    )
    return result, records


@adaptive_bp.route("/status", methods=["GET"])
@token_required
def get_adaptive_status():
    result, _ = _build_current_result(g.user_id, _current_plan(g.user_id))
    has_history = bool(user_store.get_adaptive_plans_by_user_id(g.user_id, 1))
    return success_response(
        "Adaptive recommendation status fetched successfully.",
        {
            "status": result["status"],
            "message": (
                result["message"]
                if result["status"] == "ready"
                else INSUFFICIENT_MESSAGE
            ),
            "recordCount": result["recordCount"],
            "minimumRecords": 3,
            "hasGeneratedPlan": has_history,
            "generationMode": "on request; transparent rules and recorded data",
        },
    )


@adaptive_bp.route("/plan", methods=["GET"])
@token_required
def get_adaptive_plan():
    current = _current_plan(g.user_id)
    result, _ = _build_current_result(g.user_id, current)
    if result["status"] == "ready":
        # Persist updated live plan when new data/triggers change the recommendations
        if not current or plan_fingerprint(current) != plan_fingerprint(result):
            result["generatedAt"] = datetime.now(timezone.utc).isoformat()
            saved = user_store.create_adaptive_plan(g.user_id, result)
            return success_response(
                "Latest adaptive plan fetched successfully.",
                {"plan": _with_feedback(saved, g.user_id)},
            )
        return success_response(
            "Latest adaptive plan fetched successfully.",
            {"plan": _with_feedback(current, g.user_id)},
        )
    return success_response(
        "Adaptive plan preview fetched successfully.",
        {"plan": result},
    )


@adaptive_bp.route("/generate", methods=["POST"])
@token_required
def generate_adaptive_plan():
    previous = _current_plan(g.user_id)
    result, _ = _build_current_result(g.user_id, previous)
    if result["status"] == "insufficient":
        return success_response(
            INSUFFICIENT_MESSAGE,
            {"plan": result, "created": False},
        )

    if previous and plan_fingerprint(previous) == plan_fingerprint(result):
        return success_response(
            "No new changes in recorded data or feedback; the latest plan is unchanged.",
            {"plan": _with_feedback(previous, g.user_id), "created": False},
        )

    result["generatedAt"] = datetime.now(timezone.utc).isoformat()
    saved = user_store.create_adaptive_plan(g.user_id, result)
    return success_response(
        "Adaptive plan generated from your recorded data.",
        {"plan": _with_feedback(saved, g.user_id), "created": True},
        201,
    )


@adaptive_bp.route("/history", methods=["GET"])
@token_required
def get_adaptive_history():
    raw_limit = request.args.get("limit", "30")
    try:
        limit = int(raw_limit)
    except ValueError:
        return error_response("History limit must be a whole number from 1 to 100.", 400)
    if not 1 <= limit <= 100:
        return error_response("History limit must be a whole number from 1 to 100.", 400)
    plans = user_store.get_adaptive_plans_by_user_id(g.user_id, limit)
    feedback_items = user_store.get_recommendation_feedback_by_user_id(g.user_id)
    for plan in plans:
        plan["recommendations"] = [
            {
                **item,
                "feedback": next(
                    (feedback for feedback in feedback_items if feedback.get("recommendationId") == item.get("id")),
                    None,
                ),
            }
            for item in plan.get("recommendations", [])
        ]
    return success_response("Adaptive recommendation history fetched successfully.", {"history": plans})


@adaptive_bp.route("/feedback", methods=["POST"])
@token_required
def create_recommendation_feedback():
    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        return error_response("Request body must be a JSON object.", 400)
    recommendation_id = payload.get("recommendationId")
    rating = payload.get("rating")
    reason = payload.get("reason")
    reason_note = payload.get("reasonNote", "")
    if not isinstance(recommendation_id, str) or not recommendation_id.strip():
        return error_response("A recommendation ID is required.", 400)
    if not isinstance(rating, str) or rating not in FEEDBACK_RATINGS:
        return error_response("Choose Helpful, Neutral, or Not helpful.", 400)
    if reason is not None and (not isinstance(reason, str) or reason not in FEEDBACK_REASONS):
        return error_response("Choose a valid optional feedback reason.", 400)
    if not isinstance(reason_note, str) or len(reason_note) > 500:
        return error_response("Feedback note must be text no longer than 500 characters.", 400)
    if reason != "Other":
        reason_note = ""

    plans = user_store.get_adaptive_plans_by_user_id(g.user_id, 100)
    recommendation = next(
        (
            item
            for plan in plans
            for item in plan.get("recommendations", [])
            if item.get("id") == recommendation_id
        ),
        None,
    )
    if recommendation is None:
        return error_response("Recommendation not found.", 404)
    existing_feedback = user_store.get_recommendation_feedback_by_user_id(g.user_id)
    if any(item.get("recommendationId") == recommendation_id for item in existing_feedback):
        return error_response("Feedback has already been submitted for this recommendation.", 409)

    feedback = user_store.create_recommendation_feedback(
        g.user_id,
        {
            "recommendationId": recommendation_id,
            "category": recommendation.get("category"),
            "recommendationText": recommendation.get("recommendation"),
            "rating": rating.lower().replace(" ", "_"),
            "reason": reason,
            "reasonNote": reason_note.strip() or None,
        },
    )
    return success_response("Recommendation feedback saved successfully.", {"feedback": feedback}, 201)
