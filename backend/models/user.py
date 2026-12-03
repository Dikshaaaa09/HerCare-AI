import logging
from datetime import datetime
from uuid import uuid4

import bcrypt
from pymongo import MongoClient
from pymongo.errors import PyMongoError

from ..config import Config

logger = logging.getLogger(__name__)


class UserStore:
    def __init__(self):
        self.memory_users = {}
        self.memory_profiles = {}
        self.mongo_client = None
        self.db = None
        self.mongo_ready = False
        self._connect()

    def _connect(self):
        try:
            self.mongo_client = MongoClient(Config.MONGO_URI, serverSelectionTimeoutMS=2000)
            self.mongo_client.admin.command("ping")
            self.db = self.mongo_client.get_default_database()
            self.mongo_ready = True
        except PyMongoError as exc:
            self.mongo_ready = False
            self.db = None
            logger.error(
                "MongoDB connection failed; persistent API operations are unavailable (%s).",
                type(exc).__name__,
            )

    def check_connection(self):
        if self.mongo_client is None:
            self._connect()
        if self.mongo_client is None:
            return False

        try:
            self.mongo_client.admin.command("ping")
            self.db = self.mongo_client.get_default_database()
            self.mongo_ready = True
        except PyMongoError as exc:
            was_ready = self.mongo_ready
            self.mongo_ready = False
            self.db = None
            if was_ready:
                logger.error(
                    "MongoDB connection was lost; persistent API operations are unavailable (%s).",
                    type(exc).__name__,
                )

        return self.mongo_ready

    def get_user_collection(self):
        if self.mongo_ready and self.db is not None:
            return self.db["users"]
        return None

    def get_profile_collection(self):
        if self.mongo_ready and self.db is not None:
            return self.db["profiles"]
        return None

    def get_risk_collection(self):
        if self.mongo_ready and self.db is not None:
            return self.db["risk_assessments"]
        return None

    def get_sleep_collection(self):
        if self.mongo_ready and self.db is not None:
            return self.db["sleep_logs"]
        return None

    def get_stress_collection(self):
        if self.mongo_ready and self.db is not None:
            return self.db["stress_logs"]
        return None

    def get_relaxation_collection(self):
        if self.mongo_ready and self.db is not None:
            return self.db["relaxation_sessions"]
        return None

    def get_menstrual_collection(self):
        if self.mongo_ready and self.db is not None:
            return self.db["menstrual_records"]
        return None

    def get_symptom_collection(self):
        if self.mongo_ready and self.db is not None:
            return self.db["symptom_logs"]
        return None

    def get_goals_collection(self):
        if self.mongo_ready and self.db is not None:
            return self.db["goals"]
        return None

    def get_adaptive_plans_collection(self):
        if self.mongo_ready and self.db is not None:
            return self.db["adaptive_plans"]
        return None

    def get_recommendation_feedback_collection(self):
        if self.mongo_ready and self.db is not None:
            return self.db["recommendation_feedback"]
        return None

    def get_activity_collection(self):
        if self.mongo_ready and self.db is not None:
            return self.db["activity_logs"]
        return None

    def get_meal_collection(self):
        if self.mongo_ready and self.db is not None:
            return self.db["meal_logs"]
        return None

    def get_water_collection(self):
        if self.mongo_ready and self.db is not None:
            return self.db["water_logs"]
        return None

    @staticmethod
    def serialize_user(user):
        return {
            "id": user.get("id") or user.get("_id"),
            "name": user.get("name"),
            "email": user.get("email"),
            "createdAt": user.get("createdAt"),
        }

    @staticmethod
    def serialize_profile(profile):
        if not profile:
            return None
        serialized = {
            **profile,
            "id": str(profile.get("id") or profile.get("_id") or ""),
        }
        if "_id" in serialized:
            serialized["_id"] = str(serialized["_id"])
        return serialized

    def register_user(self, name, email, password):
        user_id = str(uuid4())
        password_hash = bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")
        user = {
            "_id": user_id,
            "id": user_id,
            "name": name,
            "email": email.lower(),
            "password": password_hash,
            "createdAt": datetime.utcnow().isoformat(),
        }
        collection = self.get_user_collection()
        if collection is not None:
            collection.insert_one(user)
        else:
            self.memory_users[email.lower()] = user
        return self.serialize_user(user)

    def find_user_by_email(self, email):
        normalized_email = email.lower().strip()
        collection = self.get_user_collection()
        if collection is not None:
            return collection.find_one({"email": normalized_email})
        return self.memory_users.get(normalized_email)

    def find_user_by_id(self, user_id):
        collection = self.get_user_collection()
        if collection is not None:
            return collection.find_one({"id": user_id})
        for user in self.memory_users.values():
            if user.get("id") == user_id:
                return user
        return None

    def save_profile(self, user_id, data):
        profile = {
            "userId": user_id,
            "age": data.get("age"),
            "height": data.get("height"),
            "weight": data.get("weight"),
            "bmi": data.get("bmi"),
            "activityLevel": data.get("activityLevel"),
            "sleepHours": data.get("sleepHours"),
            "stressLevel": data.get("stressLevel"),
            "exerciseTypes": data.get("exerciseTypes", []),
            "dietType": data.get("dietType"),
            "foodPreferences": data.get("foodPreferences", []),
            "allergies": data.get("allergies", []),
            "eatingPattern": data.get("eatingPattern", []),
            "cycleRegularity": data.get("cycleRegularity"),
            "cycleLength": data.get("cycleLength"),
            "symptoms": data.get("symptoms", []),
            "symptomSeverity": data.get("symptomSeverity"),
            "profileCompleted": bool(data.get("profileCompleted", True)),
            "updatedAt": datetime.utcnow().isoformat(),
        }
        collection = self.get_profile_collection()
        if collection is not None:
            existing = collection.find_one({"userId": user_id})
            if existing:
                profile["createdAt"] = existing.get("createdAt")
                profile["_id"] = existing.get("_id")
                profile["id"] = existing.get("id")
                collection.update_one({"userId": user_id}, {"$set": profile})
            else:
                profile["_id"] = str(uuid4())
                profile["id"] = profile["_id"]
                profile["createdAt"] = datetime.utcnow().isoformat()
                collection.insert_one(profile)
            saved = collection.find_one({"userId": user_id})
            return self.serialize_profile(saved)

        existing = self.memory_profiles.get(user_id)
        if existing:
            profile["createdAt"] = existing.get("createdAt")
            profile["_id"] = existing.get("_id")
            profile["id"] = existing.get("id")
            self.memory_profiles[user_id] = profile
        else:
            profile["_id"] = str(uuid4())
            profile["id"] = profile["_id"]
            profile["createdAt"] = datetime.utcnow().isoformat()
            self.memory_profiles[user_id] = profile
        return self.serialize_profile(self.memory_profiles[user_id])

    def get_profile_by_user_id(self, user_id):
        collection = self.get_profile_collection()
        if collection is not None:
            profile = collection.find_one({"userId": user_id})
            return self.serialize_profile(profile)
        return self.serialize_profile(self.memory_profiles.get(user_id))

    @staticmethod
    def serialize_risk_assessment(item):
        """Return a JSON-friendly assessment record for API responses.

        Supports both the newer personalized preventive assessment format and
        older ML risk-assessment records so existing history remains readable.
        """
        if not item:
            return None

        return {
            "id": item.get("id") or str(item.get("_id", "")),
            "userId": item.get("userId"),
            "assessmentType": item.get(
                "assessmentType", "pcos_risk_prediction" if item.get("riskScore") is not None
                else "personalized_preventive_assessment"
            ),
            "title": item.get("title"),
            "summary": item.get("summary"),
            "insights": item.get("insights", []),
            "recommendations": item.get("recommendations", []),
            "preventivePlan": item.get("preventivePlan"),
            "disclaimer": item.get("disclaimer"),
            # These remain None for preventive assessments that do not predict risk.
            "riskScore": item.get("riskScore"),
            "riskLevel": item.get("riskLevel"),
            "modelName": item.get("modelName"),
            "modelVersion": item.get("modelVersion"),
            "shapFactors": item.get("shapFactors", []),
            "assessmentDate": item.get("assessmentDate"),
            "inputSnapshot": item.get("inputSnapshot", {}),
            "createdAt": item.get("createdAt"),
        }

    def save_risk_assessment(self, user_id, assessment_data):
        """Persist a user's assessment without inventing an ML risk score.

        The collection name is kept as risk_assessments for compatibility with
        the existing routes and history. New wellness assessments can store
        their insights and recommendations while legacy model fields remain
        supported.
        """
        now = datetime.utcnow().isoformat()
        record = {
            "userId": user_id,
            "assessmentType": assessment_data.get(
                "assessmentType", "personalized_preventive_assessment"
            ),
            "title": assessment_data.get("title"),
            "summary": assessment_data.get("summary"),
            "insights": assessment_data.get("insights") or [],
            "recommendations": assessment_data.get("recommendations") or [],
            "preventivePlan": assessment_data.get("preventivePlan"),
            "disclaimer": assessment_data.get("disclaimer"),
            "riskScore": assessment_data.get("riskScore"),
            "riskLevel": assessment_data.get("riskLevel"),
            "modelName": assessment_data.get("modelName"),
            "modelVersion": assessment_data.get("modelVersion"),
            "shapFactors": assessment_data.get("shapFactors") or [],
            "assessmentDate": assessment_data.get("assessmentDate") or now,
            "inputSnapshot": assessment_data.get("inputSnapshot") or {},
            "createdAt": now,
        }

        collection = self.get_risk_collection()
        record_id = str(uuid4())
        record["_id"] = record_id
        record["id"] = record_id

        if collection is not None:
            collection.insert_one(record)
        else:
            if not hasattr(self, "memory_risk_assessments"):
                self.memory_risk_assessments = {}
            self.memory_risk_assessments.setdefault(user_id, []).append(record)

        return self.serialize_risk_assessment(record)

    def get_risk_assessments_by_user_id(self, user_id):
        collection = self.get_risk_collection()
        if collection is not None:
            items = list(
                collection.find({"userId": user_id}).sort("assessmentDate", -1)
            )
        else:
            if not hasattr(self, "memory_risk_assessments"):
                self.memory_risk_assessments = {}
            items = sorted(
                self.memory_risk_assessments.get(user_id, []),
                key=lambda entry: entry.get("assessmentDate") or "",
                reverse=True,
            )

        return [
            self.serialize_risk_assessment(item)
            for item in items
        ]


    def save_sleep_log(self, user_id, data):
        record = {
            "userId": user_id,
            "date": data.get("date"),
            "bedtime": data.get("bedtime"),
            "wakeTime": data.get("wakeTime"),
            "durationMinutes": data.get("durationMinutes"),
            "sleepQuality": data.get("sleepQuality"),
            "notes": data.get("notes"),
            "createdAt": data.get("createdAt") or datetime.utcnow().isoformat(),
            "updatedAt": data.get("updatedAt") or datetime.utcnow().isoformat(),
        }
        collection = self.get_sleep_collection()
        if collection is not None:
            record["_id"] = str(uuid4())
            record["id"] = record["_id"]
            collection.insert_one(record)
            return record

        if not hasattr(self, "memory_sleep_logs"):
            self.memory_sleep_logs = {}
        entries = self.memory_sleep_logs.setdefault(user_id, [])
        record["_id"] = str(uuid4())
        record["id"] = record["_id"]
        entries.append(record)
        return record

    def get_sleep_logs_by_user_id(self, user_id):
        collection = self.get_sleep_collection()
        if collection is not None:
            items = list(collection.find({"userId": user_id}).sort("date", 1))
            return [{
                "id": item.get("id") or str(item.get("_id")),
                "userId": item.get("userId"),
                "date": item.get("date"),
                "bedtime": item.get("bedtime"),
                "wakeTime": item.get("wakeTime"),
                "durationMinutes": item.get("durationMinutes"),
                "sleepQuality": item.get("sleepQuality"),
                "notes": item.get("notes"),
                "createdAt": item.get("createdAt"),
                "updatedAt": item.get("updatedAt"),
            } for item in items]

        if not hasattr(self, "memory_sleep_logs"):
            self.memory_sleep_logs = {}
        items = self.memory_sleep_logs.get(user_id, [])
        return [{
            "id": item.get("id") or str(item.get("_id")),
            "userId": item.get("userId"),
            "date": item.get("date"),
            "bedtime": item.get("bedtime"),
            "wakeTime": item.get("wakeTime"),
            "durationMinutes": item.get("durationMinutes"),
            "sleepQuality": item.get("sleepQuality"),
            "notes": item.get("notes"),
            "createdAt": item.get("createdAt"),
            "updatedAt": item.get("updatedAt"),
        } for item in sorted(items, key=lambda entry: entry.get("date", ""))]

    def update_sleep_log(self, user_id, record_id, data):
        changes = {
            "date": data.get("date"),
            "bedtime": data.get("bedtime"),
            "wakeTime": data.get("wakeTime"),
            "durationMinutes": data.get("durationMinutes"),
            "sleepQuality": data.get("sleepQuality"),
            "notes": data.get("notes"),
            "updatedAt": datetime.utcnow().isoformat(),
        }
        collection = self.get_sleep_collection()
        if collection is not None:
            result = collection.update_one(
                {"userId": user_id, "id": record_id},
                {"$set": changes},
            )
            if not result.matched_count:
                return None
            return collection.find_one({"userId": user_id, "id": record_id})

        for item in getattr(self, "memory_sleep_logs", {}).get(user_id, []):
            if item.get("id") == record_id:
                item.update(changes)
                return item
        return None

    def delete_sleep_log(self, user_id, record_id):
        collection = self.get_sleep_collection()
        if collection is not None:
            result = collection.delete_one({"userId": user_id, "id": record_id})
            return result.deleted_count > 0

        items = getattr(self, "memory_sleep_logs", {}).get(user_id, [])
        remaining = [item for item in items if item.get("id") != record_id]
        if len(remaining) == len(items):
            return False
        self.memory_sleep_logs[user_id] = remaining
        return True

    def save_stress_log(self, user_id, data):
        record = {
            "userId": user_id,
            "date": data.get("date"),
            "stressLevel": data.get("stressLevel"),
            "stressScore": data.get("stressScore"),
            "time": data.get("time"),
            "category": data.get("category"),
            "notes": data.get("notes"),
            "createdAt": data.get("createdAt") or datetime.utcnow().isoformat(),
            "updatedAt": data.get("updatedAt") or datetime.utcnow().isoformat(),
        }
        collection = self.get_stress_collection()
        if collection is not None:
            record["_id"] = str(uuid4())
            record["id"] = record["_id"]
            collection.insert_one(record)
            return record

        if not hasattr(self, "memory_stress_logs"):
            self.memory_stress_logs = {}
        entries = self.memory_stress_logs.setdefault(user_id, [])
        record["_id"] = str(uuid4())
        record["id"] = record["_id"]
        entries.append(record)
        return record

    def get_stress_logs_by_user_id(self, user_id):
        collection = self.get_stress_collection()
        if collection is not None:
            items = list(collection.find({"userId": user_id}).sort([("date", 1), ("time", 1)]))
            return [self._serialize_stress_log(item) for item in items]

        if not hasattr(self, "memory_stress_logs"):
            self.memory_stress_logs = {}
        items = self.memory_stress_logs.get(user_id, [])
        items = sorted(items, key=lambda entry: (entry.get("date", ""), entry.get("time", "")))
        return [self._serialize_stress_log(item) for item in items]

    @staticmethod
    def _serialize_stress_log(item):
        score = item.get("stressScore")
        legacy_ratings = {"low": 2, "moderate": 3, "high": 4}
        legacy_score = legacy_ratings.get(str(item.get("stressLevel") or "").lower())
        if legacy_score is not None:
            score = legacy_score
        elif isinstance(score, bool) or not isinstance(score, int) or score not in range(1, 6):
            if isinstance(item.get("stressScore"), int) and not isinstance(item.get("stressScore"), bool):
                score = min(5, max(1, (item["stressScore"] + 1) // 2))
        labels = {1: "Very low", 2: "Low", 3: "Moderate", 4: "High", 5: "Very high"}
        return {
            "id": item.get("id") or str(item.get("_id")),
            "userId": item.get("userId"),
            "date": item.get("date"),
            "stressLevel": labels.get(score, item.get("stressLevel")),
            "stressScore": score,
            "time": item.get("time"),
            "category": item.get("category"),
            "notes": item.get("notes"),
            "createdAt": item.get("createdAt"),
            "updatedAt": item.get("updatedAt"),
        }

    def update_stress_log(self, user_id, record_id, data):
        changes = {
            "date": data.get("date"),
            "time": data.get("time"),
            "stressLevel": data.get("stressLevel"),
            "stressScore": data.get("stressScore"),
            "category": data.get("category"),
            "notes": data.get("notes"),
            "updatedAt": datetime.utcnow().isoformat(),
        }
        collection = self.get_stress_collection()
        if collection is not None:
            result = collection.update_one(
                {"userId": user_id, "id": record_id},
                {"$set": changes},
            )
            if not result.matched_count:
                return None
            return collection.find_one({"userId": user_id, "id": record_id})

        for item in getattr(self, "memory_stress_logs", {}).get(user_id, []):
            if item.get("id") == record_id:
                item.update(changes)
                return item
        return None

    def delete_stress_log(self, user_id, record_id):
        collection = self.get_stress_collection()
        if collection is not None:
            result = collection.delete_one({"userId": user_id, "id": record_id})
            return result.deleted_count > 0

        items = getattr(self, "memory_stress_logs", {}).get(user_id, [])
        remaining = [item for item in items if item.get("id") != record_id]
        if len(remaining) == len(items):
            return False
        self.memory_stress_logs[user_id] = remaining
        return True

    def save_relaxation_session(self, user_id, data):
        record = {
            "userId": user_id,
            "sessionType": data.get("sessionType"),
            "durationMinutes": data.get("durationMinutes"),
            "completed": bool(data.get("completed", False)),
            "date": data.get("date"),
            "completedAt": data.get("completedAt"),
            "createdAt": data.get("createdAt") or datetime.utcnow().isoformat(),
        }
        collection = self.get_relaxation_collection()
        if collection is not None:
            record["_id"] = str(uuid4())
            record["id"] = record["_id"]
            collection.insert_one(record)
            return record

        if not hasattr(self, "memory_relaxation_sessions"):
            self.memory_relaxation_sessions = {}
        entries = self.memory_relaxation_sessions.setdefault(user_id, [])
        record["_id"] = str(uuid4())
        record["id"] = record["_id"]
        entries.append(record)
        return record

    def get_relaxation_sessions_by_user_id(self, user_id):
        collection = self.get_relaxation_collection()
        if collection is not None:
            items = list(collection.find({"userId": user_id, "completed": True}).sort("date", 1))
            return [{
                "id": item.get("id") or str(item.get("_id")),
                "userId": item.get("userId"),
                "sessionType": item.get("sessionType"),
                "durationMinutes": item.get("durationMinutes"),
                "completed": item.get("completed", False),
                "date": item.get("date"),
                "completedAt": item.get("completedAt"),
                "createdAt": item.get("createdAt"),
            } for item in items]

        if not hasattr(self, "memory_relaxation_sessions"):
            self.memory_relaxation_sessions = {}
        items = self.memory_relaxation_sessions.get(user_id, [])
        return [{
            "id": item.get("id") or str(item.get("_id")),
            "userId": item.get("userId"),
            "sessionType": item.get("sessionType"),
            "durationMinutes": item.get("durationMinutes"),
            "completed": item.get("completed", False),
            "date": item.get("date"),
            "completedAt": item.get("completedAt"),
            "createdAt": item.get("createdAt"),
        } for item in sorted((entry for entry in items if entry.get("completed")), key=lambda entry: entry.get("date", ""))]

    @staticmethod
    def _serialize_tracking_record(record):
        if not record:
            return None
        return {
            key: value
            for key, value in {
                **record,
                "id": record.get("id") or str(record.get("_id")),
            }.items()
            if key != "_id"
        }

    def _create_tracking_record(self, collection, memory_name, user_id, data):
        now = datetime.utcnow().isoformat()
        record = {
            **data,
            "id": str(uuid4()),
            "userId": user_id,
            "createdAt": now,
            "updatedAt": now,
        }
        if collection is not None:
            collection.insert_one(record)
        else:
            records = getattr(self, memory_name, None)
            if records is None:
                records = {}
                setattr(self, memory_name, records)
            records.setdefault(user_id, []).append(record)
        return self._serialize_tracking_record(record)

    def _get_tracking_records(self, collection, memory_name, user_id, sort_key):
        if collection is not None:
            records = list(collection.find({"userId": user_id}).sort(sort_key, 1))
        else:
            records = getattr(self, memory_name, {}).get(user_id, [])
            records = sorted(records, key=lambda record: record.get(sort_key) or "")
        return [self._serialize_tracking_record(record) for record in records]

    def _update_tracking_record(self, collection, memory_name, user_id, record_id, data):
        changes = {**data, "updatedAt": datetime.utcnow().isoformat()}
        if collection is not None:
            result = collection.update_one(
                {"userId": user_id, "id": record_id},
                {"$set": changes},
            )
            if not result.matched_count:
                return None
            return self._serialize_tracking_record(
                collection.find_one({"userId": user_id, "id": record_id})
            )

        for record in getattr(self, memory_name, {}).get(user_id, []):
            if record.get("id") == record_id:
                record.update(changes)
                return self._serialize_tracking_record(record)
        return None

    def _delete_tracking_record(self, collection, memory_name, user_id, record_id):
        if collection is not None:
            result = collection.delete_one({"userId": user_id, "id": record_id})
            return result.deleted_count > 0

        records = getattr(self, memory_name, {}).get(user_id, [])
        remaining = [record for record in records if record.get("id") != record_id]
        if len(records) == len(remaining):
            return False
        getattr(self, memory_name)[user_id] = remaining
        return True

    def create_menstrual_record(self, user_id, data):
        return self._create_tracking_record(
            self.get_menstrual_collection(), "memory_menstrual_records", user_id, data
        )

    def get_menstrual_records_by_user_id(self, user_id):
        return self._get_tracking_records(
            self.get_menstrual_collection(), "memory_menstrual_records", user_id, "startDate"
        )

    def update_menstrual_record(self, user_id, record_id, data):
        return self._update_tracking_record(
            self.get_menstrual_collection(), "memory_menstrual_records", user_id, record_id, data
        )

    def delete_menstrual_record(self, user_id, record_id):
        return self._delete_tracking_record(
            self.get_menstrual_collection(), "memory_menstrual_records", user_id, record_id
        )

    def create_symptom_log(self, user_id, data):
        return self._create_tracking_record(
            self.get_symptom_collection(), "memory_symptom_logs", user_id, data
        )

    def get_symptom_logs_by_user_id(self, user_id):
        return self._get_tracking_records(
            self.get_symptom_collection(), "memory_symptom_logs", user_id, "date"
        )

    def update_symptom_log(self, user_id, record_id, data):
        return self._update_tracking_record(
            self.get_symptom_collection(), "memory_symptom_logs", user_id, record_id, data
        )

    def delete_symptom_log(self, user_id, record_id):
        return self._delete_tracking_record(
            self.get_symptom_collection(), "memory_symptom_logs", user_id, record_id
        )

    def create_goal(self, user_id, data):
        return self._create_tracking_record(
            self.get_goals_collection(), "memory_goals", user_id, data
        )

    def get_goals_by_user_id(self, user_id):
        return self._get_tracking_records(
            self.get_goals_collection(), "memory_goals", user_id, "createdAt"
        )

    def get_goal_by_id(self, user_id, goal_id):
        collection = self.get_goals_collection()
        if collection is not None:
            record = collection.find_one({"userId": user_id, "id": goal_id})
        else:
            record = next(
                (
                    item for item in getattr(self, "memory_goals", {}).get(user_id, [])
                    if item.get("id") == goal_id
                ),
                None,
            )
        return self._serialize_tracking_record(record)

    def update_goal(self, user_id, goal_id, data):
        return self._update_tracking_record(
            self.get_goals_collection(), "memory_goals", user_id, goal_id, data
        )

    def delete_goal(self, user_id, goal_id):
        return self._delete_tracking_record(
            self.get_goals_collection(), "memory_goals", user_id, goal_id
        )

    def create_adaptive_plan(self, user_id, data):
        return self._create_tracking_record(
            self.get_adaptive_plans_collection(), "memory_adaptive_plans", user_id, data
        )

    def get_adaptive_plans_by_user_id(self, user_id, limit=50):
        collection = self.get_adaptive_plans_collection()
        if collection is not None:
            records = list(
                collection.find({"userId": user_id}).sort("createdAt", -1).limit(limit)
            )
            return [self._serialize_tracking_record(record) for record in records]
        records = getattr(self, "memory_adaptive_plans", {}).get(user_id, [])
        records = sorted(records, key=lambda record: record.get("createdAt", ""), reverse=True)
        return [self._serialize_tracking_record(record) for record in records[:limit]]

    def create_recommendation_feedback(self, user_id, data):
        return self._create_tracking_record(
            self.get_recommendation_feedback_collection(),
            "memory_recommendation_feedback",
            user_id,
            data,
        )

    def get_recommendation_feedback_by_user_id(self, user_id):
        return self._get_tracking_records(
            self.get_recommendation_feedback_collection(),
            "memory_recommendation_feedback",
            user_id,
            "createdAt",
        )

    def save_activity_log(self, user_id, data):
        return self._create_tracking_record(
            self.get_activity_collection(), "memory_activity_logs", user_id, data
        )

    def get_activity_logs_by_user_id(self, user_id):
        return self._get_tracking_records(
            self.get_activity_collection(), "memory_activity_logs", user_id, "date"
        )

    def delete_activity_log(self, user_id, record_id):
        return self._delete_tracking_record(
            self.get_activity_collection(), "memory_activity_logs", user_id, record_id
        )

    def save_meal_log(self, user_id, data):
        return self._create_tracking_record(
            self.get_meal_collection(), "memory_meal_logs", user_id, data
        )

    def get_meal_logs_by_user_id(self, user_id, date_str=None):
        records = self._get_tracking_records(
            self.get_meal_collection(), "memory_meal_logs", user_id, "date"
        )
        if date_str:
            return [r for r in records if r.get("date") == date_str]
        return records

    def update_meal_log(self, user_id, record_id, data):
        return self._update_tracking_record(
            self.get_meal_collection(), "memory_meal_logs", user_id, record_id, data
        )

    def delete_meal_log(self, user_id, record_id):
        return self._delete_tracking_record(
            self.get_meal_collection(), "memory_meal_logs", user_id, record_id
        )

    def save_water_log(self, user_id, date_str, glasses):
        collection = self.get_water_collection()
        now = datetime.utcnow().isoformat()
        if collection is not None:
            existing = collection.find_one({"userId": user_id, "date": date_str})
            if existing:
                collection.update_one(
                    {"userId": user_id, "date": date_str},
                    {"$set": {"glasses": glasses, "updatedAt": now}},
                )
                return self._serialize_tracking_record(
                    collection.find_one({"userId": user_id, "date": date_str})
                )
            record_id = str(uuid4())
            doc = {
                "_id": record_id,
                "id": record_id,
                "userId": user_id,
                "date": date_str,
                "glasses": glasses,
                "createdAt": now,
                "updatedAt": now,
            }
            collection.insert_one(doc)
            return self._serialize_tracking_record(doc)
        if not hasattr(self, "memory_water_logs"):
            self.memory_water_logs = {}
        user_water = self.memory_water_logs.setdefault(user_id, {})
        user_water[date_str] = {"date": date_str, "glasses": glasses, "updatedAt": now}
        return user_water[date_str]

    def get_water_log(self, user_id, date_str):
        collection = self.get_water_collection()
        if collection is not None:
            doc = collection.find_one({"userId": user_id, "date": date_str})
            return self._serialize_tracking_record(doc) if doc else {"date": date_str, "glasses": 0}
        user_water = getattr(self, "memory_water_logs", {}).get(user_id, {})
        return user_water.get(date_str, {"date": date_str, "glasses": 0})


user_store = UserStore()
