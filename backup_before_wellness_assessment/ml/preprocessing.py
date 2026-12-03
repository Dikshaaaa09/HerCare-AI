from ml.feature_config import FEATURES


def validate_profile(profile):
    if not isinstance(profile, dict):
        return False, "Profile data is missing."

    required_fields = ["age", "height", "weight", "activityLevel", "sleepHours", "stressLevel", "dietType", "cycleRegularity", "cycleLength", "symptomSeverity"]
    missing = [field for field in required_fields if profile.get(field) in (None, "")]
    if missing:
        return False, f"Profile is missing required fields: {', '.join(missing)}"

    return True, "OK"


def build_feature_vector(profile):
    if not profile:
        return None

    feature_map = {
        "age": profile.get("age"),
        "bmi": profile.get("bmi") or (profile.get("weight") / ((profile.get("height") / 100) ** 2) if profile.get("height") else None),
        "activityLevel": profile.get("activityLevel"),
        "sleepHours": profile.get("sleepHours"),
        "stressLevel": profile.get("stressLevel"),
        "dietType": profile.get("dietType"),
        "cycleRegularity": profile.get("cycleRegularity"),
        "cycleLength": profile.get("cycleLength"),
        "symptoms": ", ".join(profile.get("symptoms", [])),
        "exerciseTypes": ", ".join(profile.get("exerciseTypes", [])),
        "foodPreferences": ", ".join(profile.get("foodPreferences", [])),
        "allergies": ", ".join(profile.get("allergies", [])),
    }

    return {name: feature_map.get(name) for name in FEATURES}
