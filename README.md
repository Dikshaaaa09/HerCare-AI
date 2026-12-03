# HerCare AI

HerCare AI is a preventive wellness platform for women, with profile setup, risk assessment, personalized nutrition and lifestyle guidance, and sleep, stress, and relaxation tools.

## Stack

- Frontend: React + Vite + JavaScript
- Backend: Flask + Flask-CORS
- Database: MongoDB-compatible storage with configurable environment variables
- Authentication: JWT + bcrypt

## Project structure

- `frontend/` — React app
- `backend/` — Flask API

## Running the app

### First-time setup

```bash
python -m venv .venv
.\.venv\Scripts\python -m pip install -r backend\requirements.txt
cd frontend
npm install
```

If the virtual environment or frontend dependencies are already installed, skip their setup commands.

### Start frontend and backend together

```bash
cd frontend
npm run dev:all
```

This starts the Flask API on `http://localhost:5000` and prints the Vite app's actual origin in the same terminal (typically `http://localhost:5173`). Frontend `/api` requests are proxied to Flask. Press `Ctrl+C` to stop both.

To start them separately, use two terminals from the project root:

```powershell
# Terminal 1: Flask backend
.\.venv\Scripts\python.exe backend\app.py

# Terminal 2: Vite frontend
cd frontend
npm run dev
```

Run the focused backend regression tests from `backend\` with:

```powershell
..\.venv\Scripts\python.exe -m unittest discover -s tests -v
```

### Environment variables

Configure `backend\.env` from `backend\.env.example` as needed. Replace the JWT placeholder with a unique secret before production deployment. MongoDB is required for registration, authentication, profiles, and wellness records. If MongoDB is unavailable, `/api/health` returns HTTP 503 and data API requests return an explicit error; the backend does not report in-memory data as persisted.

The frontend uses the existing `VITE_API_BASE_URL` setting when set, for example `http://localhost:5000`. Leave it unset for local development to use Vite's `/api` proxy to Flask. The Vite server may select a different port if the configured one is occupied; use the origin printed by Vite.

## Features included

- Premium landing page with sections for Home, How It Works, Features, and About
- Registration and login flows with validation and JWT-based auth
- Protected profile setup with 4-step form and BMI calculation
- Profile save APIs backed by MongoDB
- Risk assessment flow with an explicit unavailable state when no model artifact is configured; profile-based nutrition/lifestyle guidance and a preventive plan
- Sleep and stress tracking with date filters, editable records, and historical summaries
- Period and symptom tracking with record history, filters, and descriptive summaries
- Health timeline combining recorded sleep, stress, relaxation, period, and symptom events
- Guided breathing, meditation, mindfulness, and bedtime relaxation sessions; completed sessions only are saved
- Progress summaries for saved sleep, stress, relaxation, period, symptom, and goal records over 7, 30, or 90 days
- User-managed goals with server-calculated progress for supported tracking categories
- On-demand, explainable adaptive recommendations with user-scoped feedback and adaptation history

Tracking and relaxation records are private to the authenticated user. Menstrual, symptom, sleep, and stress summaries describe saved observations only; they do not predict cycles, diagnose conditions, or establish health outcomes.
- Responsive design for desktop and mobile

Progress and goal screens only use records already saved to MongoDB. Activity and nutrition goals can be created, but progress for those categories remains unavailable until corresponding logging modules exist. Adaptive recommendations use transparent rules, recorded tracking patterns, profile preferences, active goals, and saved feedback; they are generated only when requested and are not medical advice or a claim of continuous learning.

Protected Phase 4 pages are available at `/progress`, `/goals`, `/goals/new`, `/adaptive-plan`, and `/adaptation-history`. Individual goals are edited at `/goals/:id`.

## Demonstration limitations

- MongoDB is required for account registration/login and all persisted records. If it is unavailable, protected API operations return an explicit HTTP 503; the in-memory storage fallback is not used for API requests.
- The risk model artifact `backend\ml\model.pkl` is not present in this checkout. Risk assessment therefore reports unavailable and does not generate a score. `backend\ml\train_model.py` is a training-workflow placeholder, not a completed training pipeline.
- Explainable AI currently has no API route or model-backed feature contribution method. `backend\ml\explain.py` is an unavailable-state placeholder.
- Nutrition and lifestyle guidance are generated from bundled rules/catalog data and profile preferences. There are no saved meal, nutrition-feedback, or lifestyle-activity logging APIs. The bundled catalog contains nutrient values but does not document their source; verify those values before using them as authoritative nutrition information.
- Goal progress for nutrition and activity is unavailable until matching logging modules exist. Adaptive recommendations are rules-based and generated on request.
