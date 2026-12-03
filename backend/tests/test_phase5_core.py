import unittest
from datetime import date
from pathlib import Path
from uuid import uuid4
from unittest.mock import patch

from ..app import app
from ..ml.feature_config import MODEL_PATH
from ..ml.preprocessing import build_feature_vector
from ..models.user import user_store
from ..recommendations.adaptive_engine import (
    INSUFFICIENT_MESSAGE,
    build_adaptive_plan,
)
from ..recommendations.nutrition_engine import generate_nutrition_recommendations
from ..services.progress_service import goal_progress


class PhaseFiveCoreTests(unittest.TestCase):
    def setUp(self):
        self.previous_mongo_ready = user_store.mongo_ready
        self.previous_db = user_store.db
        # Keep route tests process-local even if a developer MongoDB is available.
        user_store.mongo_ready = True
        user_store.db = None
        self.client = app.test_client()
        self.email = f"phase5-{uuid4()}@example.invalid"
        self.emails = []
        self.password = "Temporary-Test-Password-9381"
        self.user_ids = []
        self._register(self.email)

    def tearDown(self):
        for user_id in self.user_ids:
            user_store.memory_profiles.pop(user_id, None)
            for collection_name in (
                "memory_risk_assessments",
                "memory_sleep_logs",
                "memory_stress_logs",
                "memory_relaxation_sessions",
                "memory_menstrual_records",
                "memory_symptom_logs",
                "memory_goals",
                "memory_adaptive_plans",
                "memory_recommendation_feedback",
            ):
                getattr(user_store, collection_name, {}).pop(user_id, None)

        for email in self.emails:
            user_store.memory_users.pop(email, None)

        user_store.mongo_ready = self.previous_mongo_ready
        user_store.db = self.previous_db

    def _register(self, email):
        normalized_email = email.lower()
        response = self.client.post(
            "/api/auth/register",
            json={
                "name": "Temporary Phase Five Test",
                "email": email.upper(),
                "password": self.password,
            },
        )
        self.assertEqual(response.status_code, 201)
        user_id = response.get_json()["data"]["user"]["id"]
        self.emails.append(normalized_email)
        self.user_ids.append(user_id)
        return user_id

    def _login(self, email=None, password=None):
        response = self.client.post(
            "/api/auth/login",
            json={
                "email": email or self.email,
                "password": password or self.password,
            },
        )
        return response

    def test_registration_login_password_hash_and_invalid_credentials(self):
        stored_user = user_store.memory_users[self.email]
        self.assertTrue(stored_user["password"].startswith("$2"))
        self.assertNotEqual(stored_user["password"], self.password)
        duplicate = self.client.post(
            "/api/auth/register",
            json={
                "name": "Duplicate User",
                "email": self.email.upper(),
                "password": self.password,
            },
        )
        self.assertEqual(duplicate.status_code, 409)

        login = self._login(email=self.email.upper())
        self.assertEqual(login.status_code, 200)
        self.assertIn("token", login.get_json()["data"])

        invalid_login = self._login(password="incorrect")
        self.assertEqual(invalid_login.status_code, 401)

    def test_protected_routes_reject_requests_without_a_token(self):
        response = self.client.get("/api/profile")
        self.assertEqual(response.status_code, 401)
        me_response = self.client.get("/api/auth/me")
        self.assertEqual(me_response.status_code, 401)

    def test_sleep_crud_and_owner_scoping(self):
        token = self._login().get_json()["data"]["token"]
        owner_headers = {"Authorization": f"Bearer {token}"}
        record = {
            "date": date.today().isoformat(),
            "bedtime": "22:00",
            "wakeTime": "06:00",
            "sleepQuality": "Good",
        }
        created = self.client.post("/api/sleep", json=record, headers=owner_headers        )
        self.assertEqual(created.status_code, 201)
        saved = created.get_json()["data"]["sleep"]
        self.assertEqual(saved["durationMinutes"], 480)

        progress = self.client.get(
            "/api/progress/summary?days=7",
            headers=owner_headers,
        )
        self.assertEqual(progress.status_code, 200)
        self.assertEqual(
            progress.get_json()["data"]["summary"]["sleep"]["logs"],
            1,
        )

        created_goal = self.client.post(
            "/api/goals",
            json={
                "title": "Record sleep",
                "category": "Sleep",
                "targetCount": 2,
                "targetWindowDays": 7,
            },
            headers=owner_headers,
        )
        self.assertEqual(created_goal.status_code, 201)
        saved_goal = created_goal.get_json()["data"]["goal"]
        self.assertEqual(saved_goal["progress"]["completedCount"], 1)
        self.assertEqual(saved_goal["progress"]["progressPercent"], 50)

        other_email = f"phase5-other-{uuid4()}@example.invalid"
        self._register(other_email)
        other_login = self._login(email=other_email)
        self.assertEqual(other_login.status_code, 200)

        other_headers = {
            "Authorization": f"Bearer {other_login.get_json()['data']['token']}"
        }
        update = self.client.put(
            f"/api/sleep/{saved['id']}",
            json=record,
            headers=other_headers,
        )
        self.assertEqual(update.status_code, 404)
        other_goal = self.client.get(
            f"/api/goals/{saved_goal['id']}",
            headers=other_headers,
        )
        self.assertEqual(other_goal.status_code, 404)

        fetched = self.client.get("/api/sleep", headers=owner_headers)
        self.assertEqual(fetched.status_code, 200)
        self.assertEqual(
            fetched.get_json()["data"]["sleepLogs"][0]["durationMinutes"],
            480,
        )

        deleted = self.client.delete(
            f"/api/sleep/{saved['id']}",
            headers=owner_headers,
        )
        self.assertEqual(deleted.status_code, 200)
        owner_goal_update = self.client.put(
            f"/api/goals/{saved_goal['id']}",
            json={"status": "paused"},
            headers=owner_headers,
        )
        self.assertEqual(owner_goal_update.status_code, 200)
        self.assertEqual(owner_goal_update.get_json()["data"]["goal"]["status"], "paused")
        owner_goal_delete = self.client.delete(
            f"/api/goals/{saved_goal['id']}",
            headers=owner_headers,
        )
        self.assertEqual(owner_goal_delete.status_code, 200)

    def test_goal_progress_is_derived_from_records(self):
        today = date.today().isoformat()
        records = {
            "sleep_logs": [{"date": today}, {"date": today}],
            "stress_checkins": [],
            "relaxation_sessions": [],
            "period_records": [],
            "symptom_logs": [],
        }
        goal = {
            "metric": "sleep_logs",
            "targetCount": 4,
            "targetWindowDays": 7,
        }
        progress = goal_progress(goal, records, today=date.today())
        self.assertEqual(progress["completedCount"], 2)
        self.assertEqual(progress["progressPercent"], 50)
        self.assertTrue(progress["available"])

        unsupported = goal_progress(
            {**goal, "metric": "unsupported"},
            records,
            today=date.today(),
        )
        self.assertFalse(unsupported["available"])
        self.assertIsNone(unsupported["progressPercent"])

    def test_adaptive_engine_reports_insufficient_data_then_uses_records(self):
        empty_records = {
            "sleep_logs": [],
            "stress_checkins": [],
            "relaxation_sessions": [],
            "period_records": [],
            "symptom_logs": [],
        }
        insufficient = build_adaptive_plan(empty_records, [], [], None)
        self.assertEqual(insufficient["status"], "insufficient")
        self.assertEqual(insufficient["message"], INSUFFICIENT_MESSAGE)
        self.assertEqual(insufficient["recommendations"], [])

        today = date.today().isoformat()
        records = {
            "sleep_logs": [{"date": today}],
            "stress_checkins": [{"date": today}],
            "relaxation_sessions": [{"date": today}],
            "period_records": [],
            "symptom_logs": [],
        }
        ready = build_adaptive_plan(records, [], [], None)
        self.assertEqual(ready["status"], "ready")
        self.assertEqual(ready["recordCount"], 3)
        self.assertEqual(len(ready["recommendations"]), 3)

    def test_nutrition_respects_diet_allergies_and_prioritizes_known_preferences(self):
        recommendations = generate_nutrition_recommendations(
            {
                "dietType": "Vegan",
                "allergies": ["Nuts"],
                "foodPreferences": ["Indian"],
            }
        )
        meals = [
            meal
            for section in recommendations["meals"].values()
            for meal in section
        ]
        meal_ids = {meal["foodId"] for meal in meals}
        self.assertNotIn("fruit-yogurt", meal_ids)
        self.assertNotIn("paneer-bowl", meal_ids)
        self.assertNotIn("apple-nuts", meal_ids)
        self.assertTrue(meals)
        self.assertEqual(
            recommendations["meals"]["breakfast"][0]["foodId"],
            "veg-poha",
        )
        self.assertIn(
            "Indian",
            recommendations["meals"]["breakfast"][0]["whySuggested"],
        )

    def test_adaptive_generation_feedback_and_history(self):
        token = self._login().get_json()["data"]["token"]
        headers = {"Authorization": f"Bearer {token}"}
        today = date.today().isoformat()
        for _ in range(3):
            user_store.save_sleep_log(
                user_store.memory_users[self.email]["id"],
                {
                    "date": today,
                    "durationMinutes": 420,
                    "bedtime": "23:00",
                    "wakeTime": "06:00",
                },
            )

        generated = self.client.post("/api/adaptive/generate", headers=headers)
        self.assertEqual(generated.status_code, 201)
        recommendation = generated.get_json()["data"]["plan"]["recommendations"][0]
        feedback_payload = {
            "recommendationId": recommendation["id"],
            "rating": "Not helpful",
            "reason": "Too difficult",
        }
        feedback = self.client.post(
            "/api/adaptive/feedback",
            json=feedback_payload,
            headers=headers,
        )
        self.assertEqual(feedback.status_code, 201)
        self.assertEqual(feedback.get_json()["data"]["feedback"]["rating"], "not_helpful")

        duplicate_feedback = self.client.post(
            "/api/adaptive/feedback",
            json=feedback_payload,
            headers=headers,
        )
        self.assertEqual(duplicate_feedback.status_code, 409)

        adapted = self.client.post("/api/adaptive/generate", headers=headers)
        self.assertEqual(adapted.status_code, 201)
        adapted_recommendations = adapted.get_json()["data"]["plan"]["recommendations"]
        self.assertTrue(
            any(item.get("previousRecommendation") for item in adapted_recommendations)
        )
        history = self.client.get("/api/adaptive/history", headers=headers)
        self.assertEqual(history.status_code, 200)
        self.assertEqual(len(history.get_json()["data"]["history"]), 2)

    def test_preventive_assessment_works_without_an_ml_model(self):
        token = self._login().get_json()["data"]["token"]
        headers = {"Authorization": f"Bearer {token}"}

        profile = {
            "profileCompleted": True,
            "age": 30,
            "height": 160,
            "weight": 60,
            "bmi": 23.4,
            "activityLevel": "Moderate",
            "sleepHours": 7,
            "stressLevel": "Moderate",
            "dietType": "Vegetarian",
            "cycleRegularity": "Regular",
            "cycleLength": 28,
            "symptomSeverity": "Mild",
            "symptoms": [],
            "exerciseTypes": [],
            "foodPreferences": [],
            "allergies": [],
        }

        with patch.object(
            user_store,
            "get_profile_by_user_id",
            return_value=profile,
        ):
            response = self.client.post(
                "/api/risk-assessment",
                headers=headers,
            )

        self.assertEqual(
            response.status_code,
            200,
            response.get_json(),
        )

        payload = response.get_json()
        assessment = payload["data"]["assessment"]

        self.assertTrue(assessment["available"])
        self.assertEqual(
            assessment["assessmentType"],
            "personalized_preventive_wellness",
        )
        self.assertIn("insights", assessment)
        self.assertIn("recommendations", assessment)
        self.assertIn("disclaimer", assessment)

        # A wellness assessment must not invent an ML risk score.
        self.assertIsNone(assessment.get("riskScore"))
    @classmethod
    def tearDownClass(cls):
        if user_store.mongo_client is not None:
            user_store.mongo_client.close()
            user_store.mongo_client = None


if __name__ == "__main__":
    unittest.main()
