from datetime import date, datetime, timedelta

from flask import Blueprint, g, request

from ..middleware.auth import token_required
from ..models.user import user_store
from ..recommendations.sleep_engine import generate_sleep_guidance
from ..utils.response import error_response, success_response

sleep_bp = Blueprint("sleep_bp", __name__)
SLEEP_QUALITIES = {"Poor", "Fair", "Good", "Very Good"}


def _parse_iso_date(value):
    try:
        parsed = date.fromisoformat(value)
        return parsed if parsed.isoformat() == value else None
    except (TypeError, ValueError):
        return None


def _validate_record(payload):
    if not isinstance(payload, dict):
        return None, "Request body must be a JSON object."
    record_date = payload.get("date")
    bedtime = payload.get("bedtime")
    wake_time = payload.get("wakeTime")
    if not all(isinstance(value, str) and value.strip() for value in (record_date, bedtime, wake_time)):
        return None, "Date, bedtime, and wake-up time are required."
    if _parse_iso_date(record_date) is None:
        return None, "Date must be a valid date in YYYY-MM-DD format."
    if date.fromisoformat(record_date) > date.today():
        return None, "Sleep records cannot be dated in the future."
    try:
        start = datetime.strptime(bedtime, "%H:%M")
        end = datetime.strptime(wake_time, "%H:%M")
    except ValueError:
        return None, "Bedtime and wake-up time must use valid 24-hour HH:MM times."

    duration = int((end - start).total_seconds() // 60)
    if duration <= 0:
        duration += 24 * 60
    if duration <= 0 or duration >= 24 * 60:
        return None, "Sleep duration must be greater than 0 and less than 24 hours."

    quality = payload.get("sleepQuality")
    if quality in ("", None):
        quality = None
    elif not isinstance(quality, str) or quality not in SLEEP_QUALITIES:
        return None, "Sleep quality must be Poor, Fair, Good, or Very Good."
    notes = payload.get("notes", "")
    if not isinstance(notes, str) or len(notes) > 2000:
        return None, "Notes must be text no longer than 2000 characters."

    return {
        "date": record_date,
        "bedtime": bedtime,
        "wakeTime": wake_time,
        "durationMinutes": duration,
        "sleepQuality": quality,
        "notes": notes.strip() or None,
    }, None


def _date_filter(records):
    from_value = request.args.get("from")
    to_value = request.args.get("to")
    if from_value is None and to_value is None:
        return records, None
    start = _parse_iso_date(from_value) if from_value else None
    end = _parse_iso_date(to_value) if to_value else None
    if (from_value and start is None) or (to_value and end is None):
        return None, "Date filters must use valid YYYY-MM-DD dates."
    if start and end and start > end:
        return None, "The start date cannot be after the end date."
    return [
        record for record in records
        if (start is None or record.get("date", "") >= start.isoformat())
        and (end is None or record.get("date", "") <= end.isoformat())
    ], None


def _summary(records, days):
    end_date = date.today()
    start_date = end_date - timedelta(days=days - 1)
    filtered = [
        record for record in records
        if start_date.isoformat() <= record.get("date", "") <= end_date.isoformat()
    ]
    durations = [
        item["durationMinutes"]
        for item in filtered
        if isinstance(item.get("durationMinutes"), int)
        and not isinstance(item.get("durationMinutes"), bool)
        and 0 < item["durationMinutes"] < 24 * 60
    ]
    qualities = {}
    for item in filtered:
        quality = item.get("sleepQuality")
        if quality:
            qualities[quality] = qualities.get(quality, 0) + 1

    trend = "Not enough recorded nights to compare."
    if len(durations) >= 4:
        midpoint = len(durations) // 2
        earlier = durations[:midpoint]
        recent = durations[midpoint:]
        difference = (sum(recent) / len(recent)) - (sum(earlier) / len(earlier))
        if abs(difference) < 15:
            trend = "Average recorded duration was similar across both periods."
        elif difference > 0:
            trend = "Average recorded duration was higher in the more recent period."
        else:
            trend = "Average recorded duration was lower in the more recent period."

    return {
        "periodDays": days,
        "averageSleepHours": round(sum(durations) / len(durations) / 60, 1) if durations else None,
        "averageSleepMinutes": round(sum(durations) / len(durations)) if durations else None,
        "loggedDays": len(filtered),
        "sleepTrend": trend,
        "sleepConsistency": "Not enough data" if len(durations) < 4 else trend,
        "sleepQualityCounts": qualities,
        "message": "Historical sleep logs only; changes in logging are not evidence of improved health.",
    }


@sleep_bp.route("", methods=["POST"], strict_slashes=False)
@token_required
def create_sleep_log():
    record, error = _validate_record(request.get_json(silent=True) or {})
    if error:
        return error_response(error, 400)
    saved = user_store.save_sleep_log(g.user_id, record)
    return success_response("Sleep record saved successfully.", {"sleep": saved}, 201)


@sleep_bp.route("", methods=["GET"], strict_slashes=False)
@token_required
def get_sleep_logs():
    records, error = _date_filter(user_store.get_sleep_logs_by_user_id(g.user_id))
    if error:
        return error_response(error, 400)
    return success_response("Sleep logs fetched successfully.", {"sleepLogs": records}, 200)


@sleep_bp.route("/summary", methods=["GET"], strict_slashes=False)
@token_required
def get_sleep_summary():
    days = request.args.get("days", "30")
    if days not in {"7", "14", "30", "90"}:
        return error_response("The summary period must be 7, 14, 30, or 90 days.", 400)
    summary = _summary(user_store.get_sleep_logs_by_user_id(g.user_id), int(days))
    summary["guidance"] = generate_sleep_guidance({}, summary)
    return success_response("Sleep summary generated successfully.", {"summary": summary}, 200)


@sleep_bp.route("/<record_id>", methods=["PUT"], strict_slashes=False)
@token_required
def update_sleep_log(record_id):
    record, error = _validate_record(request.get_json(silent=True) or {})
    if error:
        return error_response(error, 400)
    updated = user_store.update_sleep_log(g.user_id, record_id, record)
    if not updated:
        return error_response("Sleep record not found.", 404)
    return success_response("Sleep record updated successfully.", {"sleep": updated}, 200)


@sleep_bp.route("/<record_id>", methods=["DELETE"], strict_slashes=False)
@token_required
def delete_sleep_log(record_id):
    if not user_store.delete_sleep_log(g.user_id, record_id):
        return error_response("Sleep record not found.", 404)
    return success_response("Sleep record deleted successfully.", None, 200)
