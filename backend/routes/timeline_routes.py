from flask import Blueprint, g, request

from ..middleware.auth import token_required
from ..models.user import user_store
from ..utils.response import error_response, success_response

timeline_bp = Blueprint("timeline_bp", __name__)
TIMELINE_CATEGORIES = {
    "risk",
    "sleep",
    "stress",
    "relaxation",
    "menstrual",
    "symptom",
    "meal",
    "activity",
    "goal",
    "cycle_symptoms",
    "habits_relaxation",
}


@timeline_bp.route("", methods=["GET"], strict_slashes=False)
@token_required
def get_health_timeline():
    category = request.args.get("category")
    if category and category not in TIMELINE_CATEGORIES:
        return error_response("Choose a valid timeline category.", 400)

    events = []

    for record in user_store.get_risk_assessments_by_user_id(g.user_id):
        events.append(
            {
                "id": f"risk:{record.get('id')}",
                "category": "risk",
                "eventType": "Risk Assessment",
                "eventDate": record.get("assessmentDate") or record.get("createdAt"),
                "description": f"{record.get('riskLevel') or 'Assessed'} (score {record.get('riskScore')}) · {record.get('modelName') or 'ML Model'}",
                "recordId": record.get("id"),
                "route": "/risk-assessment",
            }
        )

    for record in user_store.get_sleep_logs_by_user_id(g.user_id):
        duration = record.get("durationMinutes")
        duration_text = "duration not recorded"
        if isinstance(duration, int) and not isinstance(duration, bool) and duration >= 0:
            duration_text = f"{duration // 60}h {duration % 60}m"
        events.append(
            {
                "id": f"sleep:{record.get('id')}",
                "category": "sleep",
                "eventType": "Sleep",
                "eventDate": record.get("date"),
                "description": f"Sleep recorded: {duration_text}",
                "recordId": record.get("id"),
                "route": "/sleep-stress",
            }
        )

    for record in user_store.get_stress_logs_by_user_id(g.user_id):
        events.append(
            {
                "id": f"stress:{record.get('id')}",
                "category": "stress",
                "eventType": "Self-reported stress",
                "eventDate": f"{record.get('date', '')}T{record.get('time') or '12:00'}",
                "description": f"Rating: {record.get('stressLevel') or 'Not recorded'}",
                "recordId": record.get("id"),
                "route": "/sleep-stress",
            }
        )

    for record in user_store.get_relaxation_sessions_by_user_id(g.user_id):
        if record.get("completed") is True:
            events.append(
                {
                    "id": f"relaxation:{record.get('id')}",
                    "category": "relaxation",
                    "eventType": "Completed relaxation",
                    "eventDate": record.get("completedAt") or record.get("date"),
                    "description": f"{record.get('sessionType')}: {record.get('durationMinutes')} minutes",
                    "recordId": record.get("id"),
                    "route": "/relaxation",
                }
            )

    for record in user_store.get_menstrual_records_by_user_id(g.user_id):
        events.append(
            {
                "id": f"menstrual:{record.get('id')}",
                "category": "menstrual",
                "eventType": "Recorded period",
                "eventDate": record.get("startDate"),
                "description": (
                    f"Recorded period: {record.get('startDate')}"
                    + (f" to {record.get('endDate')}" if record.get("endDate") else " (end date not recorded)")
                    + (f" · Flow: {record.get('flow')}" if record.get("flow") else "")
                ),
                "recordId": record.get("id"),
                "route": "/menstrual-tracking",
            }
        )

    for record in user_store.get_symptom_logs_by_user_id(g.user_id):
        events.append(
            {
                "id": f"symptom:{record.get('id')}",
                "category": "symptom",
                "eventType": "Symptom log",
                "eventDate": record.get("date"),
                "description": ", ".join(record.get("symptoms", [])),
                "recordId": record.get("id"),
                "route": "/symptom-tracking",
            }
        )

    for record in user_store.get_meal_logs_by_user_id(g.user_id):
        events.append(
            {
                "id": f"meal:{record.get('id')}",
                "category": "meal",
                "eventType": "Logged meal",
                "eventDate": record.get("date"),
                "description": f"{record.get('mealType', 'Meal')}: {record.get('name')}",
                "recordId": record.get("id"),
                "route": "/nutrition",
            }
        )

    for record in user_store.get_activity_logs_by_user_id(g.user_id):
        events.append(
            {
                "id": f"activity:{record.get('id')}",
                "category": "activity",
                "eventType": "Daily activity",
                "eventDate": record.get("date"),
                "description": f"{record.get('activityType')}: {record.get('minutes')} minutes",
                "recordId": record.get("id"),
                "route": "/lifestyle",
            }
        )

    for record in user_store.get_goals_by_user_id(g.user_id):
        if record.get("status") == "completed":
            events.append(
                {
                    "id": f"goal:{record.get('id')}",
                    "category": "goal",
                    "eventType": "Completed goal",
                    "eventDate": record.get("updatedAt") or record.get("createdAt"),
                    "description": record.get("title"),
                    "recordId": record.get("id"),
                    "route": "/goals",
                }
            )

    if category == "cycle_symptoms":
        events = [event for event in events if event["category"] in {"menstrual", "symptom"}]
    elif category == "habits_relaxation":
        events = [event for event in events if event["category"] in {"sleep", "stress", "relaxation", "meal", "activity", "goal"}]
    elif category:
        events = [event for event in events if event["category"] == category]

    events.sort(key=lambda event: event.get("eventDate") or "", reverse=True)
    return success_response("Health timeline fetched successfully.", {"events": events}, 200)
