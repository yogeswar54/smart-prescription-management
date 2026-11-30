# System Architecture

## AI-Powered Multilingual Prescription Intelligence and Smart Medication Management Platform

---

## 1. Overview

This platform is built on a **three-tier, polyglot microservices architecture** that separates user interface concerns, business logic, and AI/ML processing into three independently deployable services:

```
┌─────────────────────────────────────────────────────────────────┐
│                         CLIENT BROWSER                          │
│                   React + Vite (Port 5173)                      │
└───────────────────────────┬─────────────────────────────────────┘
                            │  HTTP / REST (Axios)
                            ▼
┌─────────────────────────────────────────────────────────────────┐
│                    EXPRESS BACKEND (Node.js)                     │
│                 Express + Mongoose (Port 5000)                   │
│            Routes: /api/v1/health, /api/v1/ai-status            │
└──────────┬──────────────────────────────┬───────────────────────┘
           │  Mongoose ODM                │  HTTP (axios / fetch)
           ▼                              ▼
┌──────────────────────┐    ┌─────────────────────────────────────┐
│      MongoDB         │    │       FastAPI AI SERVICE (Python)    │
│   (Port 27017)       │    │       uvicorn  (Port 8000)           │
│  Prescription data,  │    │   Routes: /health, /api/v1/analyze  │
│  patient records,    │    │   NLP, OCR, multilingual inference  │
│  audit logs          │    └─────────────────────────────────────┘
└──────────────────────┘
```

---

## 2. Why Three Separate Services?

### 2.1 Separation of Concerns

Each service has a single, well-defined responsibility:

| Service | Responsibility |
|---------|---------------|
| **React (client/)** | Render UI, manage local state, make API calls, handle routing |
| **Express (server/)** | Business rules, data validation, auth (future), MongoDB I/O, orchestrate AI calls |
| **FastAPI (ai-service/)** | AI/ML inference, NLP, OCR, multilingual processing |

Keeping these separate prevents the codebase from becoming a monolith where a change to an AI model risks breaking the UI, or a database schema change breaks inference.

### 2.2 Independent Scalability

- The AI service is computationally intensive (NLP, OCR). It can be scaled horizontally (multiple GPU instances) without scaling the Express API.
- The Express API may receive high request volumes for CRUD operations; it can be load-balanced independently.
- The React frontend is served statically from a CDN with zero server compute.

### 2.3 Language-Appropriate Tooling

| Concern | Language | Why |
|---------|----------|-----|
| UI components, routing | JavaScript / React | Mature ecosystem, Vite HMR, Tailwind |
| REST API, auth, DB | Node.js / Express | Non-blocking I/O, same language as frontend, rich npm ecosystem |
| AI/ML, OCR, NLP | Python / FastAPI | PyTorch, Hugging Face, Tesseract, spaCy, indic-nlp — the dominant ML ecosystem |

---

## 3. Service Responsibilities

### 3.1 Frontend (client/)

**Technology:** React 18, Vite, Tailwind CSS v4, React Router v6, Axios

**Responsibilities:**
- Render all user-facing pages (Landing, Patient Dashboard, Pharmacy Dashboard, Admin Dashboard)
- Manage global UI state via React Context (`AppContext`)
- Handle client-side routing (SPA, no page reloads)
- Call the Express backend at `http://localhost:5000/api/v1/*` via Axios
- Display platform and service health status to users
- Provide accessible, responsive layouts via Tailwind CSS

**What the frontend does NOT do:**
- It never calls the FastAPI service directly (all AI routing goes through Express)
- It never connects to MongoDB directly
- It never performs medication analysis or diagnosis logic

### 3.2 Backend (server/)

**Technology:** Node.js, Express 5, Mongoose, dotenv, cors

**Responsibilities:**
- Serve a versioned REST API under `/api/v1/`
- Validate and sanitize all incoming requests
- Persist and retrieve data from MongoDB via Mongoose ODM
- Proxy AI analysis requests to the FastAPI service and return enriched results
- Report system health (DB status, AI service status) via `/api/v1/health`
- Enforce CORS so only the React origin can call the API
- Load secrets from `.env` and never expose them to the frontend

**Phase 1 operational design:**
- If MongoDB is unavailable at startup, the server still starts and accurately reports DB as disconnected via health endpoint. It does not crash.
- If the FastAPI AI service is not running, the backend reports `ai_service: "unavailable"` via `/api/v1/ai-status`. It does not crash.

### 3.3 AI Service (ai-service/)

**Technology:** Python 3.12, FastAPI, Uvicorn, Pydantic

**Responsibilities:**
- Expose a versioned REST API under `/api/v1/`
- Provide health-check at `/health`
- In future phases: OCR (Tesseract/EasyOCR), NLP (spaCy, Hugging Face), multilingual translation (IndicTrans2 / Helsinki-NLP)
- Analyze prescription images and extract structured data
- Detect drug interactions and flag potential issues for pharmacist review
- Translate prescription summaries into regional Indian languages

**What the AI service NEVER does:**
- Modify, override, or generate new prescriptions
- Diagnose patients
- Replace or contradict doctor instructions
- Store patient data (storage is owned by Express + MongoDB)

---

## 4. MongoDB Integration

**ODM:** Mongoose (server/)

**Connection strategy:**
- Connection string is loaded from `server/.env` → `MONGO_URI`
- Mongoose connects at server startup; connection events are logged
- If connection fails, the server continues running (graceful degradation)
- Connection state is surfaced via `/api/v1/health` → `database` field

**Planned collections (Phase 2+):**

| Collection | Description |
|-----------|-------------|
| `users` | Patients, pharmacists, admins |
| `prescriptions` | Prescription metadata, file refs, extracted data |
| `medications` | Drug catalogue for interaction checking |
| `orders` | Pharmacy order records |
| `auditlogs` | HIPAA-style audit trail for data access |
| `notifications` | Guardian alert history |

**Phase 1:** No collections are created. Only the connection is established and monitored.

---

## 5. Service-to-Service Communication

### 5.1 React → Express

- **Protocol:** HTTP REST over `axios`
- **Base URL:** `http://localhost:5000` (dev) / `https://api.yourdomain.com` (prod)
- **CORS:** Express is configured to accept requests only from the React origin (`FRONTEND_URL` env var)
- **Error handling:** Axios interceptors translate HTTP error codes into user-friendly messages

### 5.2 Express → FastAPI

- **Protocol:** HTTP REST over Node.js `axios` (or native `fetch` in Node 18+)
- **Base URL:** `http://localhost:8000` (dev), configured via `AI_SERVICE_URL` env var
- **Pattern:** Express acts as a proxy/orchestrator — it calls FastAPI, waits for the response, optionally enriches it with DB data, then responds to the React client
- **Availability check:** Express pings `/health` on the AI service. If the response is not `200 OK`, it marks `ai_service: "unavailable"` without crashing
- **Timeout:** Requests to FastAPI have a configurable timeout (default: 10 seconds) to prevent blocking

### 5.3 FastAPI → (External in future phases)

- Phase 3+: FastAPI may call external NLP APIs, translation services, or cloud OCR
- All external calls are made server-side (FastAPI), never from the browser

---

## 6. API Versioning Strategy

All routes are versioned under `/api/v1/` from day one. This allows:

- Non-breaking additions in `/api/v1/` minor updates
- Breaking changes to be shipped under `/api/v2/` while v1 continues serving existing clients
- Mobile apps or third-party integrations to pin to a specific version

**Express API (Port 5000):**
```
GET  /api/v1/health        → System health check
GET  /api/v1/ai-status     → AI service availability
POST /api/v1/prescriptions → (Phase 2) Submit prescription
GET  /api/v1/prescriptions/:id → (Phase 2) Retrieve prescription
```

**FastAPI AI Service (Port 8000):**
```
GET  /health               → Service liveness
GET  /api/v1/health        → Detailed health with model status
POST /api/v1/analyze       → (Phase 3) Analyze prescription image
POST /api/v1/translate     → (Phase 4) Translate prescription summary
```

---

## 7. Environment Variable Strategy

Each service maintains its own `.env` file, never shared across services. `.env.example` files are committed to the repository so developers know what variables are required without exposing real secrets.

**server/.env:**
```
PORT=5000
MONGO_URI=mongodb://localhost:27017/prescription_db
AI_SERVICE_URL=http://localhost:8000
FRONTEND_URL=http://localhost:5173
NODE_ENV=development
```

**client/.env (optional for Vite):**
```
VITE_API_BASE_URL=http://localhost:5000
```

**ai-service/.env (Phase 3+):**
```
PORT=8000
MODEL_PATH=./models/
LOG_LEVEL=info
```

**Rules:**
1. `.env` files are listed in `.gitignore` at the root — they are NEVER committed
2. `.env.example` files ARE committed and serve as documentation
3. All secrets (API keys, DB credentials) live in `.env`, never in source code
4. Environment-specific overrides (staging, prod) use the CI/CD system's secret manager

---

## 8. Future Modules and Extension Points

The architecture is designed to accommodate future phases without structural changes:

### Phase 2 — Authentication & Patient Features
- **Express:** Add `server/routes/auth.js`, `server/middleware/authenticate.js` (JWT verification)
- **MongoDB:** `users` collection, session management
- **React:** Add protected routes, login/register pages, `AuthContext`
- **No changes required** to FastAPI or the overall service topology

### Phase 3 — AI/OCR Integration
- **FastAPI:** Add `ai-service/app/routers/analyze.py`, integrate Tesseract, spaCy, Hugging Face
- **Express:** Add `server/routes/prescriptions.js` to proxy analyze requests
- **React:** Add prescription upload UI, results display
- **No changes required** to auth or MongoDB schema (prescriptions collection added)

### Phase 4 — Multilingual Support
- **FastAPI:** Add `ai-service/app/routers/translate.py`, integrate IndicTrans2
- **React:** Add language selector, i18n (react-i18next)
- **No structural changes** to Express or MongoDB

### Phase 5 — Pharmacy & Orders
- **Express:** Add `server/routes/orders.js`, pharmacy-specific middleware
- **MongoDB:** `orders`, `medications` collections
- **React:** Pharmacy Dashboard expanded with order management UI

### Phase 6 — Notifications & Guardian Alerts
- **Express:** Add `server/services/notificationService.js`, integrate Twilio / Firebase
- **MongoDB:** `notifications` collection
- **React:** Notification centre component

---

## 9. Security Considerations — Phase 1

Even in Phase 1 (no auth, no patient data), the following security baseline is maintained:

| Concern | Measure |
|---------|---------|
| Secret management | All secrets in `.env`, never hardcoded |
| CORS | Express whitelists only `FRONTEND_URL` |
| Input validation | Express validates all incoming request bodies |
| Dependency hygiene | `npm audit` and `pip-audit` run in CI |
| No PII in Phase 1 | No patient data is collected or stored |
| HTTPS (prod) | Nginx/reverse-proxy terminates TLS; services speak HTTP internally |
| Logging | Structured logs; no PII logged even in dev |

**Phase 2+ additions (when patient data is introduced):**
- JWT authentication on all protected routes
- Role-based access control (RBAC): patient, pharmacist, admin
- MongoDB field-level encryption for sensitive records
- HIPAA-aligned audit logging (`auditlogs` collection)
- Rate limiting (express-rate-limit)
- Helmet.js HTTP security headers

---

## 10. Development Workflow

```
Developer machine
├── Terminal 1: cd client   → npm run dev      (Vite HMR on :5173)
├── Terminal 2: cd server   → npm run dev      (nodemon on :5000)
└── Terminal 3: cd ai-service → uvicorn app.main:app --reload --port 8000
```

Each service is independently restartable. A crash in the AI service does not affect the React/Express pair. Hot-module replacement in Vite means UI changes reflect instantly without backend restarts.

---

## 11. Prescription Image Upload & Secure Storage Architecture (Phase 4)

In Phase 4, the platform introduces secure medical document ingestion and storage for authenticated patients.

### 11.1 Document Ingestion Pipeline

```
[Patient Client]
       │
       │ 1. Multipart POST (/api/v1/patient/prescriptions) + JWT
       ▼
[Rate Limiter & Multer Memory Storage]
       │ (Buffers in RAM up to 10 MB, no raw file written to disk yet)
       ▼
[File Security Validator (fileSecurity.js)]
       │ 2. Magic-Byte Inspection (PDF, PNG, JPEG, WEBP)
       │ 3. Extension & MIME consistency check
       │ 4. Rejects spoofed, oversized, or empty files
       ▼
[Pluggable Storage Service (storageService.js)]
       │ 5. Writes to Private Disk (`uploads/prescriptions/`) or Cloud Storage
       │    Uses cryptographically random, collision-resistant UUID storage key
       ▼
[MongoDB Metadata Persistence (Prescription.js)]
       │ 6. Persists document record linked to `req.user.sub`
       │
       ├── SUCCESS: Returns HTTP 201 + sanitized Prescription resource
       └── FAILURE: Automatic Rollback Triggered → Unlinks/purges uploaded file
```

### 11.2 Core Security Principles

1. **Zero Public Access / No Static Serving:**
   - Prescription files are medical documents. They are **never** placed in `public/` and **never** served through `express.static()`.
   - Access is permitted solely through the authenticated endpoint:
     `GET /api/v1/patient/prescriptions/:id/file`
   - Requests require a valid Bearer JWT. The controller verifies that the requesting user's ID matches the document's `patient` ObjectId before streaming.

2. **In-Memory Magic-Byte Validation:**
   - Attackers frequently spoof filenames (e.g. `malware.exe` renamed to `scan.jpg`) or alter the HTTP `Content-Type` header.
   - The validation utility inspects raw buffer magic bytes:
     - PDF: `%PDF-` (`0x25 0x50 0x44 0x46`)
     - PNG: `0x89 0x50 0x4E 0x47 0x0D 0x0A 0x1A 0x0A`
     - JPEG: `0xFF 0xD8 0xFF`
     - WEBP: `RIFF` ... `WEBP`
   - Files failing binary validation are immediately rejected with `400 Bad Request`.

3. **Storage Abstraction & Cloud Portability:**
   - Storage operations are unified behind `storageService.js` (`uploadFile`, `getPrivateFileStream`, `deleteFile`).
   - Default provider: `local` (stored in `server/uploads/prescriptions/`, excluded from Git).
   - Production provider: `cloudinary` (configured via `CLOUDINARY_CLOUD_NAME`, `API_KEY`, and `API_SECRET`).

4. **Fault-Tolerant Rollback:**
   - If writing the file to disk or cloud storage succeeds, but saving the Mongoose model to MongoDB fails (e.g., connection drop, validation error), the catch handler calls `storageService.deleteFile(storageKey, storageProvider)` to prevent orphaned files.

5. **Hardened HTTP Response Headers:**
   - Document streaming sets:
     - `X-Content-Type-Options: nosniff` (prevents MIME-type confusion attacks)
     - `Cache-Control: private, no-store, no-cache, must-revalidate` (prevents intermediate proxy or public browser caching of sensitive health records)

---

## 12. Prescription OCR & AI Information Extraction Architecture (Phase 5)

In Phase 5, the platform adds an end-to-end optical character recognition (OCR) and clinical intelligence extraction pipeline, connecting the React frontend, Express backend, and Python FastAPI AI microservice.

### 12.1 End-to-End Extraction Workflow

```
[Patient on UI]
       │
       │ 1. Clicks "Analyze Prescription" (or navigates to /patient/prescriptions/:id/analysis)
       ▼
[Express Backend (/api/v1/patient/prescriptions/:id/analyze)]
       │ 2. Authenticates JWT & checks PATIENT role
       │ 3. Verifies ownership: req.user.sub === prescription.patient
       │ 4. Prevents duplicate concurrent processing (409 Conflict if already PROCESSING)
       │ 5. Retrieves private file buffer from storageService
       │ 6. Dispatches multipart POST to Python AI service with 45s timeout
       ▼
[Python FastAPI AI Service (/api/v1/prescription/analyze)]
       │
       ├── A. Document Loader (document_loader.py)
       │      • Enforces 10 MB size limit & 10 page PDF limit
       │      • Renders multi-page PDFs to high-res PIL images using pypdfium2
       │
       ├── B. Image Preprocessor (image_preprocessor.py)
       │      • OpenCV bilateral filtering for edge-preserving denoising
       │      • CLAHE contrast enhancement for uneven mobile camera lighting
       │      • Deskew angle detection and orientation correction
       │
       ├── C. OCR Engine (ocr_service.py)
       │      • Modular engine abstraction (Auto, Gemini Vision, Tesseract, Heuristic CV Layout)
       │      • Extracts line-ordered text, confidences, and bounding boxes
       │
       ├── D. AI / Clinical Extraction Layer (text_extraction_service.py & prescription_parser.py)
       │      • Provider abstraction: Gemini API (google-genai SDK) + Rule-Based Clinical Parser fallback
       │      • Strict safety prompt: Zero hallucination, missing items marked NOT_FOUND,
       │        ambiguous items marked UNCLEAR with explicit reasons
       │      • Structured schema: doctor details, clinic, date, patient, medications
       │
       └── E. Confidence & Review Evaluator (confidence_service.py)
              • Evaluates safety flags and OCR confidence thresholds (< 0.60 triggers review)
              • Detects missing essential fields (strength, dosage)
              • Computes reviewRequired flag and granular reviewReasons list
       │
       ▼
[MongoDB Persistence (server/models/Prescription.js)]
       │ 7. Updates prescription record with:
       │    • processingStatus: 'EXTRACTION_COMPLETED' | 'REVIEW_REQUIRED' | 'FAILED'
       │    • ocrResult: { pages, fullText, averageConfidence, engine }
       │    • extractedPrescriptionDetails & extractedMedicines
       │    • reviewRequired & reviewReasons
       │    • providerName, modelName, and audit timestamps
       ▼
[Patient Dashboard (PrescriptionAnalysis.jsx)]
       │ 8. Displays structured medicines, uncertainty badges, raw OCR text,
       │    side-by-side original document comparison, and mandatory safety disclaimer
```

### 12.2 Healthcare Safety Guarantees

1. **Assistance Tool Boundary:** The AI microservice assists patients in understanding doctor instructions. It never generates diagnoses, never prescribes medications, and never silently corrects ambiguous handwriting.
2. **Explicit Uncertainty Handling:** Every extracted field tracks an enum status (`EXTRACTED`, `UNCLEAR`, `NOT_FOUND`, `NEEDS_REVIEW`) along with a numeric confidence score (0.0 to 1.0) and the original `sourceText` snippet for full clinical traceability.
3. **Automatic Review Triggers:** Any prescription containing unclear medication names, missing dosages, unreadable lines, or an overall OCR confidence score below 60% is automatically set to `processingStatus = 'REVIEW_REQUIRED'` with descriptive flags.
4. **Mandatory Patient Disclaimer:** The UI prominently renders:
   *"AI-extracted information may contain errors. Always verify prescription details with your doctor or pharmacist before following them."*

---

---

## 13. Prescription Verification and Multilingual Explanation Architecture (Phase 6)

Phase 6 adds a patient-driven verification workflow and a multilingual explanation engine on top of the Phase 5 AI extraction pipeline.

### 13.1 Verification State Machine

The verification lifecycle is modelled as a finite state machine tracked on two collections: the `Prescription` document (high-level status) and the `PrescriptionVerification` document (per-field review detail).

```
           ┌─────────────┐
           │ NOT_STARTED │  (default after Phase 5 extraction completes)
           └──────┬──────┘
                  │  Patient opens /verify page
                  ▼
           ┌─────────────┐
           │  IN_PROGRESS│  (patient reviewing individual fields)
           └──────┬──────┘
                  │
         ┌────────┴────────┐
         │                 │
         ▼                 ▼
┌──────────────────┐  ┌───────────────────────┐
│VERIFIED_BY_PATIENT│  │  NEEDS_CLARIFICATION  │
│ (all fields       │  │  (some fields marked  │
│  confirmed or     │  │  UNCLEAR/REQUIRES_    │
│  corrected)       │  │  DOCTOR_CLARIFICATION)│
└──────────────────┘  └───────────────────────┘
         │
         ▼
 ┌───────────────┐
 │REQUIRES_REVIEW│  (admin/pharmacist manual review flag)
 └───────────────┘
```

### 13.2 Field-Level Verification Status Enum

Each extracted medicine field can be tagged with one of five statuses during patient review:

| Status | Meaning |
|--------|---------|
| `UNREVIEWED` | Patient has not yet acted on this field (default) |
| `CONFIRMED` | Patient confirmed field matches the original prescription |
| `CORRECTED` | Patient provided a correction; original AI value preserved in `originalValue` |
| `UNCLEAR` | Patient cannot read the field on the original document |
| `NOT_FOUND` | Field does not appear on the original prescription |
| `REQUIRES_DOCTOR_CLARIFICATION` | Patient confirms the field exists but cannot determine its meaning without medical guidance |

### 13.3 Explanation Generation Workflow

```
[Patient: Verification Submitted]
        │
        │  POST /api/v1/patient/prescriptions/:id/explanation
        ▼
[Express Backend: patientExplanationController.generateExplanation]
        │
        ├── 1. Load PrescriptionVerification (verified medicines list)
        │      Fallback: load Phase 5 extractedMedicines if no verification record
        │
        ├── 2. Cache lookup by { prescription, language, sourceVerifiedDataVersion }
        │      Hit: return cached PrescriptionExplanation immediately
        │      Miss: proceed to AI service
        │
        ├── 3. POST /api/v1/prescription/explain (Python FastAPI)
        │      Payload: verified medicines array + language code + prescription metadata
        │
        └── 4. Save PrescriptionExplanation to MongoDB
               Return structured explanation JSON to React client

[Python FastAPI: ExplanationServiceFactory]
        │
        ├── ai_provider = "gemini"  →  GeminiExplanationProvider
        │      Uses Gemini API with strict safety system prompt
        │      Falls back to rule-based engine on any API error
        │
        └── ai_provider = "rule_based" (default when no GEMINI_API_KEY set)
               RuleBasedMultilingualExplanationProvider
               Deterministic frequency/timing translations
               Medicine names/strengths preserved verbatim — never translated
```

### 13.4 Multilingual Architecture

| Language | Code | Script | Rule-Based Support |
|----------|------|--------|-------------------|
| English  | `en` | Latin  | ✅ Full |
| Telugu   | `te` | Telugu | ✅ Full |
| Hindi    | `hi` | Devanagari | ✅ Full |
| Tamil    | `ta` | Tamil  | ✅ Full |
| Kannada  | `kn` | Kannada | ✅ Full |
| Malayalam| `ml` | Malayalam | ✅ Full |

**Healthcare safety rule:** Medicine names, strengths, dosage quantities, and medical units are **never translated** in any language. Only explanatory prose (frequency, timing, food instructions, advice) is rendered in the target language. This prevents dangerous phonetic mistranslations of drug names.

### 13.5 New MongoDB Collections (Phase 6)

#### `prescriptionverifications`
Stores per-prescription, per-patient field-level review state.

| Field | Type | Purpose |
|-------|------|---------|
| `prescription` | ObjectId → Prescription | Parent prescription |
| `patient` | ObjectId → User | Owning patient |
| `verificationStatus` | Enum | Current lifecycle state |
| `medicineReviews` | Array | Per-medicine, per-field review objects |
| `patientNotes` | String | Free-text notes from patient |
| `version` | Number | Increments on each submit; drives explanation cache invalidation |
| `submittedAt` | Date | Timestamp of final patient submission |

#### `prescriptionexplanations`
Caches generated explanations, keyed by prescription + language + verification version.

| Field | Type | Purpose |
|-------|------|---------|
| `prescription` | ObjectId → Prescription | Parent prescription |
| `language` | Enum (`en/te/hi/ta/kn/ml`) | Target language |
| `sourceVerifiedDataVersion` | Number | Verification version that generated this explanation |
| `medicineExplanations` | Array | Per-medicine simple explanations in target language |
| `generationStatus` | Enum | `GENERATED`, `PARTIAL`, `FAILED` |
| `providerName` | String | `rule_based` or `gemini` |
| `disclaimer` | String | Mandatory clinical safety disclaimer |

**Compound unique index:** `{ prescription, language, sourceVerifiedDataVersion }` — ensures stale explanations are never returned after a patient corrects a field and re-submits verification.

### 13.6 New API Endpoints (Phase 6)

All endpoints require `Authorization: Bearer <JWT>` with `PATIENT` role.

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET`  | `/api/v1/patient/prescriptions/:id/verification` | Load or initialise verification record |
| `PATCH`| `/api/v1/patient/prescriptions/:id/verification/fields` | Save field-level review progress |
| `POST` | `/api/v1/patient/prescriptions/:id/verification/submit` | Submit completed verification |
| `GET`  | `/api/v1/patient/prescriptions/:id/verification/status` | Lightweight verification metrics |
| `POST` | `/api/v1/patient/prescriptions/:id/explanations` | Generate or retrieve cached explanation |
| `GET`  | `/api/v1/patient/prescriptions/:id/explanations?language=` | Fetch cached explanation by language |

### 13.7 New React Pages (Phase 6)

| Page | Route | Purpose |
|------|-------|---------|
| `PrescriptionVerification.jsx` | `/patient/prescriptions/:id/verify` | Side-by-side document viewer + field-level review UI |
| `PrescriptionExplanation.jsx` | `/patient/prescriptions/:id/explanation` | 6-language explanation cards with caching indicators |

### 13.8 Healthcare Safety Rules for Explanations

1. **No invention:** The explanation engine may only describe what the doctor wrote. It may not suggest additional medicines, timing adjustments, or diagnoses.
2. **Preserve original:** `originalValue` from Phase 5 AI extraction is immutable. Patient corrections are stored in `correctedValue` alongside the original.
3. **Explicit uncertainty:** Fields marked `UNCLEAR` or `REQUIRES_DOCTOR_CLARIFICATION` generate a doctor consultation advisory, not a guess.
4. **Patient ≠ Clinical verification:** The UI uses the term `VERIFIED_BY_PATIENT` throughout — this means the patient has reviewed AI-extracted data against the original document. It does not constitute clinical sign-off.
5. **Mandatory disclaimer:** Every explanation page renders: *"This explanation is based on information from your prescription document. It is for understanding purposes only. Always consult your doctor or pharmacist before making any changes to your medication."*

---

---

## 14. Intelligent Medication Scheduling & Reminder System (Phase 7)

Phase 7 builds a deterministic medication scheduling and persistent reminder engine using ONLY patient-verified prescription data from Phase 6.

### 14.1 Eligibility & Safety Rules

1. **Verified Only:** Only prescriptions with `verificationStatus === 'VERIFIED_BY_PATIENT'` can generate schedules.
2. **No Guessing:** Missing or `UNCLEAR` / `NOT_FOUND` / `REQUIRES_DOCTOR_CLARIFICATION` medicine names, dosages, or frequencies are rejected rather than guessed.
3. **Explicit Patient Confirmation:** Draft schedules remain in `DRAFT` or `PENDING_CONFIRMATION` until the patient explicitly confirms reminder times; reminders are never auto-activated.
4. **Separation of Concerns:** Doctor-provided timing instructions (`originalTimingInstructions`) are preserved verbatim; patient-chosen clock times (`patientReminderTimes`) are stored separately as personal preferences.

### 14.2 Database Collections (Phase 7)

- **`medicationschedules`**: Tracks per-medicine schedules (`DRAFT`, `PENDING_CONFIRMATION`, `ACTIVE`, `PAUSED`, `COMPLETED`, `CANCELLED`, `REQUIRES_CLARIFICATION`), IANA timezone, and unique index `{ patient, prescription, medicineIndex }`.
- **`medicationreminders`**: Stores individual UTC reminder occurrences (`PENDING`, `PROCESSING`, `SENT`, `FAILED`, `CANCELLED`), retry count (max 3), and unique `idempotencyKey`.
- **`inappnotifications`**: Stores privacy-safe notifications (`title: 'Medication Reminder'`) with detailed medication info visible only inside the authenticated application.

### 14.3 Reminder Worker & Notification Abstraction

- `server/src/services/reminderWorker.js` polls MongoDB at `REMINDER_POLL_INTERVAL_MS` (default `60000` ms) for due `PENDING` reminders (`scheduledAt <= now`), atomically transitions them to `PROCESSING`, dispatches via `NotificationService`, and marks `SENT` (or schedules retry up to 3 attempts).
- `server/src/utils/timezone.js` uses `Intl.DateTimeFormat` for DST-aware IANA timezone <-> UTC conversion.

---

---

## 15. Medication Adherence & Guardian Notification System (Phase 8)

Phase 8 adds persistent medication intake tracking and consent-gated guardian follow-up notifications on top of Phase 7's reminder engine.

### 15.1 Adherence Lifecycle & Safety Rules

- Statuses: `PENDING`, `TAKEN`, `SKIPPED`, `MISSED`.
- An unconfirmed `PENDING` reminder is never treated as proof of a missed dose.
- `MISSED` is applied only after `ADHERENCE_GRACE_PERIOD_MINUTES` (default `60`) elapses without confirmation, using an atomic `status: 'PENDING'` guard so `TAKEN` and `SKIPPED` records are never overwritten.
- Adherence percentage excludes `PENDING` doses from the completed denominator: `Math.round((taken / (taken + skipped + missed)) * 100)`.

### 15.2 Guardian Consent & Escalation Pipeline

- Guardian notifications remain disabled until `consentGiven === true`, `notificationEnabled === true`, and `consentRevokedAt === null`.
- `reminderWorker.js` invokes `processFollowUpsAndEscalations()` to send follow-up reminders at `REMINDER_FOLLOWUP_INTERVAL_MINUTES` up to `GUARDIAN_ESCALATION_THRESHOLD`.
- Before dispatching a `GuardianNotification`, `canEscalateToGuardian()` verifies active consent, contact availability, patient ownership, no prior escalation, and that adherence is not `TAKEN` or `SKIPPED`.
- External SMS/Email/In-App guardian messages use generic privacy-safe text without exposing medicine names or prescription details.

---

---

## 16. Multilingual AI Voice Assistant Architecture (Phase 9)

Phase 9 adds voice-based patient interaction across all 6 supported Indian languages (`en`, `te`, `hi`, `ta`, `kn`, `ml`).

### 16.1 End-to-End Voice Flow

1. **Frontend (`PatientVoice.jsx` & `voiceSpeech.js`)**: Uses browser Web Speech API (`SpeechRecognition`) with BCP-47 locales (`en-IN`, `te-IN`, `hi-IN`, `ta-IN`, `kn-IN`, `ml-IN`) and an editable text-input fallback. Uses `window.speechSynthesis` with Play/Pause/Stop/Replay controls (disabled for autoplay by default).
2. **Express Gateway (`voiceAssistantController.js`)**: Authenticates the patient, builds a verified-only `patient_context` snapshot (verified prescriptions, active schedules, today's reminders, adherence summary), and persists bounded history in `VoiceConversation`.
3. **FastAPI AI Service (`/api/v1/voice-assistant/respond`)**: Uses `GeminiVoiceAssistantProvider` (when `GEMINI_API_KEY` is configured) or `RuleBasedVoiceAssistantProvider` to answer prescription, schedule, adherence, navigation, and general help queries while enforcing clinical safety refusals and strict `SafeNavigationAction` allowlisting.

---

---

## 17. Doctor Module & Consultation Architecture (Phase 10)

Phase 10 introduces the `DOCTOR` role using the existing JWT/RBAC and private storage infrastructure:

1. **Doctor Registration & Admin Verification**: Doctors register via `POST /api/v1/auth/register/doctor` with `accountStatus = 'PENDING_APPROVAL'` and private verification documents. Admins review credentials and private documents via `/api/v1/admin/doctors/*` before approving (`ACTIVE`/`APPROVED`), rejecting (`REJECTED`), or suspending (`SUSPENDED`).
2. **Patient-to-Doctor Consultations**: Patients discover approved doctors via `/api/v1/patient/doctors`, submit symptoms and optional supporting documents, and explicitly choose whether to share prior prescriptions (`consentToSharePrescriptions` + `authorizedPrescriptionIds`).
3. **Doctor-Issued Prescriptions & Provenance**: Doctors issue structured prescriptions or upload signed prescription documents via `POST /api/v1/doctor/prescriptions` for authorized consultations. `Prescription.sourceType` distinguishes `'DOCTOR_ISSUED'` from `'PATIENT_UPLOADED'`, while populating `extractedMedicines` so Phase 6 explanations and Phase 7 scheduling integrate seamlessly.

---

*Document version: 10.0 — Phase 10: Doctor Module*
## 18. Phase 11: Pharmacy Ordering & Medicine Delivery Management

Phase 11 connects patients, doctors, and admin-approved pharmacies through a secure prescription-based medicine ordering, inventory, quotation, and manual delivery workflow.

- **Database Models**:
  - `MedicineInventory` (`server/src/models/MedicineInventory.js`): tracks medicine stock, price, expiry dates, and dosage forms per pharmacy. Expired stock is never treated as `IN_STOCK`.
  - `PharmacyOrder` (`server/src/models/PharmacyOrder.js`): tracks the 12-status order lifecycle (`REQUEST_SUBMITTED` → `DELIVERED` / `REJECTED` / `CANCELLED`), embedded quotation, Cash on Delivery (`COD`) payment mode, manual `deliveryDetails`, and `statusHistory` audit trail.
  - `PharmacyProfile` extended with `licenseNumber`, `phone`, `city`, `pinCode`, `operatingHours`, `deliveryAvailable`, `serviceableAreas`.
- **Order & Inventory Rules**:
  - Only `DOCTOR_ISSUED` or `VERIFIED_BY_PATIENT` prescriptions can be ordered; medicine names and strengths remain locked to the prescription.
  - Duplicate active orders for the same `(patient, pharmacy, prescription)` are prevented.
  - Inventory is reserved only upon patient quotation acceptance (`ACCEPTED`) and released back on cancellation (`CANCELLED`).

*Last updated: November 2026*
