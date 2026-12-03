import re
from datetime import datetime, timedelta

import bcrypt
import jwt
from flask import Blueprint, g, request

from ..config import Config
from ..models.user import user_store
from ..middleware.auth import token_required
from ..utils.response import error_response, success_response


auth_bp = Blueprint("auth_bp", __name__)
EMAIL_PATTERN = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


@auth_bp.route("/register", methods=["POST"])
def register_user():
    payload = request.get_json(silent=True) or {}
    name = str(payload.get("name", "")).strip()
    email = str(payload.get("email", "")).strip().lower()
    password = str(payload.get("password", ""))

    errors = {}
    if not name:
        errors["name"] = "Full name is required."
    if not email:
        errors["email"] = "Email is required."
    elif not EMAIL_PATTERN.match(email):
        errors["email"] = "Please enter a valid email address."
    if not password:
        errors["password"] = "Password is required."
    elif len(password) < 6:
        errors["password"] = "Password must be at least 6 characters long."

    if errors:
        return error_response("Please correct the highlighted fields.", 400, errors)

    if user_store.find_user_by_email(email):
        return error_response("Email already registered.", 409)

    user = user_store.register_user(name, email, password)
    return success_response("User registered successfully.", {"user": user}, 201)


def _user_has_profile(user_id):
    profile = user_store.get_profile_by_user_id(user_id)
    return bool(
        profile
        and (
            profile.get("profileCompleted")
            or profile.get("age") is not None
            or profile.get("height") is not None
            or profile.get("weight") is not None
        )
    )


@auth_bp.route("/login", methods=["POST"])
def login_user():
    payload = request.get_json(silent=True) or {}
    email = str(payload.get("email", "")).strip().lower()
    password = str(payload.get("password", ""))

    errors = {}
    if not email:
        errors["email"] = "Email is required."
    elif not EMAIL_PATTERN.match(email):
        errors["email"] = "Please enter a valid email address."
    if not password:
        errors["password"] = "Password is required."

    if errors:
        return error_response("Please correct the highlighted fields.", 400, errors)

    user = user_store.find_user_by_email(email)
    if not user or not bcrypt.checkpw(password.encode("utf-8"), user["password"].encode("utf-8")):
        return error_response("Invalid email or password.", 401)

    token_payload = {
        "user_id": user["id"],
        "exp": datetime.utcnow() + timedelta(days=7),
    }
    token = jwt.encode(token_payload, Config.JWT_SECRET, algorithm="HS256")
    has_profile = _user_has_profile(user["id"])
    response_user = user_store.serialize_user(user)
    response_user["hasProfile"] = has_profile
    response_user["profileCompleted"] = has_profile

    return success_response(
        "Login successful.",
        {"token": token, "user": response_user, "hasProfile": has_profile},
        200,
    )


@auth_bp.route("/me", methods=["GET"])
@token_required
def get_current_user():
    user = user_store.serialize_user(g.user or {})
    if not user or not user.get("id"):
        return error_response("User not found.", 401)
    has_profile = _user_has_profile(user["id"])
    user["hasProfile"] = has_profile
    user["profileCompleted"] = has_profile
    return success_response("User loaded successfully.", {"user": user, "hasProfile": has_profile}, 200)
