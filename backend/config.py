import os
from pathlib import Path

from dotenv import load_dotenv

load_dotenv(Path(__file__).resolve().with_name(".env"))


class Config:
    MONGO_URI = os.getenv("MONGO_URI", "mongodb://localhost:27017/hercare_ai")
    FLASK_ENV = os.getenv("FLASK_ENV", "development")
    _DEFAULT_JWT_SECRET = "hercare-ai-dev-secret-key-2026-secure-for-jwt-authentication"
    _EXAMPLE_JWT_SECRET = "replace-with-a-unique-secret-before-deployment"
    JWT_SECRET = os.getenv("JWT_SECRET", _DEFAULT_JWT_SECRET)
    DEBUG = FLASK_ENV.lower() == "development" and os.getenv("FLASK_DEBUG", "").lower() == "true"
    CORS_ORIGINS = os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173")

    if FLASK_ENV.lower() == "production" and (
        not JWT_SECRET.strip()
        or JWT_SECRET in {_DEFAULT_JWT_SECRET, _EXAMPLE_JWT_SECRET}
    ):
        raise RuntimeError("JWT_SECRET must be configured with a production secret.")
