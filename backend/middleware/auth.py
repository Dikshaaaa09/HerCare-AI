from functools import wraps

import jwt
from flask import g, request
from jwt import ExpiredSignatureError, InvalidTokenError

from ..config import Config
from ..models.user import user_store
from ..utils.response import error_response


def token_required(route_function):
    @wraps(route_function)
    def wrapper(*args, **kwargs):
        auth_header = request.headers.get("Authorization", "")
        if not auth_header or not auth_header.startswith("Bearer "):
            return error_response("Authentication token is missing.", 401)

        token = auth_header.split(" ", 1)[1].strip()
        try:
            payload = jwt.decode(token, Config.JWT_SECRET, algorithms=["HS256"])
            user = user_store.find_user_by_id(payload.get("user_id"))
            if not user:
                return error_response("User not found.", 401)
            g.user = user
            g.user_id = user.get("id")
        except ExpiredSignatureError:
            return error_response("Token has expired.", 401)
        except InvalidTokenError:
            return error_response("Invalid or malformed token.", 401)

        return route_function(*args, **kwargs)

    return wrapper
