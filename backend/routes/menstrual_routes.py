from datetime import date, timedelta

from flask import Blueprint, g, request

from ..middleware.auth import token_required
from ..models.user import user_store
from ..utils.response import error_response, success_response

menstrual_bp = Blueprint("menstrual_bp", __name__)
FLOW_LEVELS = {"Spotting", "Light", "Moderate", "Heavy"}


def _parse_date(value):
    try:
        parsed = date.fromisoformat(value)
        return parsed if parsed.isoformat() == value else None
    except (TypeError, ValueError):
        return None


def _validate_record(payload):
    if not isinstance(payload, dict):
        return None, "Request body must be a JSON object."
    start_date = payload.get("startDate")
    end_date = payload.get("endDate") or None
    if not isinstance(start_date, str) or _parse_date(start_date) is None:
        return None, "Period start must be a valid date in YYYY-MM-DD format."
    if date.fromisoformat(start_date) > date.today():
        return None, "Period start cannot be in the future."
    if end_date is not None:
        if not isinstance(end_date, str) or _parse_date(end_date) is None:
            return None, "Period end must be a valid date in YYYY-MM-DD format."
        if date.fromisoformat(end_date) > date.today():
            return None, "Period end cannot be in the future."
        if end_date < start_date:
            return None, "Period end cannot be before its start date."
    flow = payload.get("flow")
    if flow in ("", None):
        flow = None
    elif not isinstance(flow, str) or flow not in FLOW_LEVELS:
        return None, "Flow must be Spotting, Light, Moderate, or Heavy."
    notes = payload.get("notes", "")
    if not isinstance(notes, str) or len(notes) > 2000:
        return None, "Notes must be text no longer than 2000 characters."
    return {
        "startDate": start_date,
        "endDate": end_date,
        "flow": flow,
        "notes": notes.strip() or None,
    }, None


def _overlaps(records, candidate, excluded_id=None):
    candidate_end = candidate.get("endDate") or candidate["startDate"]
    for record in records:
        if record.get("id") == excluded_id:
            continue
        existing_end = record.get("endDate") or record.get("startDate")
        if record.get("startDate", "") <= candidate_end and existing_end >= candidate["startDate"]:
            return True
    return False


def _build_summary(records):
    ordered = sorted(records, key=lambda record: record.get("startDate", ""))
    cycles = []
    for previous, current in zip(ordered, ordered[1:]):
        previous_end = previous.get("endDate") or previous.get("startDate")
        overlaps = previous_end >= current.get("startDate", "")
        days = (
            (_parse_date(current["startDate"]) - _parse_date(previous["startDate"])).days
            if not overlaps else None
        )
        cycles.append(
            {
                "fromDate": previous.get("startDate"),
                "toDate": current.get("startDate"),
                "cycleLengthDays": days,
                "overlap": overlaps,
            }
        )
    valid_cycles = [cycle["cycleLengthDays"] for cycle in cycles if cycle["cycleLengthDays"] is not None]
    last = ordered[-1] if ordered else None
    avg_cycle = round(sum(valid_cycles) / len(valid_cycles), 1) if valid_cycles else None

    next_estimated_window = None
    if last and _parse_date(last.get("startDate")):
        last_start = _parse_date(last["startDate"])
        expected_days = round(avg_cycle) if avg_cycle is not None else 28
        estimated_start = last_start + timedelta(days=expected_days)
        next_estimated_window = {
            "estimatedStart": estimated_start.isoformat(),
            "windowStart": (estimated_start - timedelta(days=2)).isoformat(),
            "windowEnd": (estimated_start + timedelta(days=2)).isoformat(),
            "basedOnCycleDays": expected_days,
        }

    irregular_reasons = []
    if any(days > 35 for days in valid_cycles):
        irregular_reasons.append("One or more recorded cycles exceeded 35 days.")
    if any(days < 21 for days in valid_cycles):
        irregular_reasons.append("One or more recorded cycles were shorter than 21 days.")
    if len(valid_cycles) >= 2 and (max(valid_cycles) - min(valid_cycles)) >= 7:
        irregular_reasons.append(
            f"Cycle length varied by {max(valid_cycles) - min(valid_cycles)} days across recorded cycles."
        )

    irregularity_alert = {
        "isIrregular": bool(irregular_reasons),
        "reasons": irregular_reasons,
        "message": (
            " ".join(irregular_reasons) + " Consider sharing this pattern with a healthcare professional."
            if irregular_reasons
            else "Recorded cycle lengths are within a typical 21–35 day range."
        ),
    }

    return {
        "recordedPeriods": len(ordered),
        "lastRecordedPeriod": last,
        "cycleLengths": cycles,
        "averageCycleLengthDays": avg_cycle,
        "nextEstimatedWindow": next_estimated_window,
        "irregularityAlert": irregularity_alert,
        "recordedPeriodDurations": [
            {
                "startDate": record["startDate"],
                "endDate": record["endDate"],
                "durationDays": (_parse_date(record["endDate"]) - _parse_date(record["startDate"])).days + 1,
            }
            for record in ordered
            if record.get("endDate")
        ],
        "incompletePeriodIds": [record["id"] for record in ordered if not record.get("endDate")],
        "message": (
            "Not enough recorded data to calculate cycle length."
            if not valid_cycles
            else "Cycle insights are calculated from your recorded start dates."
        ),
    }


@menstrual_bp.route("", methods=["POST"], strict_slashes=False)
@token_required
def create_menstrual_record():
    record, error = _validate_record(request.get_json(silent=True) or {})
    if error:
        return error_response(error, 400)
    existing = user_store.get_menstrual_records_by_user_id(g.user_id)
    if _overlaps(existing, record):
        return error_response("This period overlaps an existing recorded period.", 409)
    saved = user_store.create_menstrual_record(g.user_id, record)
    return success_response("Period record saved successfully.", {"period": saved}, 201)


@menstrual_bp.route("", methods=["GET"], strict_slashes=False)
@token_required
def get_menstrual_records():
    return success_response(
        "Period records fetched successfully.",
        {"periods": user_store.get_menstrual_records_by_user_id(g.user_id)},
        200,
    )


@menstrual_bp.route("/summary", methods=["GET"], strict_slashes=False)
@token_required
def get_menstrual_summary():
    return success_response(
        "Historical period summary generated successfully.",
        {"summary": _build_summary(user_store.get_menstrual_records_by_user_id(g.user_id))},
        200,
    )


@menstrual_bp.route("/<record_id>", methods=["PUT"], strict_slashes=False)
@token_required
def update_menstrual_record(record_id):
    record, error = _validate_record(request.get_json(silent=True) or {})
    if error:
        return error_response(error, 400)
    existing = user_store.get_menstrual_records_by_user_id(g.user_id)
    if not any(item.get("id") == record_id for item in existing):
        return error_response("Period record not found.", 404)
    if _overlaps(existing, record, record_id):
        return error_response("This period overlaps an existing recorded period.", 409)
    updated = user_store.update_menstrual_record(g.user_id, record_id, record)
    if not updated:
        return error_response("Period record not found.", 404)
    return success_response("Period record updated successfully.", {"period": updated}, 200)


@menstrual_bp.route("/<record_id>", methods=["DELETE"], strict_slashes=False)
@token_required
def delete_menstrual_record(record_id):
    if not user_store.delete_menstrual_record(g.user_id, record_id):
        return error_response("Period record not found.", 404)
    return success_response("Period record deleted successfully.", None, 200)
