from datetime import datetime


def _parse_time_to_datetime(value, reference_date):
    if value is None:
        return None

    raw = str(value).strip()
    if not raw:
        return None

    time_formats = ["%I:%M %p", "%H:%M", "%I:%M%p"]
    for fmt in time_formats:
        try:
            parsed = datetime.strptime(raw, fmt)
            return datetime.combine(reference_date.date(), parsed.time())
        except ValueError:
            continue

    return None


def calculate_sleep_duration_minutes(bedtime, wake_time):
    if not bedtime or not wake_time:
        return 0

    reference = datetime.utcnow()
    bedtime_dt = _parse_time_to_datetime(bedtime, reference)
    wake_dt = _parse_time_to_datetime(wake_time, reference)

    if bedtime_dt is None or wake_dt is None:
        return 0

    if wake_dt <= bedtime_dt:
        wake_dt = wake_dt.replace(day=bedtime_dt.day + 1)

    duration_minutes = int((wake_dt - bedtime_dt).total_seconds() // 60)
    return max(duration_minutes, 0)


def _average(values):
    if not values:
        return 0
    return sum(values) / len(values)


def build_sleep_summary(logs):
    records = sorted(logs, key=lambda item: str(item.get("date") or ""))
    valid_records = [
        entry for entry in records
        if isinstance(entry.get("durationMinutes"), int)
        and not isinstance(entry.get("durationMinutes"), bool)
        and 0 < entry["durationMinutes"] < 24 * 60
    ]
    durations = [entry["durationMinutes"] / 60 for entry in valid_records]
    average_hours = round(_average(durations), 1) if durations else None
    consistency = "Not enough recorded nights to compare."
    if len(durations) >= 4:
        midpoint = len(durations) // 2
        earlier = durations[:midpoint]
        recent_durations = durations[midpoint:]
        difference = _average(recent_durations) - _average(earlier)
        consistency = (
            "Average recorded duration was similar across both periods."
            if abs(difference) < 0.25
            else "Average recorded duration was higher in the more recent period."
            if difference > 0
            else "Average recorded duration was lower in the more recent period."
        )

    recent = []
    for entry in valid_records[-5:]:
        recent.append({
            "date": entry.get("date"),
            "durationHours": round(entry["durationMinutes"] / 60, 1),
            "sleepQuality": entry.get("sleepQuality"),
        })

    return {
        "averageSleepHours": average_hours,
        "sleepConsistency": consistency,
        "loggedDays": len(records),
        "recentSleepRecords": recent,
        "message": "Historical sleep records only; this summary does not assess sleep quality or whether a duration meets individual needs.",
        "guidance": [
            "Keep a consistent bedtime and wake time whenever possible.",
            "Develop a calm bedtime routine and reduce screen exposure before sleep.",
            "Create a comfortable sleep environment and avoid heavy late-night caffeine.",
        ],
    }


def generate_sleep_guidance(profile, sleep_summary):
    if not sleep_summary or sleep_summary.get("loggedDays", 0) == 0:
        return [
            "Start logging your sleep regularly to see patterns in your routine.",
            "Keep a steady bedtime and wake time when possible.",
            "Create a simple calming wind-down routine before bed.",
        ]

    avg_hours = sleep_summary.get("averageSleepHours")
    if isinstance(avg_hours, (int, float)):
        guidance = [
            f"Across your recorded nights, the average sleep duration was {avg_hours} hours. This does not determine whether that amount meets your individual needs."
        ]
    else:
        guidance = ["There are no usable sleep durations in your recorded history yet."]
    guidance.extend([
        "A regular bedtime and wake-up routine may help make sleep habits easier to maintain.",
        "Reduce screen exposure before bed, keep your room comfortable, and avoid heavy caffeine late in the day.",
        "This platform provides educational and preventive wellness guidance and does not replace professional medical advice.",
    ])
    return guidance
