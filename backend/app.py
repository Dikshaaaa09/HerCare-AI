import logging

from flask import Flask, jsonify, request
from flask_cors import CORS
from pymongo.errors import PyMongoError

from .config import Config
from .models.user import user_store
from .routes.auth_routes import auth_bp
from .routes.adaptive_routes import adaptive_bp
from .routes.goal_routes import goals_bp
from .routes.profile_routes import profile_bp
from .routes.progress_routes import progress_bp
from .routes.risk_routes import risk_bp
from .routes.relaxation_routes import relaxation_bp
from .routes.menstrual_routes import menstrual_bp
from .routes.recommendation_routes import recommend_bp
from .routes.sleep_routes import sleep_bp
from .routes.stress_routes import stress_bp
from .routes.symptom_routes import symptom_bp
from .routes.timeline_routes import timeline_bp
from .routes.report_routes import report_bp
from .utils.response import error_response


logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")

app = Flask(__name__)
app.config.from_object(Config)

cors_origins = [origin.strip() for origin in Config.CORS_ORIGINS.split(",") if origin.strip()]
if Config.FLASK_ENV.lower() == "development":
    cors_origins.append(r"^https?://(?:localhost|127\.0\.0\.1):\d+$")
CORS(app, resources={r"/api/*": {"origins": cors_origins}}, supports_credentials=True)

app.register_blueprint(auth_bp, url_prefix="/api/auth")
app.register_blueprint(profile_bp, url_prefix="/api/profile")
app.register_blueprint(risk_bp, url_prefix="/api/risk-assessment")
app.register_blueprint(recommend_bp, url_prefix="/api")
app.register_blueprint(sleep_bp, url_prefix="/api/sleep")
app.register_blueprint(stress_bp, url_prefix="/api/stress")
app.register_blueprint(relaxation_bp, url_prefix="/api/relaxation")
app.register_blueprint(menstrual_bp, url_prefix="/api/menstrual")
app.register_blueprint(symptom_bp, url_prefix="/api/symptoms")
app.register_blueprint(timeline_bp, url_prefix="/api/timeline")
app.register_blueprint(progress_bp, url_prefix="/api/progress")
app.register_blueprint(goals_bp, url_prefix="/api/goals")
app.register_blueprint(adaptive_bp, url_prefix="/api/adaptive")
app.register_blueprint(report_bp, url_prefix="/api/reports")


@app.before_request
def require_database_for_api():
    if (
        request.path.startswith("/api/")
        and request.method != "OPTIONS"
        and request.endpoint != "health_check"
        and not user_store.mongo_ready
    ):
        return error_response(
            "MongoDB is unavailable. API data operations are disabled until persistence is restored.",
            503,
        )


@app.route("/api/health", methods=["GET"])
def health_check():
    database_ready = user_store.check_connection()
    status = 200 if database_ready else 503
    return jsonify(
        {
            "success": database_ready,
            "status": "ok" if database_ready else "degraded",
            "database": "connected" if database_ready else "unavailable",
            "message": (
                "HerCare AI backend is running."
                if database_ready
                else "MongoDB is unavailable; API data operations are disabled."
            ),
        }
    ), status


@app.errorhandler(PyMongoError)
def handle_database_error(error):
    user_store.mongo_ready = False
    user_store.db = None
    logging.getLogger(__name__).error(
        "MongoDB operation failed; persistent request could not be completed (%s).",
        type(error).__name__,
    )
    return error_response(
        "MongoDB operation failed. This request could not be completed.",
        503,
    )


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=Config.DEBUG)
