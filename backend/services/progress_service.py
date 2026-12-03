from collections import Counter, defaultdict
from datetime import date, datetime, timedelta

from ..models.user import user_store


METRIC_TO_CATEGORY = {
    "sleep_logs": "Sleep",
    "stress_checkins": "Stress Management",
    "relaxation_sessions": "Relaxation",
    "period_records": "Menstrual Tracking",
    "symptom_logs": "Symptom Tracking",
    "meal_logs": "Nutrition",
    "activity_logs": "Activity",
}
CATEGORY_TO_METRIC = {value: key for key, value in METRIC_TO_CATEGORY.items()}
UNSUPPORTED_CATEGORIES = set()
GOAL_CATEGORIES = set(METRIC_TO_CATEGORY.values()) | {"General Wellness"}


def tracking_records(user_id):
    return {
        "sleep_logs": user_store.get_sleep_logs_by_user_id(user_id),
        "stress_checkins": user_store.get_stress_logs_by_user_id(user_id),
        "relaxation_sessions": user_store.get_relaxation_sessions_by_user_id(user_id),
        "period_records": user_store.get_menstrual_records_by_user_id(user_id),
        "symptom_logs": user_store.get_symptom_logs_by_user_id(user_id),
        "meal_logs": user_store.get_meal_logs_by_user_id(user_id),
        "activity_logs": user_store.get_activity_logs_by_user_id(user_id),
    }


def record_date(record, metric):
    if metric == "period_records":
        value = record.get("startDate")
    else:
        value = record.get("completedAt") or record.get("date") or ""
    return value[:10] if isinstance(value, str) else ""


def records_in_period(records, metric, start_date, end_date):
    filtered_records = []

    for record in records:
        if not isinstance(record, dict):
            continue

        raw_date = record_date(record, metric)

        if not raw_date:
            continue

        try:
            record_day = datetime.strptime(raw_date[:10], "%Y-%m-%d").date()
        except (ValueError, TypeError):
            continue

        if start_date <= record_day <= end_date:
            filtered_records.append(record)

    return filtered_records


def goal_progress(goal, records, today=None):
    today = today or date.today()
    metric = goal.get("metric")
    if metric == "unsupported":
        return {
            "available": False,
            "completedCount": None,
            "targetCount": goal.get("targetCount"),
            "progressPercent": None,
            "message": "Progress cannot be calculated because this app has no activity or nutrition logging records.",
        }

    days = goal.get("targetWindowDays")
    if metric == "all_tracking":
        metrics = tuple(METRIC_TO_CATEGORY)
    else:
        metrics = (metric,)
    start_date = today - timedelta(days=days - 1)
    selected = [
        item
        for current_metric in metrics
        for item in records_in_period(records[current_metric], current_metric, start_date, today)
    ]
    completed_count = len(selected)
    target_count = goal.get("targetCount", 1)
    return {
        "available": True,
        "completedCount": completed_count,
        "targetCount": target_count,
        "progressPercent": min(100, round(completed_count / target_count * 100)),
        "windowDays": days,
        "message": f"{completed_count} of {target_count} recorded item(s) in the last {days} days.",
    }


def build_progress_summary(user_id, days):
    today = date.today()
    start_date = today - timedelta(days=days - 1)
    records = tracking_records(user_id)
    filtered = {
        metric: records_in_period(items, metric, start_date, today)
        for metric, items in records.items()
    }

    sleep_logs = [
        record for record in filtered["sleep_logs"]
        if isinstance(record.get("durationMinutes"), int)
        and not isinstance(record.get("durationMinutes"), bool)
        and 0 < record["durationMinutes"] < 24 * 60
    ]
    stress_logs = [
        record for record in filtered["stress_checkins"]
        if isinstance(record.get("stressScore"), int)
        and not isinstance(record.get("stressScore"), bool)
        and 1 <= record["stressScore"] <= 5
    ]
    relaxation_sessions = [
        record for record in filtered["relaxation_sessions"]
        if record.get("completed") is True
        and isinstance(record.get("durationMinutes"), int)
        and not isinstance(record.get("durationMinutes"), bool)
        and record["durationMinutes"] > 0
    ]

    goals = user_store.get_goals_by_user_id(user_id)
    active_goals = [goal for goal in goals if goal.get("status") == "active"]
    completed_goals = [goal for goal in goals if goal.get("status") == "completed"]

    # Weekly Wellness Score (0-100) strictly from real logged habits in the last 7 days
    week_start = today - timedelta(days=6)
    sleep_7d = records_in_period(records["sleep_logs"], "sleep_logs", week_start, today)
    relax_7d = [
        r for r in records_in_period(records["relaxation_sessions"], "relaxation_sessions", week_start, today)
        if r.get("completed") is True
    ]
    meals_7d = records_in_period(records["meal_logs"], "meal_logs", week_start, today)
    activity_7d = records_in_period(records["activity_logs"], "activity_logs", week_start, today)

    weekly_wellness_score = min(
        100,
        min(20, len(sleep_7d) * 4)
        + min(20, len(activity_7d) * 5)
        + min(20, len(meals_7d) * 3)
        + min(20, len(relax_7d) * 5)
        + min(20, len(completed_goals) * 10 + len(active_goals) * 5),
    )

    activity_minutes = sum(
        item.get("minutes", 0)
        for item in filtered["activity_logs"]
        if isinstance(item.get("minutes"), int) and not isinstance(item.get("minutes"), bool)
    )
    symptoms = Counter(
        symptom
        for record in filtered["symptom_logs"]
        for symptom in (
            record.get("symptoms")
            if isinstance(record.get("symptoms"), list)
            else []
        )
        if isinstance(symptom, str)
    )

    return {
        "periodDays": days,
        "from": start_date.isoformat(),
        "to": today.isoformat(),
        "sleep": {
            "logs": len(filtered["sleep_logs"]),
            "averageDurationHours": (
                round(sum(item["durationMinutes"] for item in sleep_logs) / len(sleep_logs) / 60, 1)
                if sleep_logs else None
            ),
            "loggedNights": len(sleep_logs),
        },
        "stress": {
            "checkIns": len(filtered["stress_checkins"]),
            "ratings": [
                {"date": item.get("date"), "rating": item["stressScore"]}
                for item in stress_logs
            ],
        },
        "relaxation": {
            "completedSessions": len(relaxation_sessions),
            "recordedMinutes": sum(item["durationMinutes"] for item in relaxation_sessions),
        },
        "menstrual": {"recordedPeriods": len(filtered["period_records"])},
        "symptoms": {
            "logs": len(filtered["symptom_logs"]),
            "frequency": dict(symptoms),
        },
        "goals": {
            "active": len(active_goals),
            "completed": len(completed_goals),
            "total": len(goals),
        },
        "activity": {
            "logs": len(filtered["activity_logs"]),
            "totalMinutes": activity_minutes,
        },
        "nutrition": {
            "mealLogs": len(filtered["meal_logs"]),
        },
        "weeklyWellnessScore": {
            "score": weekly_wellness_score,
            "label": "Habit & Prevention Score (0–100)",
            "disclaimer": "Calculated strictly from your last 7 days of logged habits (sleep, activity, nutrition, relaxation, goals) — not a medical diagnosis score.",
        },
        "message": "Metrics summarize records saved by you in this date range; no unrecorded activity is estimated.",
    }


def build_progress_trends(user_id, days):
    today = date.today()
    start_date = today - timedelta(days=days - 1)
    records = tracking_records(user_id)
    trends = defaultdict(lambda: {"sleepDurationMinutes": None, "stressRatings": [], "activityMinutes": 0, "relaxationMinutes": 0})
    for record in records["sleep_logs"]:
        day = record_date(record, "sleep_logs")
        duration = record.get("durationMinutes")
        if (
            start_date.isoformat() <= day <= today.isoformat()
            and isinstance(duration, int)
            and not isinstance(duration, bool)
            and 0 < duration < 24 * 60
        ):
            trends[day]["sleepDurationMinutes"] = duration
    for record in records["stress_checkins"]:
        day = record_date(record, "stress_checkins")
        rating = record.get("stressScore")
        if (
            start_date.isoformat() <= day <= today.isoformat()
            and isinstance(rating, int)
            and not isinstance(rating, bool)
            and 1 <= rating <= 5
        ):
            trends[day]["stressRatings"].append(rating)
    for record in records["activity_logs"]:
        day = record_date(record, "activity_logs")
        mins = record.get("minutes")
        if start_date.isoformat() <= day <= today.isoformat() and isinstance(mins, int) and not isinstance(mins, bool):
            trends[day]["activityMinutes"] += mins
    for record in records["relaxation_sessions"]:
        day = record_date(record, "relaxation_sessions")
        mins = record.get("durationMinutes")
        if record.get("completed") is True and start_date.isoformat() <= day <= today.isoformat() and isinstance(mins, int) and not isinstance(mins, bool):
            trends[day]["relaxationMinutes"] += mins
    return {
        "periodDays": days,
        "days": [
            {"date": day, **values}
            for day, values in sorted(trends.items())
        ],
        "message": "Only dates with recorded sleep or stress data are included.",
    }
