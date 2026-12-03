from collections import Counter
from datetime import date, datetime, timezone

from flask import Blueprint, g

from ..middleware.auth import token_required
from ..models.user import user_store
from ..services.preventive_assessment import create_preventive_assessment
from ..services.progress_service import build_progress_summary, goal_progress, tracking_records
from ..utils.response import success_response

report_bp = Blueprint("report_bp", __name__)


@report_bp.route("", methods=["GET"], strict_slashes=False)
@token_required
def get_wellness_report():
    user = user_store.find_user_by_id(g.user_id) or {}
    profile = user_store.get_profile_by_user_id(g.user_id) or {}
    assessments = user_store.get_risk_assessments_by_user_id(g.user_id)
    latest_risk = assessments[0] if assessments else None

    menstrual_records = user_store.get_menstrual_records_by_user_id(g.user_id)
    ordered_periods = sorted(menstrual_records, key=lambda item: item.get("startDate", ""))
    last_period = ordered_periods[-1] if ordered_periods else None
    valid_cycles = []
    for previous, current in zip(ordered_periods, ordered_periods[1:]):
        prev_start = previous.get("startDate", "")
        curr_start = current.get("startDate", "")
        prev_end = previous.get("endDate") or prev_start
        if prev_start and curr_start and prev_end < curr_start:
            try:
                days = (date.fromisoformat(curr_start[:10]) - date.fromisoformat(prev_start[:10])).days
                if 0 < days <= 180:
                    valid_cycles.append(days)
            except ValueError:
                pass
    average_cycle_length = round(sum(valid_cycles) / len(valid_cycles), 1) if valid_cycles else None

    symptom_logs = user_store.get_symptom_logs_by_user_id(g.user_id)
    symptom_counts = Counter(
        symptom
        for log in symptom_logs
        for symptom in (log.get("symptoms") or [])
    )
    top_symptoms = [
        {"symptom": k, "count": v}
        for k, v in symptom_counts.most_common(5)
    ]

    seven_day_habits = build_progress_summary(g.user_id, 7)

    records = tracking_records(g.user_id)
    goals = user_store.get_goals_by_user_id(g.user_id)
    active_goals = [
        {**goal, "progress": goal_progress(goal, records)}
        for goal in goals
        if goal.get("status") == "active"
    ]

    preventive_recommendations = []
    if latest_risk and latest_risk.get("recommendations"):
        preventive_recommendations = latest_risk["recommendations"]
    elif profile:
        preventive_recommendations = create_preventive_assessment(profile).get("recommendations", [])

    report = {
        "userName": user.get("name") or user.get("fullName") or profile.get("name") or "You",
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "profile": {
            "age": profile.get("age"),
            "bmi": profile.get("bmi"),
            "dietType": profile.get("dietType"),
            "allergies": profile.get("allergies", []),
            "activityLevel": profile.get("activityLevel"),
            "cycleRegularity": profile.get("cycleRegularity"),
            "cycleLength": profile.get("cycleLength"),
            "profileCompleted": bool(profile.get("profileCompleted")),
        },
        "latestRiskAssessment": latest_risk,
        "menstrualAndSymptoms": {
            "recordedPeriods": len(ordered_periods),
            "lastPeriodStart": last_period.get("startDate") if last_period else None,
            "averageCycleLengthDays": average_cycle_length,
            "symptomLogCount": len(symptom_logs),
            "topSymptoms": top_symptoms,
        },
        "sevenDayHabits": seven_day_habits,
        "activeGoals": active_goals,
        "preventiveRecommendations": preventive_recommendations,
        "disclaimer": (
            "Educational & Preventive Wellness Report only. This summary is generated from your "
            "self-reported tracking records and wellness profile. It is not a medical diagnosis "
            "and does not replace professional clinical evaluation."
        ),
    }

    return success_response("Preventive wellness report generated successfully.", {"report": report}, 200)
