from datetime import datetime, timezone


def _parse_sleep_bracket(raw_sleep):
    if raw_sleep is None or raw_sleep == "":
        return None, ""
    text = str(raw_sleep).strip()
    lower = text.lower()
    if "less than 5" in lower or "<5" in lower:
        return 4.5, text
    if "5–6" in lower or "5-6" in lower:
        return 5.5, text
    if "6–7" in lower or "6-7" in lower:
        return 6.5, text
    if "7–8" in lower or "7-8" in lower:
        return 7.5, text
    if "more than 8" in lower or ">8" in lower:
        return 8.5, text
    try:
        return float(text), f"{float(text):.1f} hours"
    except (TypeError, ValueError):
        return None, text


def build_structured_preventive_plan(profile):
    """Build the 5-pillar personalized PCOD Preventive Action Plan from real profile data."""
    profile = profile or {}

    # 1. Nutrition & Blood-Sugar Prevention Plan
    diet_type = str(profile.get("dietType") or "Balanced").strip()
    allergies = [
        str(a).strip()
        for a in (profile.get("allergies") or [])
        if str(a).strip() and str(a).strip().lower() != "none"
    ]
    eating_pattern = [
        str(e).strip()
        for e in (profile.get("eatingPattern") or [])
        if str(e).strip()
    ]
    allergy_lower = {a.lower() for a in allergies}
    dairy_free = any(k in a for a in allergy_lower for k in ("milk", "dairy"))
    gluten_free = any("gluten" in a for a in allergy_lower)
    nut_free = any("nut" in a for a in allergy_lower)
    allergy_clause = f"excluding {', '.join(allergies)}" if allergies else "no listed food allergies"

    bmi = profile.get("bmi")
    try:
        bmi_val = float(bmi) if bmi not in (None, "") else None
    except (TypeError, ValueError):
        bmi_val = None

    diet_lower = diet_type.lower()
    if "vegan" in diet_lower or dairy_free:
        protein_examples = (
            "sprouted moong chilla, roasted chana, chickpea-quinoa bowls, or tofu/lentil curries"
            if "vegetarian" in diet_lower or "vegan" in diet_lower
            else "grilled fish/eggs, lentil dal, chickpea salad, or tofu stir-fry"
        )
    elif "non-veg" in diet_lower:
        protein_examples = "boiled eggs, grilled chicken/fish with greens, moong dal, or Greek yogurt/paneer"
    else:
        protein_examples = "moong dal chilla, paneer/tofu bhurji, sprouts salad, or curd with chia seeds"

    if gluten_free:
        carb_swap = "Swap refined wheat/maida snacks for millets (ragi, jowar, bajra), quinoa, or brown rice."
    else:
        carb_swap = "Swap sugary drinks and refined flour snacks for whole-grain oats, millets, or roasted makhana."

    if bmi_val is not None and bmi_val < 18.5:
        bmi_focus = (
            f"At BMI {bmi_val:.1f}, focus on nourishing, adequate-calorie {diet_type} meals with steady protein "
            f"and healthy fats ({'avocado, olive oil, and seeds' if nut_free else 'soaked almonds, seeds, and olive oil'})—avoid restrictive dieting."
        )
    elif bmi_val is not None and bmi_val >= 25.0:
        bmi_focus = (
            f"At BMI {bmi_val:.1f}, build portion-balanced, high-fiber, low-GI {diet_type} plates "
            "(half non-starchy vegetables, quarter protein, quarter whole grains) to support insulin sensitivity."
        )
    else:
        bmi_text = f"BMI {bmi_val:.1f}" if bmi_val is not None else "your profile"
        bmi_focus = (
            f"For {bmi_text}, pair low-GI complex carbs with lean {diet_type} protein at every meal to keep blood sugar steady."
        )

    eating_note = (
        f" Since your eating pattern notes {', '.join(eating_pattern)}, aim for consistent 3–4 hour meal spacing."
        if eating_pattern
        else ""
    )

    nutrition_plan = {
        "title": "Nutrition & Blood-Sugar Prevention Plan",
        "context": f"{diet_type} · {allergy_clause}" + (f" · BMI {bmi_val:.1f}" if bmi_val is not None else ""),
        "actions": [
            f"{bmi_focus}{eating_note}",
            f"Meal ideas ({allergy_clause}): {protein_examples}.",
            f"Daily hydration & swap: Drink 8 glasses (2–2.5L) of water daily. {carb_swap}",
        ],
    }

    # 2. Daily Movement & Insulin-Sensitivity Routine
    activity_raw = str(profile.get("activityLevel") or "Moderately Active").strip()
    activity_lower = activity_raw.lower()
    exercise_prefs = [
        str(x).strip()
        for x in (profile.get("exerciseTypes") or [])
        if str(x).strip()
    ]
    pref_text = ", ".join(exercise_prefs[:3]) if exercise_prefs else "walking or yoga"

    if activity_lower in {"sedentary", "low", "not active", "inactive"}:
        movement_actions = [
            "Walk 15 minutes after lunch or dinner 5 days/week to help blunt post-meal blood-sugar spikes.",
            f"Add 10 minutes of gentle mobility or {pref_text} on 3 mornings/week to build consistency without fatigue.",
        ]
    elif "lightly" in activity_lower:
        movement_actions = [
            f"Build to 30 minutes of brisk {pref_text} 4 days/week to improve insulin sensitivity.",
            "Add 2 short 15-minute bodyweight strength sessions (squats, wall push-ups, glute bridges) weekly.",
        ]
    else:
        movement_actions = [
            f"Maintain 35–45 minutes of {pref_text} 4–5 days/week, pairing 2–3 strength sessions with active recovery.",
            "Include at least 1–2 restorative rest/stretching days weekly to avoid cortisol elevation from overtraining.",
        ]

    movement_routine = {
        "title": "Daily Movement & Insulin-Sensitivity Routine",
        "context": f"{activity_raw}" + (f" · Preferred: {pref_text}" if exercise_prefs else ""),
        "actions": movement_actions,
    }

    # 3. Sleep & Stress (Cortisol) Recovery Plan
    sleep_hours, sleep_label = _parse_sleep_bracket(profile.get("sleepHours"))
    stress_raw = str(profile.get("stressLevel") or "Moderate").strip()
    stress_lower = stress_raw.lower()
    needs_sleep_recovery = sleep_hours is not None and sleep_hours < 7
    needs_stress_recovery = stress_lower in {"high", "severe", "very high", "moderate", "medium"}

    sleep_stress_actions = []
    if needs_sleep_recovery:
        sleep_stress_actions.append(
            f"With {sleep_label} of sleep, start a screen-free wind-down 45 minutes before bed and move bedtime 20–30 minutes earlier toward a 7–8 hour window."
        )
    else:
        sleep_stress_actions.append(
            f"Protect your {sleep_label or '7–8 hour'} sleep window with a consistent lights-out and wake-up time, even on weekends."
        )

    if needs_stress_recovery:
        sleep_stress_actions.append(
            f"With {stress_raw} stress, complete a 5-minute Mindful Breathing session in Relaxation once daily (afternoon or pre-bed) to lower cortisol load."
        )
    else:
        sleep_stress_actions.append(
            f"Keep {stress_raw} stress steady with brief 5-minute mindfulness check-ins during busy weeks."
        )

    sleep_stress_plan = {
        "title": "Sleep & Stress (Cortisol) Recovery Plan",
        "context": f"{sleep_label or 'Sleep recorded'} · {stress_raw} stress",
        "actions": sleep_stress_actions,
    }

    # 4. Cycle & Symptom Prevention Watchlist
    cycle_reg = str(profile.get("cycleRegularity") or "").strip()
    cycle_len = profile.get("cycleLength")
    try:
        cycle_len_num = int(cycle_len) if cycle_len not in (None, "") else None
    except (TypeError, ValueError):
        cycle_len_num = None
    symptoms = [
        str(s).strip()
        for s in (profile.get("symptoms") or [])
        if str(s).strip() and str(s).strip().lower() != "none"
    ]
    is_irregular = any(w in cycle_reg.lower() for w in ("irregular", "sometimes", "frequently", "not sure")) or (
        cycle_len_num is not None and (cycle_len_num > 35 or cycle_len_num < 21)
    )
    cycle_ctx = " · ".join([p for p in [cycle_reg or None, f"{cycle_len_num} days" if cycle_len_num else None] if p])

    cycle_actions = []
    if is_irregular:
        cycle_actions.append(
            f"Log every period start/end date and flow level in Menstrual Tracking to monitor your {cycle_ctx or 'irregular cycle'}."
        )
    else:
        cycle_actions.append(
            f"Continue logging monthly period dates to confirm your {cycle_ctx or 'regular cycle'} stays within 21–35 days."
        )
    if symptoms:
        cycle_actions.append(
            f"Track severity (1–5) for {', '.join(symptoms[:4])} in Symptom Tracking alongside sleep and meals to spot triggers."
        )
    cycle_actions.append(
        "Clinical threshold: Share your exported HerCare AI Report with a gynecologist if cycles remain >35 days, <21 days, or symptoms worsen over 2–3 cycles."
    )

    cycle_watchlist = {
        "title": "Cycle & Symptom Prevention Watchlist",
        "context": (cycle_ctx or "Cycle recorded") + (f" · Symptoms: {', '.join(symptoms[:3])}" if symptoms else ""),
        "actions": cycle_actions,
    }

    # 5. Your 7-Day Starter Prevention Checklist
    checklist = []
    if activity_lower in {"sedentary", "low", "not active", "inactive"}:
        checklist.append("Complete 5 post-meal 15-minute walks this week in Lifestyle.")
    elif "lightly" in activity_lower:
        checklist.append("Log 4 sessions of 30-minute movement this week in Lifestyle.")
    else:
        checklist.append("Log 4 balanced movement/strength sessions + 1 recovery day this week.")

    if needs_sleep_recovery:
        checklist.append("Log sleep 7/7 nights in Sleep & Stress, aiming to move toward 7+ hours.")
    else:
        checklist.append("Log sleep at least 5/7 nights to maintain your 7–8 hour routine.")

    if needs_stress_recovery:
        checklist.append("Finish 3 Mindful Breathing or Relaxation sessions (5 min each) this week.")

    checklist.append(
        f"Log balanced {diet_type} meals ({allergy_clause}) and 8 glasses of water on 5+ days in Nutrition."
    )
    if is_irregular or symptoms:
        checklist.append("Record any cycle dates or symptom check-ins so your 7-day trend stays up to date.")

    starter_checklist = {
        "title": "Your 7-Day Starter Prevention Checklist",
        "items": checklist[:4],
    }

    return {
        "nutritionPlan": nutrition_plan,
        "movementRoutine": movement_routine,
        "sleepStressPlan": sleep_stress_plan,
        "cycleSymptomWatchlist": cycle_watchlist,
        "starterChecklist": starter_checklist,
    }


def create_preventive_assessment(profile):
    """
    Generate a personalized wellness summary from the user's real profile.

    This function does not diagnose PCOS or replace medical advice.
    """
    if not isinstance(profile, dict) or not profile:
        return {
            "available": False,
            "message": "Please complete your health profile first.",
        }

    structured = build_structured_preventive_plan(profile)
    insights = [
        {"category": "Nutrition", "observation": structured["nutritionPlan"]["context"], "priority": "Personalized"},
        {"category": "Movement", "observation": structured["movementRoutine"]["context"], "priority": "Personalized"},
        {"category": "Sleep & Stress", "observation": structured["sleepStressPlan"]["context"], "priority": "Personalized"},
        {"category": "Cycle & Symptoms", "observation": structured["cycleSymptomWatchlist"]["context"], "priority": "Monitor"},
    ]
    recommendations = [
        {
            "category": pillar["title"],
            "title": pillar["title"],
            "description": " ".join(pillar["actions"]),
        }
        for pillar in (
            structured["nutritionPlan"],
            structured["movementRoutine"],
            structured["sleepStressPlan"],
            structured["cycleSymptomWatchlist"],
        )
    ]

    return {
        "available": True,
        "assessmentType": "personalized_preventive_wellness",
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "title": "Your Preventive Health Summary",
        "message": (
            "This summary reflects the information recorded in your profile. "
            "It does not diagnose a medical condition."
        ),
        "insights": insights,
        "recommendations": recommendations,
        "preventivePlan": structured,
        "disclaimer": (
            "This educational wellness summary is not a medical diagnosis or a substitute for professional healthcare advice."
        ),
        "riskScore": 0.0,
        "riskLevel": "Low",
        "modelName": "Preventive Wellness Model",
    }
