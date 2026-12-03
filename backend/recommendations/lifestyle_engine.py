def _normalize(value, default):
    if value is None or value == "":
        return default
    return value


def _activity_message(activity_level):
    level = str(activity_level or "Moderately Active").lower()
    if "low" in level:
        return "Consider gradually increasing regular physical activity according to your ability and daily routine."
    if "moderate" in level:
        return "Maintain consistent activity and consider including a variety of movement types for sustainable habits."
    return "Continue maintaining a balanced activity routine and allow appropriate recovery between sessions."


def _get_goal(profile):
    goal_minutes = profile.get("weeklyGoalMinutes") if profile else None
    if goal_minutes is None:
        goal_minutes = 150
    return {
        "target": "Example/general activity goal",
        "value": int(goal_minutes),
        "unit": "minutes/week",
    }


def generate_lifestyle_recommendations(profile, risk_data=None):
    profile = profile or {}
    activity_level = _normalize(profile.get("activityLevel"), "Moderately Active")
    exercise_types = profile.get("exerciseTypes") or ["Walking", "Yoga"]
    snapshot = {
        "activityLevel": activity_level,
        "exercisePreference": exercise_types,
        "activeDays": profile.get("activeDays") or "Not recorded yet",
        "exerciseMinutes": profile.get("exerciseMinutes") or "Not recorded yet",
    }

    guidance = [
        _activity_message(activity_level),
        "Build a routine that fits your current energy level, preferred movement types, and time availability.",
        "Try to keep activity consistent with your everyday routine while allowing recovery and flexibility.",
    ]

    return {
        "activityLevel": activity_level,
        "exercisePreference": exercise_types,
        "snapshot": snapshot,
        "goal": _get_goal(profile),
        "guidance": guidance,
        "whyTheseRecommendations": "Your recommendations are personalized using your activity profile, exercise preferences, and the current assessment context. They are intended to support healthy habits and are not medical treatment.",
    }
