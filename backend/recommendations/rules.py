import json
import os

ROOT = os.path.dirname(__file__)
FOOD_DB_PATH = os.path.join(ROOT, "food_database.json")

with open(FOOD_DB_PATH, "r", encoding="utf-8") as handle:
    FOOD_DATABASE = json.load(handle)

ALLERGEN_MAP = {
    "milk": "Milk/Dairy",
    "dairy": "Milk/Dairy",
    "gluten": "Gluten",
    "nuts": "Nuts",
    "peanut": "Nuts",
    "peanuts": "Nuts",
}


def normalize_list(value):
    if value is None:
        return []
    if isinstance(value, list):
        return [str(item).strip() for item in value if str(item).strip()]
    if isinstance(value, str):
        return [part.strip() for part in value.split(",") if part.strip()]
    return [str(value).strip()]


def get_allergies(profile):
    return normalize_list((profile or {}).get("allergies"))


def get_diet_type(profile):
    diet_type = (profile or {}).get("dietType") or "Vegetarian"
    return str(diet_type).strip() or "Vegetarian"


def food_has_allergen(food, allergy_name):
    normalized = allergy_name.lower()
    if normalized in {"milk", "dairy", "milk/dairy"}:
        return "dairy" in (food.get("allergens") or []) or "milk" in (food.get("allergens") or [])
    if normalized in {"nuts", "nut"}:
        return "nuts" in (food.get("allergens") or []) or "peanuts" in (food.get("allergens") or [])
    if normalized in {"gluten", "gluten intolerance"}:
        return "gluten" in (food.get("allergens") or [])
    return False


def is_food_compatible(food, profile):
    diet_type = get_diet_type(profile)
    allergies = get_allergies(profile)

    food_tags = [str(item).lower() for item in (food.get("tags") or [])]
    supported_diets = [item.lower() for item in normalize_list(food.get("dietType"))]

    for allergy in allergies:
        if allergy.lower() == "none":
            continue
        if food_has_allergen(food, allergy):
            return False

    if supported_diets and diet_type.lower() in {"vegetarian", "non-vegetarian", "vegan"}:
        if diet_type.lower() not in supported_diets:
            return False
    elif diet_type.lower() == "eggetarian":
        if any(item in ["meat", "fish", "chicken"] for item in food_tags):
            return False
    elif diet_type.lower() == "vegetarian":
        if any(item in ["meat", "fish", "chicken", "egg"] for item in food_tags):
            return False
    elif diet_type.lower() == "vegan":
        if any(item in ["milk", "dairy", "egg", "meat", "fish", "chicken", "paneer", "yogurt", "curd"] for item in food_tags):
            return False
        if "animal" in food_tags or "egg" in food_tags:
            return False

    return True


def matched_food_preferences(food, profile):
    searchable = " ".join(
        [
            str(food.get("name", "")),
            str(food.get("category", "")),
            *normalize_list(food.get("tags")),
        ]
    ).casefold()
    return [
        preference
        for preference in normalize_list((profile or {}).get("foodPreferences"))
        if preference.casefold() in searchable
    ]


def select_meal_candidates(meal_type, profile, limit=3):
    meals = []
    for food in FOOD_DATABASE:
        if str(food.get("mealType", "")).lower() != meal_type.lower():
            continue
        if is_food_compatible(food, profile):
            meals.append(food)
    meals.sort(key=lambda food: -len(matched_food_preferences(food, profile)))
    return meals[:limit]
