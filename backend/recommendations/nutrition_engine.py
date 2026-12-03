from .rules import (
    matched_food_preferences,
    normalize_list,
    select_meal_candidates,
)


def _build_reason(food, profile):
    diet_type = str(profile.get("dietType") or "Balanced").strip()
    allergies = [
        a for a in normalize_list(profile.get("allergies"))
        if a.lower() != "none"
    ]
    matches = matched_food_preferences(food, profile)
    allergy_note = f" and avoids {', '.join(allergies)}" if allergies else ""
    if matches:
        return (
            f"Tailored to your {diet_type} diet and {', '.join(matches)} preference{allergy_note}."
        )
    return (
        f"Selected for your {diet_type} profile{allergy_note} to support steady energy."
    )


def _why_this_helps(food, risk_data=None):
    fiber = food.get("fiber") or 0
    protein = food.get("protein") or 0
    tags = [str(t).lower() for t in (food.get("tags") or [])]
    parts = []
    if fiber >= 5 or "fiber-rich" in tags or "whole grains" in tags:
        parts.append("high-fiber and low-GI friendly to support steadier blood sugar")
    if protein >= 10 or "protein-rich" in tags or "legume" in tags:
        parts.append("balanced protein to help sustain energy and satiety")
    if any(k in tags for k in ("vegetable", "vegetables", "anti-inflammatory", "nuts", "seeds")):
        parts.append("nutrient-dense whole ingredients for anti-inflammatory wellness")
    if not parts:
        parts.append("balanced everyday nutrients aligned with your preventive wellness profile")
    risk_level = (risk_data or {}).get("riskLevel")
    suffix = " (prioritized for your current risk pattern)" if risk_level in ("Moderate", "Higher") else ""
    return "Why this helps: " + "; ".join(parts) + suffix + "."


def generate_nutrition_recommendations(profile, risk_data=None):
    if not profile:
        return {
            "preferences": {"dietType": "Vegetarian", "allergies": []},
            "meals": {"breakfast": [], "snack": [], "lunch": [], "eveningSnack": [], "dinner": []},
            "healthyEatingPrinciples": [],
            "whyTheseRecommendations": "Your recommendations are personalized using the information in your profile and your current assessment. They are intended to support healthy habits and are not medical treatment.",
        }

    diet_type = str(profile.get("dietType") or "Vegetarian")
    allergies = normalize_list(profile.get("allergies"))

    meals = {
        "breakfast": [],
        "snack": [],
        "lunch": [],
        "eveningSnack": [],
        "dinner": [],
    }

    meal_map = {
        "Breakfast": "breakfast",
        "Snack": "snack",
        "Lunch": "lunch",
        "Dinner": "dinner",
    }

    for meal_type, meal_key in meal_map.items():
        for food in select_meal_candidates(meal_type, profile, limit=4):
            meals[meal_key].append(
                {
                    "foodId": food.get("foodId"),
                    "name": food.get("name"),
                    "category": food.get("category"),
                    "mealType": food.get("mealType"),
                    "dietCompatibility": diet_type,
                    "whySuggested": _build_reason(food, profile),
                    "whyThisHelps": _why_this_helps(food, risk_data),
                    "calories": food.get("calories"),
                    "protein": food.get("protein"),
                    "fiber": food.get("fiber"),
                    "carbohydrates": food.get("carbohydrates"),
                    "fat": food.get("fat"),
                    "allergens": food.get("allergens", []),
                }
            )

    if not meals["snack"]:
        meals["snack"] = meals["breakfast"][:2]
    if not meals["eveningSnack"]:
        meals["eveningSnack"] = list(reversed(meals["snack"]))[:3] if len(meals["snack"]) > 1 else meals["snack"][:2]

    healthy_principles = [
        "Balanced meals built around fiber-rich vegetables, whole grains, and a source of protein.",
        "Varied food choices can help sustain energy and support consistent eating habits.",
        "A regular meal pattern can help maintain steadier energy throughout the day.",
        "Hydration and fruit intake can support general wellness routines.",
    ]

    return {
        "preferences": {
            "dietType": diet_type,
            "allergies": allergies,
            "foodPreferences": normalize_list(profile.get("foodPreferences")),
        },
        "meals": meals,
        "healthyEatingPrinciples": healthy_principles,
        "whyTheseRecommendations": "Your recommendations are personalized using the information in your profile and your current assessment. They are intended to support healthy habits and are not medical treatment.",
    }
