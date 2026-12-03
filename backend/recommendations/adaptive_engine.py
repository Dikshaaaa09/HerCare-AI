from datetime import datetime, timedelta, timezone
from uuid import uuid4

from ..services.progress_service import (
    METRIC_TO_CATEGORY,
    goal_progress,
    records_in_period,
)

MINIMUM_RECORDS = 3
WINDOW_DAYS = 90
INSUFFICIENT_MESSAGE = "Insufficient data for adaptive recommendations."
RECOMMENDATION_COPY = {
    "sleep_logs": "Continue recording sleep when it fits your routine; the records are for reviewing your own pattern.",
    "stress_checkins": "Continue optional self-reported check-ins at a cadence that feels manageable to you.",
    "relaxation_sessions": "Keep the available short relaxation sessions as optional tools in your routine.",
    "period_records": "Continue recording period dates when applicable; the calendar uses saved dates only.",
    "symptom_logs": "Continue recording symptoms when you choose; frequency is descriptive and does not diagnose.",
    "meal_logs": "Continue logging balanced, low-GI meals and water intake to support steady daily energy.",
    "activity_logs": "Continue logging daily movement minutes to build a consistent preventive habit.",
}


def _most_recent_feedback(feedback, category):
    matching = [
        item for item in feedback
        if item.get("category") == category
    ]

    if not matching:
        return None

    return max(
        matching,
        key=lambda item: (
            item.get("createdAt") or item.get("updatedAt") or ""
        ),
    )


def _active_goal(goals, metric):
    matches = [
        goal for goal in goals
        if goal.get("status") == "active" and goal.get("metric") == metric
    ]
    return matches[0] if matches else None


def build_adaptive_plan(records, goals, feedback, previous_plan, preferences=None, now=None, risk_assessment=None):
    now = now or datetime.now(timezone.utc)
    today = now.date()
    window_start = today - timedelta(days=WINDOW_DAYS - 1)
    recent = {
        metric: records_in_period(items, metric, window_start, today)
        for metric, items in records.items()
    }
    counts = {metric: len(items) for metric, items in recent.items()}
    total_records = sum(counts.values())
    if total_records < MINIMUM_RECORDS and not risk_assessment:
        return {
            "status": "insufficient",
            "message": INSUFFICIENT_MESSAGE,
            "windowDays": WINDOW_DAYS,
            "recordCount": total_records,
            "recommendations": [],
        }

    previous_by_category = {
        item.get("category"): item
        for item in (previous_plan or {}).get("recommendations", [])
        if item.get("category")
    }
    generated_at = now.isoformat()
    recommendation_items = []
    available_metrics = [metric for metric, count in counts.items() if count > 0]
    latest_feedback = {
        category: _most_recent_feedback(feedback, category)
        for category in METRIC_TO_CATEGORY.values()
    }

    def priority(metric):
        category = METRIC_TO_CATEGORY[metric]
        feedback_item = latest_feedback.get(category)
        feedback_weight = {
            "helpful": 2,
            "neutral": 0,
            "not_helpful": -1,
        }.get((feedback_item or {}).get("rating"), 0)
        goal_weight = 3 if _active_goal(goals, metric) else 0
        return counts[metric] + feedback_weight + goal_weight

    exercise_preferences = (preferences or {}).get("exerciseTypes", [])
    has_preferences = isinstance(exercise_preferences, list) and any(
        isinstance(item, str) and item.strip() for item in exercise_preferences
    )
    metric_limit = 2 if has_preferences else 3
    for metric in sorted(available_metrics, key=lambda item: (-priority(item), item))[:metric_limit]:
        category = METRIC_TO_CATEGORY[metric]
        count = counts[metric]
        evidence = [{
            "label": f"{category} records in the last {WINDOW_DAYS} days",
            "value": count,
        }]
        goal = _active_goal(goals, metric)
        text = RECOMMENDATION_COPY[metric]
        reason = f"This suggestion is based on {count} {category.lower()} record(s) in the last {WINDOW_DAYS} days."
        if goal:
            progress = goal_progress(goal, records, today)
            evidence.append({
                "label": f"Active goal: {goal.get('title')}",
                "value": progress.get("message"),
            })
            reason = f"Your active goal and its recorded progress are included; no goal fields are changed automatically."

        feedback_item = latest_feedback.get(category)
        if feedback_item and feedback_item.get("rating") == "helpful":
            evidence.append({"label": "Latest recommendation feedback", "value": "Helpful"})
            reason = "You marked an earlier recommendation in this category helpful, so this area remains prioritized."
        elif feedback_item and feedback_item.get("rating") == "not_helpful":
            feedback_reason = feedback_item.get("reason")
            evidence.append({
                "label": "Latest recommendation feedback",
                "value": feedback_reason or "Not helpful",
            })
            if feedback_reason in {"Too difficult", "Too time-consuming"}:
                text = "Keep this as an optional small step: record only when it feels manageable."
            elif feedback_reason == "I prefer another option":
                text = "This tracking area remains available, but you can choose another wellness tool that better fits you."
            else:
                text = "Treat this as optional; use or skip this tracking tool based on what feels suitable for you."
            reason = (
                f"The wording was adjusted after you rated an earlier {category.lower()} recommendation "
                f"as not helpful{f' ({feedback_reason.lower()})' if feedback_reason else ''}. "
                "Your feedback does not change your stored records or goals."
            )

        previous = previous_by_category.get(category)
        action_map = {
            "sleep_logs": ("/sleep-stress", "Log Sleep & Wind-Down"),
            "stress_checkins": ("/relaxation/breathing", "Start Mindful Breathing"),
            "relaxation_sessions": ("/relaxation", "Open Relaxation"),
            "period_records": ("/menstrual-tracking", "Open Menstrual Tracker"),
            "symptom_logs": ("/symptom-tracking", "Open Symptom Log"),
            "meal_logs": ("/nutrition", "Open Nutrition"),
            "activity_logs": ("/lifestyle", "Log Daily Activity"),
        }
        action_route, action_label = action_map.get(metric, ("/dashboard", "Open Dashboard"))
        item = {
            "id": str(uuid4()),
            "category": category,
            "recommendation": text,
            "reason": reason,
            "evidence": evidence,
            "actionRoute": action_route,
            "actionLabel": action_label,
            "generatedAt": generated_at,
        }
        if previous and previous.get("recommendation") != text:
            item.update({
                "previousRecommendation": previous.get("recommendation"),
                "updatedRecommendation": text,
                "adaptationReason": reason,
                "adaptationDate": generated_at,
            })
        recommendation_items.append(item)

    if has_preferences:
        category = "Profile preferences"
        saved_preferences = [item.strip() for item in exercise_preferences if isinstance(item, str) and item.strip()]
        feedback_item = _most_recent_feedback(feedback, category)
        text = (
            "When planning movement, consider choosing from your saved activity preferences: "
            f"{', '.join(saved_preferences)}."
        )
        reason = "This suggestion uses activity preferences saved in your profile; no activity logs are available to verify completed activity."
        evidence = [{"label": "Saved activity preferences", "value": saved_preferences}]
        if feedback_item and feedback_item.get("rating") == "helpful":
            evidence.append({"label": "Latest recommendation feedback", "value": "Helpful"})
            reason = "You marked an earlier profile-preference recommendation helpful, so your saved choices remain visible."
        elif feedback_item and feedback_item.get("rating") == "not_helpful":
            feedback_reason = feedback_item.get("reason")
            evidence.append({
                "label": "Latest recommendation feedback",
                "value": feedback_reason or "Not helpful",
            })
            text = "Your saved activity preferences are available if useful; you can ignore this suggestion or choose a different option."
            reason = "This wording was adjusted based on your feedback; no activity or health outcome is inferred."
        previous = previous_by_category.get(category)
        item = {
            "id": str(uuid4()),
            "category": category,
            "recommendation": text,
            "reason": reason,
            "evidence": evidence,
            "actionRoute": "/lifestyle",
            "actionLabel": "Open Lifestyle",
            "generatedAt": generated_at,
        }
        if previous and previous.get("recommendation") != text:
            item.update({
                "previousRecommendation": previous.get("recommendation"),
                "updatedRecommendation": text,
                "adaptationReason": reason,
                "adaptationDate": generated_at,
            })
        recommendation_items.append(item)

    # Closed-loop real-data rules (Sleep/Stress, Symptoms, Risk/SHAP)
    week_start = today - timedelta(days=6)
    recent_sleep = records_in_period(records.get("sleep_logs", []), "sleep_logs", week_start, today)
    recent_stress = records_in_period(records.get("stress_checkins", []), "stress_checkins", week_start, today)
    low_sleep = [r for r in recent_sleep if isinstance(r.get("durationMinutes"), int) and r["durationMinutes"] < 420]
    high_stress = [r for r in recent_stress if isinstance(r.get("stressScore"), int) and r["stressScore"] >= 4]

    if low_sleep or high_stress:
        triggers = []
        if high_stress:
            triggers.append(f"{len(high_stress)} high-stress check-in(s) (4–5/5)")
        if low_sleep:
            triggers.append(f"{len(low_sleep)} night(s) under 7 hours of sleep")
        recommendation_items.insert(
            0,
            {
                "id": str(uuid4()),
                "category": "Stress & Sleep Recovery",
                "recommendation": "Try a 5-minute Mindful Breathing session and a consistent evening wind-down routine tonight.",
                "reason": f"Triggered by your recent 7-day logs: {' and '.join(triggers)}.",
                "evidence": [{"label": "Last 7 days", "value": ", ".join(triggers)}],
                "actionRoute": "/relaxation/breathing",
                "actionLabel": "Start Mindful Breathing",
                "generatedAt": generated_at,
            },
        )

    recent_symptoms = records_in_period(records.get("symptom_logs", []), "symptom_logs", week_start, today)
    symptom_names = {
        str(s).lower()
        for r in recent_symptoms
        for s in (r.get("symptoms") or [])
    }
    if any(k in symptom_names for k in ("cramps", "menstrual discomfort", "fatigue", "bloating", "acne")):
        recommendation_items.append(
            {
                "id": str(uuid4()),
                "category": "Symptom Relief",
                "recommendation": "Pair 15 minutes of gentle stretching with a low-GI, anti-inflammatory meal today.",
                "reason": "Triggered by your recent symptom logs to support comfort and steady energy.",
                "evidence": [{"label": "Recent symptoms", "value": sorted(symptom_names)}],
                "actionRoute": "/nutrition",
                "actionLabel": "View Anti-Inflammatory Meals",
                "generatedAt": generated_at,
            }
        )

    shap_factors = (risk_assessment or {}).get("shapFactors") or []
    if shap_factors:
        top_driver = shap_factors[0]
        feature_name = top_driver.get("feature") or "daily habits"
        recommendation_items.append(
            {
                "id": str(uuid4()),
                "category": f"Risk Focus: {feature_name}",
                "recommendation": f"Focus on gentle daily habits to support {feature_name}.",
                "reason": "Identified as a key focus area in your latest risk assessment—steady routines help support hormonal balance.",
                "evidence": [{"label": "Latest Risk Assessment", "value": f"{risk_assessment.get('riskLevel')} ({risk_assessment.get('riskScore')})"}],
                "actionRoute": "/lifestyle",
                "actionLabel": "Open Lifestyle Habits",
                "generatedAt": generated_at,
            }
        )

    return {
        "status": "ready",
        "message": "Recommendations are generated on request from recorded activity and feedback; this is a transparent rules-based process, not continuous learning.",
        "windowDays": WINDOW_DAYS,
        "recordCount": total_records,
        "recommendations": recommendation_items,
    }


def plan_fingerprint(plan):
    return tuple(
        (
            item.get("category"),
            item.get("recommendation"),
            tuple((entry.get("label"), str(entry.get("value"))) for entry in item.get("evidence", [])),
        )
        for item in plan.get("recommendations", [])
    )
