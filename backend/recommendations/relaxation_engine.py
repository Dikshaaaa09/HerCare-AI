def recommend_relaxation_activity(stress_level, sleep_summary=None, history=None):
    stress_key = str(stress_level or "Moderate").lower()
    sleep_summary = sleep_summary or {}
    history = history or []

    if stress_key in {"high", "very high"}:
        recommended = "5-minute breathing"
        reason = "A brief breathing exercise is a simple way to slow the pace of the day and reset attention."
    elif stress_key == "moderate":
        recommended = "5-minute meditation"
        reason = "A short meditation is one available way to pause and focus attention."
    else:
        recommended = "5-minute bedtime relaxation"
        reason = "A calming bedtime routine can support a calmer evening pattern and smoother wind-down."

    completed_history = [item for item in history if item.get("completed") is True]
    if completed_history:
        recent = max(
            completed_history,
            key=lambda item: str(item.get("completedAt") or item.get("createdAt") or item.get("date") or ""),
        )
        if recent.get("sessionType"):
            reason = f"Your most recently recorded completed session was {recent['sessionType']}; choose any available session that feels useful."

    return {
        "recommendedActivity": recommended,
        "reason": reason,
        "durationMinutes": 5,
    }
