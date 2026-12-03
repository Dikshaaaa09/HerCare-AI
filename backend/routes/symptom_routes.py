from datetime import date

from flask import Blueprint, g, request

from ..middleware.auth import token_required
from ..models.user import user_store
from ..utils.response import error_response, success_response

symptom_bp = Blueprint("symptom_bp", __name__)
SYMPTOM_CATEGORIES = {
    "Acne",
    "Fatigue",
    "Cramps",
    "Mood swings",
    "Hair fall",
    "Cravings",
    "Bloating",
    "Hair changes",
    "Mood changes",
    "Menstrual discomfort",
    "Other",
}


def _parse_date(value):
    try:
        parsed = date.fromisoformat(value)
        return parsed if parsed.isoformat() == value else None
    except (TypeError, ValueError):
        return None


def _validate_record(payload):
    if not isinstance(payload, dict):
        return None, "Request body must be a JSON object."
    record_date = payload.get("date")
    if not isinstance(record_date, str) or _parse_date(record_date) is None:
        return None, "Date must be a valid date in YYYY-MM-DD format."
    if date.fromisoformat(record_date) > date.today():
        return None, "Symptom logs cannot be dated in the future."
    symptoms = payload.get("symptoms")
    if not isinstance(symptoms, list):
        return None, "Choose at least one symptom to record."
    cleaned_symptoms = []
    for item in symptoms:
        if not isinstance(item, str):
            return None, "Symptoms must be valid text values."
        trimmed = item.strip()
        if not trimmed:
            continue
        if len(trimmed) > 80:
            return None, "Each symptom must be 80 characters or fewer."
        if trimmed not in cleaned_symptoms:
            cleaned_symptoms.append(trimmed)
    if not cleaned_symptoms:
        return None, "Choose at least one symptom to record."
    symptoms = cleaned_symptoms
    severity = payload.get("severity")
    if severity in ("", None):
        severity = None
    elif isinstance(severity, bool) or not isinstance(severity, int) or severity not in (1, 2, 3, 4, 5):
        return None, "Severity must be an integer from 1 to 5."
    notes = payload.get("notes", "")
    if not isinstance(notes, str) or len(notes) > 2000:
        return None, "Notes must be text no longer than 2000 characters."
    return {
        "date": record_date,
        "symptoms": symptoms,
        "severity": severity,
        "notes": notes.strip() or None,
    }, None


def _filtered_records():
    records = user_store.get_symptom_logs_by_user_id(g.user_id)
    start = request.args.get("from")
    end = request.args.get("to")
    category = request.args.get("category")
    start_date = _parse_date(start) if start else None
    end_date = _parse_date(end) if end else None
    if (start and start_date is None) or (end and end_date is None):
        return None, "Date filters must use valid YYYY-MM-DD dates."
    if start_date and end_date and start_date > end_date:
        return None, "The start date cannot be after the end date."
    category = category.strip() if isinstance(category, str) and category.strip() else None
    return [
        record for record in records
        if (start_date is None or record.get("date", "") >= start_date.isoformat())
        and (end_date is None or record.get("date", "") <= end_date.isoformat())
        and (category is None or category in record.get("symptoms", []))
    ], None


def _build_summary(records):
    frequencies = {}
    severities = {"Very mild": 0, "Mild": 0, "Moderate": 0, "High": 0, "Severe": 0, "Not recorded": 0}
    monthly_counts = {}
    for record in records:
        for symptom in record.get("symptoms", []):
            frequencies[symptom] = frequencies.get(symptom, 0) + 1
        severity = record.get("severity")
        severity_label = {1: "Very mild", 2: "Mild", 3: "Moderate", 4: "High", 5: "Severe"}.get(severity, "Not recorded")
        severities[severity_label] += 1
        month = record.get("date", "")[:7]
        if month:
            monthly_counts[month] = monthly_counts.get(month, 0) + 1
    top_recurring = [
        {"symptom": symptom, "count": count}
        for symptom, count in sorted(frequencies.items(), key=lambda item: (-item[1], item[0]))[:3]
    ]
    return {
        "logCount": len(records),
        "symptomFrequency": frequencies,
        "topRecurringSymptoms": top_recurring,
        "severityDistribution": severities,
        "historicalLogsByMonth": monthly_counts,
        "message": "Self-reported symptom history only; frequency does not diagnose a condition.",
    }


@symptom_bp.route("", methods=["POST"], strict_slashes=False)
@token_required
def create_symptom_log():
    record, error = _validate_record(request.get_json(silent=True) or {})
    if error:
        return error_response(error, 400)
    saved = user_store.create_symptom_log(g.user_id, record)
    return success_response("Symptom log saved successfully.", {"symptomLog": saved}, 201)


@symptom_bp.route("", methods=["GET"], strict_slashes=False)
@token_required
def get_symptom_logs():
    records, error = _filtered_records()
    if error:
        return error_response(error, 400)
    return success_response("Symptom logs fetched successfully.", {"symptomLogs": records}, 200)


@symptom_bp.route("/summary", methods=["GET"], strict_slashes=False)
@token_required
def get_symptom_summary():
    records, error = _filtered_records()
    if error:
        return error_response(error, 400)
    return success_response("Symptom summary generated successfully.", {"summary": _build_summary(records)}, 200)


@symptom_bp.route("/<record_id>", methods=["PUT"], strict_slashes=False)
@token_required
def update_symptom_log(record_id):
    record, error = _validate_record(request.get_json(silent=True) or {})
    if error:
        return error_response(error, 400)
    updated = user_store.update_symptom_log(g.user_id, record_id, record)
    if not updated:
        return error_response("Symptom record not found.", 404)
    return success_response("Symptom record updated successfully.", {"symptomLog": updated}, 200)


@symptom_bp.route("/<record_id>", methods=["DELETE"], strict_slashes=False)
@token_required
def delete_symptom_log(record_id):
    if not user_store.delete_symptom_log(g.user_id, record_id):
        return error_response("Symptom record not found.", 404)
    return success_response("Symptom record deleted successfully.", None, 200)
