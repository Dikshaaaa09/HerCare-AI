from flask import Blueprint, g, request

from ..middleware.auth import token_required
from ..services.progress_service import build_progress_summary, build_progress_trends
from ..utils.response import error_response, success_response

progress_bp = Blueprint("progress_bp", __name__)
SUPPORTED_PERIODS = {7, 30, 90}


def _period_days():
    raw = request.args.get("days", "30")
    try:
        days = int(raw)
    except ValueError:
        return None
    return days if days in SUPPORTED_PERIODS else None


@progress_bp.route("/summary", methods=["GET"])
@token_required
def get_progress_summary():
    days = _period_days()
    if days is None:
        return error_response("The progress period must be 7, 30, or 90 days.", 400)
    return success_response(
        "Progress summary fetched successfully.",
        {"summary": build_progress_summary(g.user_id, days)},
    )


@progress_bp.route("/trends", methods=["GET"])
@token_required
def get_progress_trends():
    days = _period_days()
    if days is None:
        return error_response("The progress period must be 7, 30, or 90 days.", 400)
    return success_response(
        "Progress trends fetched successfully.",
        {"trends": build_progress_trends(g.user_id, days)},
    )
