# Smart Prescription Management Platform

A role-based healthcare workflow prototype for patients, doctors, pharmacies, and administrators. It combines prescription document storage and AI-assisted extraction with patient verification, medication schedules, reminders, consultations, and pharmacy orders.

> **Medical safety:** This application is not a diagnostic or prescribing tool. AI output is informational and must be reviewed by a patient and qualified healthcare professional. It must not replace clinical judgment or written prescriber instructions.

## Current status

- **Phases 1–11:** Core workflows are implemented, including authentication/RBAC, prescription uploads and analysis, patient verification and explanations, medication schedules/adherence, doctor consultations, and pharmacy ordering.
- **Phase 12:** Integration and quality work is in progress. Automated backend and AI-service tests and the frontend build pass; production deployment and real external-provider workflows have not been verified.
- **Known unfinished screens:** Admin Users, Admin Patients, Admin Analytics, and Admin Issues still show “Coming Soon.” Do not treat them as working user-management, analytics, or issue-reporting tools.
- SMTP and Twilio use safe mock providers when credentials are not configured. No real email/SMS delivery, production hosting, or MongoDB-backed end-to-end workflow is claimed as tested.

See the [role guide](docs/USER-GUIDE.md), [API reference](docs/API_REFERENCE.md), [architecture](docs/architecture.md), [deployment and recovery guide](docs/DEPLOYMENT.md), and [manual verification checklist](docs/MANUAL-TESTING.md).

## Architecture

| Service | Directory | Development URL | Responsibility |
|---|---|---|---|
| React + Vite | `client/` | `http://localhost:5173` | Role-based web interface |
| Express + MongoDB | `server/` | `http://localhost:4000` | Authentication, authorization, business rules, persistence, and AI gateway |
| FastAPI | `ai-service/` | `http://localhost:8000` | Prescription analysis, explanations, and voice-assistant responses |
| MongoDB | external/local | configured by `MONGODB_URI` | Application records and workflow state |

The browser calls the versioned Express API. Express calls FastAPI for AI operations; the browser does not call FastAPI directly. See [architecture.md](docs/architecture.md) for data flow and security boundaries.

## Requirements

- Node.js `^20.19.0` or `>=22.12.0` and npm (required by the current Vite toolchain)
- Python 3.12 recommended for the AI service
- MongoDB reachable by the backend (required for registration and application workflows)
- Git

MongoDB being offline does not necessarily stop the backend process, but registration and other database-backed features will fail. A responding health endpoint alone does not mean the database is ready.

## Local setup (PowerShell)

The runnable application is in the `prescription-management-platform\` subfolder. After cloning, enter that folder, then run each service in its own terminal from there:

```powershell
Set-Location .\prescription-management-platform
```

### 1. Backend

```powershell
Set-Location .\server
npm install
Copy-Item .env.example .env
```

Edit `server\.env`: set `MONGODB_URI` to your MongoDB connection string and `CLIENT_ORIGIN=http://localhost:5173`. For a local MongoDB instance, an example URI is `mongodb://127.0.0.1:27017/smart_prescription`. For MongoDB Atlas, use the connection URI from your cluster and allow this machine's network address.

Configure long random `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` values. For local development, generate a different secret for each value:

```powershell
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

Start the API:

```powershell
npm run dev
```

The API listens on port `4000` by default.

### 2. Frontend

In another terminal:

```powershell
Set-Location .\client
npm install
Copy-Item .env.example .env
npm run dev
```

Open `http://localhost:5173`. The default `VITE_API_BASE_URL` is `http://localhost:4000/api/v1`.

### 3. AI service

In another terminal:

```powershell
Set-Location .\ai-service
python -m venv venv
.\venv\Scripts\python.exe -m pip install -r requirements.txt
Copy-Item .env.example .env
.\venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

The rule-based provider can run without an external AI key. Configure `GEMINI_API_KEY` only if you intend to use Gemini; review the data-handling implications in the [deployment guide](docs/DEPLOYMENT.md).

### Create the first admin

Set `ADMIN_NAME`, `ADMIN_EMAIL`, and a strong `ADMIN_PASSWORD` (at least 8 characters) in `server\.env`, then, from the project directory, run:

```powershell
Set-Location .\server
npm run seed:admin
```

The seed script requires a working MongoDB connection and does not print the password. Remove or unset the seed credentials after use.

## Health checks

- Backend and database status: `http://localhost:4000/api/v1/health`
- Backend-to-AI connectivity: `http://localhost:4000/api/v1/ai/health`
- AI service: `http://localhost:8000/health`
- Interactive AI API documentation: `http://localhost:8000/docs`

Confirm `database.status` is `connected` in the backend health response before testing registration. The health endpoint can return HTTP 200 while reporting a disconnected database.

## Tests and checks

```powershell
# Backend
Set-Location .\server
npm test

# AI service
Set-Location ..\ai-service
.\venv\Scripts\python.exe -m pytest -q

# Frontend
Set-Location ..\client
npm run build
npm run lint
```

The frontend lint command currently reports existing warnings; a successful exit does not mean the warnings have been eliminated. The production build may report a large JavaScript chunk warning.

## Configuration

See the committed examples for available settings:

- `server/.env.example` — MongoDB, JWT secrets, CORS origin, AI URL, storage, notifications, and admin seeding
- `client/.env.example` — API base URL
- `ai-service/.env.example` — provider, OCR, upload limits, origins, and timeout

Never commit `.env` files, API keys, real patient data, or production credentials.

## Scope and limitations

- The four admin screens listed above are placeholders; there is no corresponding implemented admin user/patient/analytics/issue-management workflow.
- Email/SMS provider delivery, Gemini account behavior, Cloudinary production storage, scheduled production operation, backup restoration, and deployment hardening still require environment-specific testing.
- The project does not include Docker/Compose deployment files.
- This repository is a software prototype, not a medical device or a compliance certification.
