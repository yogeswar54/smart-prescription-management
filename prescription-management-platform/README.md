# 🏥 AI-Powered Multilingual Prescription Intelligence and Smart Medication Management Platform

![Phase](https://img.shields.io/badge/Phase-11%20Complete-brightgreen)
![Node](https://img.shields.io/badge/Node.js-18%2B-green)
![Python](https://img.shields.io/badge/Python-3.12-blue)
![React](https://img.shields.io/badge/React-18-61DAFB)
![FastAPI](https://img.shields.io/badge/FastAPI-0.115-009688)
![MongoDB](https://img.shields.io/badge/MongoDB-7.x-47A248)
![License](https://img.shields.io/badge/License-MIT-yellow)

---

## 📋 Project Overview

The **AI-Powered Multilingual Prescription Intelligence and Smart Medication Management Platform** is a full-stack healthcare web application designed to bridge the gap between doctors, patients, and pharmacies in multilingual, underserved, and semi-urban communities across India and similar regions.

The platform uses artificial intelligence to help patients **understand** their prescriptions in their native language, assists pharmacies in **verifying** and **fulfilling** orders accurately, and gives healthcare administrators a centralised view of prescription activity — all while strictly respecting the authority of licensed medical professionals.

> ⚠️ **Medical Disclaimer:** This platform NEVER diagnoses, prescribes, or modifies a doctor's prescription. All AI analysis is for informational and administrative assistance only. All medical decisions remain exclusively with licensed healthcare professionals.

---

## 🔍 Problem Statement

Patients in India and many developing countries face critical challenges around prescription management:

- **Language barriers:** Prescriptions are written in English while patients speak regional languages (Hindi, Tamil, Telugu, Bengali, Marathi, etc.). Patients cannot understand drug names, dosages, or instructions.
- **Illegible handwriting:** Handwritten prescriptions are difficult for patients and even pharmacists to read accurately, leading to dispensing errors.
- **Medication non-adherence:** Without clear understanding of their medication schedule, patients miss doses or stop treatment prematurely.
- **Drug interaction risks:** Patients on multiple medications from different doctors have no mechanism to check for interactions.
- **Lack of digital records:** Prescriptions are on paper, easily lost, with no searchable history for patients or physicians.
- **Guardian blind spots:** Elderly or chronically ill patients whose medications are managed by family members have no structured alert system for caregivers.

This platform addresses each of these problems through an AI-assisted, role-based digital prescription management system.

---

## 🎯 Project Objectives

- **Digitise prescription records** for patients, pharmacists, and administrators in a secure, role-based system.
- **Apply AI/OCR** to extract structured data (drug names, dosages, frequency, instructions) from handwritten or printed prescription images.
- **Translate prescription summaries** into major Indian regional languages using state-of-the-art multilingual NLP models.
- **Flag potential drug interactions** and dosage anomalies for pharmacist review — without overriding or modifying any doctor's prescription.
- **Streamline pharmacy order fulfilment** by connecting verified digital prescriptions with pharmacy inventory systems.
- **Empower patient caregivers and guardians** with structured medication reminders and alerts for dependent patients.

---

## ✨ Features

### Planned Platform Features (Full Roadmap)

#### 👤 Patient Features
- Secure patient registration and login
- Upload prescription images (handwritten or printed)
- View extracted, structured prescription data
- Read prescription summaries in their preferred regional language
- Medication schedule and reminder management
- Complete prescription history with search and filter
- Download/share digital prescriptions

#### 💊 Pharmacy Features
- Pharmacist account with role-based access
- Incoming prescription queue management
- Prescription verification workflow
- Order creation and fulfilment tracking
- Drug interaction alerts on the pharmacist's review screen
- Inventory integration hooks (Phase 5)

#### 🛡️ Admin Features
- System health and usage dashboard
- User management (patients, pharmacists)
- Audit log access
- Platform analytics

#### 🤖 AI & Intelligence Features
- OCR extraction from prescription images (Tesseract / EasyOCR)
- NLP-based drug name normalisation and dosage parsing
- Drug interaction detection
- Multilingual translation of prescription summaries (10+ Indian languages)
- Handwriting recognition for doctor's notes

#### 🔔 Guardian & Notification Features
- Guardian/caregiver account linking
- Medication adherence alerts via SMS/push notification
- Missed-dose alerts for dependent patients
- Scheduled reminder system

---

## 🛠️ Technology Stack

| Layer | Technology | Version | Purpose |
|-------|-----------|---------|---------|
| **Frontend** | React | 18 | UI component framework |
| **Frontend** | Vite | 6 | Build tool, dev server, HMR |
| **Frontend** | Tailwind CSS | v4 | Utility-first styling |
| **Frontend** | React Router | v6 | Client-side routing |
| **Frontend** | Axios | latest | HTTP client |
| **Backend** | Node.js | 18+ | JavaScript runtime |
| **Backend** | Express | 5 | REST API framework |
| **Backend** | Mongoose | 8 | MongoDB ODM |
| **Backend** | dotenv | latest | Environment variable loading |
| **Backend** | cors | latest | Cross-origin resource sharing |
| **Backend** | nodemon | latest (dev) | Auto-restart on file change |
| **AI Service** | Python | 3.12 | ML/AI runtime |
| **AI Service** | FastAPI | 0.115 | Async REST API framework |
| **AI Service** | Uvicorn | latest | ASGI server |
| **AI Service** | Pydantic | v2 | Data validation and serialisation |
| **Database** | MongoDB | 7.x | Document database for prescriptions and users |

---

## 🏗️ System Architecture

```
┌───────────────────────────────────────────────────────────────┐
│                       USER BROWSER                            │
│              React + Vite  ·  Port 5173                       │
│   Landing Page · Patient Dashboard · Pharmacy · Admin         │
└───────────────────────────┬───────────────────────────────────┘
                            │  REST / JSON  (Axios)
                            ▼
┌───────────────────────────────────────────────────────────────┐
│               EXPRESS API  (Node.js)  ·  Port 5000            │
│  /api/v1/health   /api/v1/ai-status   /api/v1/prescriptions   │
│         Business logic · Validation · Auth (Phase 2)          │
└──────────────────┬────────────────────────┬───────────────────┘
                   │  Mongoose ODM           │  HTTP / axios
                   ▼                        ▼
     ┌─────────────────────┐   ┌────────────────────────────────┐
     │      MongoDB        │   │  FastAPI AI Service  ·  :8000  │
     │    Port 27017       │   │  /health  /api/v1/analyze      │
     │  prescriptions      │   │  OCR · NLP · Translation       │
     │  users · orders     │   │  (Phase 3 / 4)                 │
     └─────────────────────┘   └────────────────────────────────┘
```

**Data flow for prescription analysis (Phase 3+):**
1. Patient uploads image → React → `POST /api/v1/prescriptions`
2. Express validates + stores image reference in MongoDB
3. Express calls `POST http://localhost:8000/api/v1/analyze` with image
4. FastAPI returns structured data (drugs, dosages, instructions)
5. Express enriches result, checks drug interactions, saves to MongoDB
6. Express returns final JSON to React
7. React renders prescription summary in patient's chosen language

---

## 📁 Project Directory Structure

```
prescription-management-platform/
│
├── .gitignore                  ← Root gitignore (covers all three services)
├── README.md                   ← This file
│
├── docs/
│   └── architecture.md         ← Detailed system architecture document
│
├── client/                     ← React frontend (Vite)
│   ├── public/
│   ├── src/
│   │   ├── context/
│   │   │   └── AppContext.jsx  ← Global state (health status, language, user)
│   │   ├── layouts/
│   │   │   └── MainLayout.jsx  ← Navbar + footer shell
│   │   ├── pages/
│   │   │   ├── LandingPage.jsx
│   │   │   ├── PatientDashboard.jsx
│   │   │   ├── PharmacyDashboard.jsx
│   │   │   ├── AdminDashboard.jsx
│   │   │   └── NotFound.jsx
│   │   ├── App.jsx             ← Route definitions
│   │   ├── main.jsx            ← React DOM entry
│   │   └── index.css           ← Tailwind CSS import
│   ├── index.html
│   ├── vite.config.js
│   ├── package.json
│   └── .env.example
│
├── server/                     ← Express backend (Node.js)
│   ├── config/
│   │   └── db.js               ← Mongoose connection
│   ├── routes/
│   │   └── health.js           ← /api/v1/health, /api/v1/ai-status
│   ├── middleware/
│   │   └── errorHandler.js     ← Global error middleware
│   ├── server.js               ← Express entry point
│   ├── package.json
│   └── .env.example
│
└── ai-service/                 ← FastAPI AI service (Python)
    ├── app/
    │   ├── routers/
    │   │   └── health.py       ← /health, /api/v1/health
    │   ├── models/
    │   │   └── schemas.py      ← Pydantic response models
    │   └── main.py             ← FastAPI app entry
    ├── requirements.txt
    └── .env.example
```

---

## 📦 Prerequisites

Before running this project, ensure you have:

| Tool | Version | Download |
|------|---------|----------|
| **Node.js** | 18.x or higher | [nodejs.org](https://nodejs.org) |
| **npm** | 9.x or higher (bundled with Node.js) | — |
| **Python** | 3.12 | [python.org](https://python.org) |
| **pip** | 23+ (bundled with Python 3.12) | — |
| **MongoDB** | 7.x (optional for Phase 1) | [mongodb.com](https://mongodb.com/try/download/community) |
| **Git** | 2.x+ | [git-scm.com](https://git-scm.com) |

> 📝 **MongoDB is optional for Phase 1.** The backend will start and function normally without a running MongoDB instance. The `/api/v1/health` endpoint will accurately report the database connection status as `disconnected` rather than crashing.

> 📝 **The AI service is optional for Phase 1.** If `ai-service` is not running, the backend reports `ai_service: "unavailable"` on the `/api/v1/ai-status` endpoint. All other features continue to work.

---

## 🚀 Installation

### Step 1 — Clone the repository

```bash
git clone https://github.com/your-org/prescription-management-platform.git
cd prescription-management-platform
```

### Step 2 — Set up the Backend (Express)

```bash
cd server
npm install
cp .env.example .env
# Edit .env with your MongoDB URI and other settings
```

### Step 3 — Set up the Frontend (React)

```bash
cd ../client
npm install
cp .env.example .env
# Edit .env if you need a custom API base URL
```

### Step 4 — Set up the AI Service (Python)

```bash
cd ../ai-service

# Create a virtual environment
python -m venv venv

# Activate it (Windows)
venv\Scripts\activate

# Activate it (macOS/Linux)
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt

cp .env.example .env
```

---

## ⚙️ Environment Variable Configuration

### server/.env

```env
PORT=5000
MONGO_URI=mongodb://localhost:27017/prescription_db
AI_SERVICE_URL=http://localhost:8000
FRONTEND_URL=http://localhost:5173
NODE_ENV=development
```

| Variable | Description | Default |
|----------|-------------|---------|
| `PORT` | Port the Express server listens on | `5000` |
| `MONGO_URI` | Full MongoDB connection string | `mongodb://localhost:27017/prescription_db` |
| `AI_SERVICE_URL` | Base URL of the FastAPI AI service | `http://localhost:8000` |
| `FRONTEND_URL` | React app origin (used for CORS whitelist) | `http://localhost:5173` |
| `NODE_ENV` | Environment mode (`development` / `production`) | `development` |

### client/.env (optional)

```env
VITE_API_BASE_URL=http://localhost:5000
```

| Variable | Description | Default |
|----------|-------------|---------|
| `VITE_API_BASE_URL` | Express backend base URL used by Axios | `http://localhost:5000` |

> ⚠️ All `.env` files are excluded from version control via `.gitignore`. Only `.env.example` files are committed.

---

## ▶️ Running the Application

Open **three separate terminal windows** in the project root.

### Terminal 1 — Run the Backend

```bash
cd server
npm run dev
```

Expected output:
```
[server] Server running on port 5000
[db] MongoDB connected: localhost
[server] AI service available at http://localhost:8000
```

If MongoDB is not running:
```
[server] Server running on port 5000
[db] MongoDB connection error: connect ECONNREFUSED — running without database
```

### Terminal 2 — Run the Frontend

```bash
cd client
npm run dev
```

Expected output:
```
  VITE v6.x.x  ready in xxx ms

  ➜  Local:   http://localhost:5173/
  ➜  Network: use --host to expose
```

Open [http://localhost:5173](http://localhost:5173) in your browser.

### Terminal 3 — Run the AI Service (Optional for Phase 1)

```bash
cd ai-service

# Activate virtual environment first
venv\Scripts\activate          # Windows
# source venv/bin/activate    # macOS/Linux

uvicorn app.main:app --reload --port 8000
```

Expected output:
```
INFO:     Started server process [xxxx]
INFO:     Waiting for application startup.
INFO:     Application startup complete.
INFO:     Uvicorn running on http://0.0.0.0:8000 (Press CTRL+C to quit)
```

---

## 🔗 Health-Check API Endpoints

Use these endpoints to verify all services are running correctly.

### Express Backend (Port 5000)

| Endpoint | Method | Description | Example Response |
|----------|--------|-------------|-----------------|
| `/api/v1/health` | GET | Full system health check | `{"status":"ok","service":"prescription-management-api","version":"1.0.0","environment":"development","database":{"status":"connected","host":"localhost","name":"prescription_db"},"uptime":42.3}` |
| `/api/v1/ai-status` | GET | AI service availability | `{"status":"ok","ai_service":{"available":true,"url":"http://localhost:8000","response_time_ms":12}}` |

#### Example: Check backend health

```bash
curl http://localhost:5000/api/v1/health
```

```json
{
  "status": "ok",
  "service": "prescription-management-api",
  "version": "1.0.0",
  "environment": "development",
  "database": {
    "status": "connected",
    "host": "localhost",
    "name": "prescription_db"
  },
  "uptime": 42.3
}
```

#### Example: Check AI service via backend proxy

```bash
curl http://localhost:5000/api/v1/ai-status
```

```json
{
  "status": "ok",
  "ai_service": {
    "available": true,
    "url": "http://localhost:8000",
    "response_time_ms": 12
  }
}
```

If AI service is not running:
```json
{
  "status": "ok",
  "ai_service": {
    "available": false,
    "url": "http://localhost:8000",
    "error": "ECONNREFUSED"
  }
}
```

### FastAPI AI Service (Port 8000)

| Endpoint | Method | Description | Example Response |
|----------|--------|-------------|-----------------|
| `/health` | GET | AI service liveness check | `{"status":"ok","service":"prescription-ai-service","version":"1.0.0"}` |
| `/api/v1/health` | GET | Detailed AI service health | `{"status":"ok","service":"prescription-ai-service","version":"1.0.0","models_loaded":false,"phase":"1"}` |

#### Example: Check AI service directly

```bash
curl http://localhost:8000/health
```

```json
{
  "status": "ok",
  "service": "prescription-ai-service",
  "version": "1.0.0"
}
```

---

## 📊 Current Implementation Status

### ✅ Phases 1–6 — Foundation through Multilingual Explanation (Complete)

#### Phase 1–4: Foundation, Auth, Dashboards & Document Storage

| Component | Status | Details |
|-----------|--------|---------|
| React frontend scaffolded | ✅ Done | Vite + React 19 + Tailwind CSS v4 |
| Reusable Dashboard Layout | ✅ Done | Unified Sidebar, Topbar, Mobile Drawer, Breadcrumbs |
| Reusable Common UI System | ✅ Done | StatCard, EmptyState, LoadingState, ErrorState, PageHeader, ComingSoon |
| Patient Dashboard Suite | ✅ Done | Overview, My Prescriptions, Schedule, History, Orders, Voice, Guardian, Profile |
| Pharmacy Dashboard Suite | ✅ Done | Overview, Requests, Orders, Availability, Delivery, Profile |
| Admin Dashboard Suite | ✅ Done | Overview, Users, Patients, Pharmacies (with approvals), Orders, Issues, Analytics, Profile |
| Route Guards & RBAC | ✅ Done | ProtectedRoute, RoleBasedRoute, PendingApproval, Suspended, Unauthorized |
| Express REST API & Endpoints | ✅ Done | Versioned under `/api/v1/`, health & proxy endpoints |
| User Authentication (JWT) | ✅ Done | Register (patient/pharmacy), login, refresh, logout |
| Role-Based Access Control | ✅ Done | PATIENT, PHARMACY, ADMIN role enforcement |
| Prescription Document Upload | ✅ Done | Drag-and-drop, image preview, progress bar (`/patient/prescriptions/upload`) |
| Prescription Secure File Storage | ✅ Done | Pluggable local private disk storage + Cloudinary adapter |
| File Signature & Magic-Byte Validation | ✅ Done | PDF, JPG, PNG, WEBP magic byte validation & 10MB size limit |
| Private File Streaming & Retrieval | ✅ Done | Authenticated streaming `GET /api/v1/patient/prescriptions/:id/file` |
| In-Browser Document Viewer | ✅ Done | Secure blob-based viewer for images & PDFs (`/patient/prescriptions/:id`) |
| FastAPI AI service | ✅ Done | Port 8000, health & liveness endpoints |
| Root .gitignore & docs | ✅ Done | Comprehensive documentation & architecture |

#### Phase 5: OCR & AI-Based Prescription Intelligence

| Component | Status | Details |
|-----------|--------|---------|
| Prescription OCR Pipeline | ✅ Done | OpenCV preprocessing → Tesseract/Gemini Vision OCR → structured text |
| AI Clinical Extraction | ✅ Done | Gemini API + Rule-Based fallback; extracts doctor, clinic, medicines, dosages |
| Uncertainty Tracking | ✅ Done | Per-field status: `EXTRACTED`, `UNCLEAR`, `NOT_FOUND`, `NEEDS_REVIEW` |
| Confidence Scoring | ✅ Done | 0.0–1.0 OCR confidence; auto-flags REVIEW_REQUIRED below 60% |
| PrescriptionAnalysis UI | ✅ Done | Side-by-side document viewer + structured extraction display |
| AI Service Tests | ✅ Done | 13 pytest tests covering OCR, extraction, and confidence pipeline |

#### Phase 6: Prescription Verification & Multilingual Explanation

| Component | Status | Details |
|-----------|--------|---------|
| Field-Level Patient Verification | ✅ Done | Per-field: CONFIRMED / CORRECTED / UNCLEAR / REQUIRES_DOCTOR_CLARIFICATION |
| Original Value Preservation | ✅ Done | AI `originalValue` immutable; patient corrections stored in `correctedValue` |
| Verification State Machine | ✅ Done | NOT_STARTED → IN_PROGRESS → VERIFIED_BY_PATIENT / NEEDS_CLARIFICATION |
| `PrescriptionVerification` Model | ✅ Done | Per-medicine field review with audit trail and version counter |
| `PrescriptionExplanation` Model | ✅ Done | Cached by `{prescription, language, verificationVersion}` |
| Multilingual Explanation Engine | ✅ Done | Rule-based (deterministic) + Gemini API provider for 6 Indian languages |
| Supported Languages | ✅ Done | English, Telugu (te), Hindi (hi), Tamil (ta), Kannada (kn), Malayalam (ml) |
| Medicine Name Safety | ✅ Done | Drug names, strengths & dosage quantities NEVER translated in any language |
| LanguageContext & Translations | ✅ Done | Custom lightweight i18n context (no external i18n library required) |
| PrescriptionVerification Page | ✅ Done | `/patient/prescriptions/:id/verify` — side-by-side viewer + review panel |
| PrescriptionExplanation Page | ✅ Done | `/patient/prescriptions/:id/explanation` — 6-language cards with disclaimers |
| Phase 6 API Routes | ✅ Done | 6 new REST endpoints under `/api/v1/patient/prescriptions/:id/` |
| Phase 6 Server Tests | ✅ Done | 31 total Node.js tests pass (3 new Phase 6 verification model tests) |
| Phase 6 AI Service Tests | ✅ Done | 13 pytest tests pass including multilingual explanation pipeline |
| Client Build | ✅ Done | 138 modules transformed, 0 errors, 9 pre-existing lint warnings |

#### Phase 7: Intelligent Medication Scheduling & Reminder System

| Component | Status | Details |
|-----------|--------|---------|
| Eligibility & Safety Validation | ✅ Done | Only `VERIFIED_BY_PATIENT` prescriptions can generate schedules; rejects unclear/missing fields |
| `MedicationSchedule` Model | ✅ Done | Preserves doctor instructions; stores patient-selected `HH:MM` reminder times & IANA timezone |
| `MedicationReminder` Model | ✅ Done | Persistent UTC reminder occurrences with SHA-256 `idempotencyKey` |
| `InAppNotification` & Provider Abstraction | ✅ Done | Generic privacy-safe notification titles (`Medication Reminder`) + `NotificationService` |
| DB-Backed Reminder Worker | ✅ Done | Periodic polling (`REMINDER_POLL_INTERVAL_MS`), atomic `PROCESSING` lock, up to 3 retries |
| IANA Timezone & DST Handling | ✅ Done | `Intl.DateTimeFormat`-based UTC conversions & local day bounds (`timezone.js`) |
| Patient Scheduling Pages | ✅ Done | Overview, Create Schedule, Confirm Schedule, Schedule Details (Pause/Resume/Cancel), Daily/Weekly/By-Medicine Reminders |
| Browser Notification Support | ✅ Done | Permission flow + generic privacy-safe Web Notifications with in-app fallback |
| Multilingual Schedule UI | ✅ Done | Full Phase 7 translations in English, Telugu, Hindi, Tamil, Kannada, Malayalam |
| Phase 7 Server Tests | ✅ Done | 38 total Node.js tests pass (7 new Phase 7 scheduling, timezone, and privacy tests) |

#### Phase 8: Medication Adherence Tracking & Guardian Notifications

| Component | Status | Details |
|-----------|--------|---------|
| `MedicationAdherence` Model | ✅ Done | Tracks `PENDING`, `TAKEN`, `SKIPPED`, `MISSED` with immutable `statusHistory` audit log |
| Automatic Missed Detection | ✅ Done | Configurable `ADHERENCE_GRACE_PERIOD_MINUTES` (`60` min default); never overwrites `TAKEN`/`SKIPPED` |
| `Guardian` & Consent Model | ✅ Done | Explicit opt-in consent, immediate revocation, and consent audit trail |
| `GuardianNotification` Model | ✅ Done | Escalation after configurable follow-up attempts; SHA-256 `idempotencyKey` & generic privacy-safe text |
| Notification Providers | ✅ Done | In-App, SMTP Email (Nodemailer if installed), and Twilio SMS (with safe local mocks) |
| Patient Adherence & Guardian UI | ✅ Done | Today's Medication Taken/Skipped actions, Adherence Summary & History filters, Guardian Settings |
| Multilingual Support | ✅ Done | Phase 8 labels translated across all 6 Indian languages |
| Phase 8 Server Tests | ✅ Done | 45 total Node.js tests pass (7 new Phase 8 adherence, consent, and RBAC tests) |

#### Phase 9: Multilingual AI Voice Assistant

| Component | Status | Details |
|-----------|--------|---------|
| FastAPI Voice Assistant Service | ✅ Done | `POST /api/v1/voice-assistant/respond` — Gemini API + Rule-Based fallback |
| Medical Safety Guardrails | ✅ Done | Refuses diagnosis, prescribing, and dosage change requests in all 6 languages |
| `VoiceConversation` Model | ✅ Done | Bounded text-only conversation context per patient (no raw audio stored) |
| Express Voice Gateway | ✅ Done | 4 patient-only endpoints with Zod validation, ownership checks & rate limiting |
| Speech-to-Text & Text-to-Speech | ✅ Done | Browser Web Speech API (`en-IN`, `te-IN`, `hi-IN`, `ta-IN`, `kn-IN`, `ml-IN`) + `SpeechSynthesis` |
| Patient Voice Assistant UI | ✅ Done | `/patient/voice-assistant` — Mic states, editable transcript, text fallback, Play/Pause/Stop |
| Safe Navigation Allowlist | ✅ Done | Predefined actions only (`OPEN_PRESCRIPTIONS`, `OPEN_MEDICATION_SCHEDULE`, etc.) |
| Phase 9 Server Tests | ✅ Done | 48 total Node.js tests pass (3 new Phase 9 voice assistant & security tests) |

#### Phase 10: Doctor Module, Consultations & Prescriptions

| Component | Status | Details |
|-----------|--------|---------|
| `DOCTOR` Role & Auth Integration | ✅ Done | Registration (`/auth/register/doctor`) with `PENDING_APPROVAL`, Doctor Login, JWT & `checkAccountStatus` |
| `DoctorProfile` & `DoctorAvailability` | ✅ Done | Medical reg #, specialization, private verification docs, weekly slots, admin audit trail |
| Admin Doctor Verification | ✅ Done | `/admin/doctors` — inspect private docs, approve, reject with reason, suspend |
| Patient Discovery & Consultations | ✅ Done | `/patient/doctors` — search/filter approved doctors, explicit consent to share prescriptions |
| Doctor Portal Suite | ✅ Done | Dashboard, Consultation Requests, My Patients, Create/Upload Prescriptions, History, Availability, Notifications, Profile |
| Provenance & Pipeline Integration | ✅ Done | `DOCTOR_ISSUED` vs `PATIENT_UPLOADED` provenance; integrates with Phase 5/6/7 OCR, Explanation & Scheduling |
| Phase 10 Server Tests | ✅ Done | 54 total Node.js tests pass (6 new Phase 10 doctor, consultation & RBAC tests) |

### 🚧 Planned for Future Phases

| Feature | Phase | Notes |
|---------|-------|-------|
| Medication Schedule & Reminders | Phase 7 | Smart scheduling from verified prescription data |
| Guardian / Caregiver Alert System | Phase 7 | Escalation after repeated missed dose confirmations |
| Multilingual Voice Assistance | Phase 7 | Speech synthesis for explanation summaries |
| Pharmacy Prescription Sharing | Phase 8 | Verified prescriptions sent to participating pharmacies |
| Medicine Ordering & Delivery | Phase 8 | Order placement and delivery tracking |
| Drug Interaction Detection | Phase 8 | Cross-prescription interaction flagging |

---

## 🌐 Supported Languages (Phase 6)

| Language | Code | Script | Explanation Support |
|----------|------|--------|---------------------|
| English | `en` | Latin | ✅ Full |
| Telugu | `te` | Telugu | ✅ Full |
| Hindi | `hi` | Devanagari | ✅ Full |
| Tamil | `ta` | Tamil | ✅ Full |
| Kannada | `kn` | Kannada | ✅ Full |
| Malayalam | `ml` | Malayalam | ✅ Full |

> ⚕️ **Safety Note:** Medicine names, strengths, and dosage numbers are **never translated** — only explanatory prose (frequency, timing, food instructions) is rendered in the target language to prevent dangerous phonetic mistranslations.

---

## 🗺️ Future Development Phases

### Phase 2 — Authentication & Core Patient Features
- JWT-based authentication (login, registration, forgot password)
- Role-based access: patient, pharmacist, admin
- Patient profile management
- Prescription history list (read-only, manual entry)
- Protected routes in React
- MongoDB user and prescription collections

### Phase 3 — AI/OCR Integration
- Prescription image upload (PDF/JPEG/PNG)
- OCR extraction using Tesseract or EasyOCR (FastAPI)
- NLP parsing of drug names, dosages, frequencies (spaCy / Hugging Face)
- Drug interaction detection and flagging
- Structured prescription data storage in MongoDB
- Pharmacist review workflow with AI suggestions

### Phase 4 — Multilingual Support
- Regional language selection for patients
- Prescription summary translation (Hindi, Tamil, Telugu, Bengali, Marathi, Kannada, Malayalam, Gujarati, Punjabi, Odia)
- IndicTrans2 or Helsinki-NLP multilingual models in FastAPI
- Language preference stored in user profile
- UI internationalisation (react-i18next)

### Phase 5 — Pharmacy & Order Management
- Pharmacy inventory integration
- Digital prescription → order creation flow
- Order status tracking (received, prepared, dispensed)
- Pharmacist-to-patient communication channel
- Payment gateway integration

### Phase 6 — Notifications & Guardian System
- Guardian/caregiver account linking
- Medication reminder scheduling
- Missed-dose alerts via SMS (Twilio) and push notifications (Firebase)
- Medication adherence tracking and reporting
- Emergency contact alert system

---

## 🤝 Contributing

This project is under active development as an academic/research prototype. Contributions, bug reports, and feature suggestions are welcome.

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/your-feature-name`
3. Commit your changes: `git commit -m 'Add: description of change'`
4. Push to the branch: `git push origin feature/your-feature-name`
5. Open a Pull Request

---

## 📄 License

This project is licensed under the **MIT License**. See the [LICENSE](LICENSE) file for details.

---

## 🙏 Acknowledgements

- [React](https://react.dev) · [Vite](https://vitejs.dev) · [Tailwind CSS](https://tailwindcss.com)
- [Express.js](https://expressjs.com) · [Mongoose](https://mongoosejs.com)
- [FastAPI](https://fastapi.tiangolo.com) · [Pydantic](https://docs.pydantic.dev)
- [MongoDB](https://mongodb.com)
- [IndicTrans2](https://github.com/AI4Bharat/IndicTrans2) — AI4Bharat multilingual translation
- [Hugging Face](https://huggingface.co) — NLP models

---

*Built with ❤️ for accessible, multilingual healthcare · Phase 1 — November 2026*
