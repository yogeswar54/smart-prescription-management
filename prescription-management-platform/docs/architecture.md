# Current system architecture

This document describes the implementation in the repository today. It supersedes the earlier Phase 1 architecture notes.

## Services and trust boundaries

```text
Browser (React/Vite :5173)
        | HTTPS/JSON; access token for protected calls
        v
Express API (:4000) ---- Mongoose ---- MongoDB
        |
        | internal HTTP; server-side service calls
        v
FastAPI AI service (:8000) ---- optional configured AI provider
```

| Component | Responsibility |
|---|---|
| `client/` | Role-specific UI, form validation, and calls to the versioned Express API. The browser does not connect directly to MongoDB or the AI service. |
| `server/` | Authentication, role/account-status checks, request validation, ownership checks, business workflows, persistence, private file access, and gateway calls to AI. |
| `ai-service/` | Prescription image analysis, explanation generation, and voice-assistant responses. It is not the system of record. |
| MongoDB | Stores users, prescriptions, verification state, schedules, adherence, notifications, consultations, inventory, and orders. |

Development ports and API base URL are set in the service `.env.example` files. The backend defaults to port `4000`, the AI service to `8000`, and Vite to `5173`.

## Request and data flow

1. A patient, doctor, or pharmacy makes a request to `/api/v1` on Express.
2. Protected routes validate the access token, role, current account status, and resource ownership as applicable. Account-status middleware looks up the current MongoDB account rather than relying only on the token snapshot.
3. Express validates the request and reads/writes authorized MongoDB records.
4. For AI operations, Express sends the required file/text to the configured AI service and handles its response. The AI service does not become the persistent record of the prescription.
5. The frontend displays AI results as unverified information until the appropriate patient or clinician workflow confirms them.

## Main workflow boundaries

- **Authentication and approvals:** Patients register directly. Doctor and pharmacy accounts require administrative approval before protected role features are available. Admin creation is performed using the backend seed script.
- **Prescription:** Uploaded documents are validated by extension, size, and file signature. Storage uses private local disk by default, with an optional Cloudinary adapter. Reads are served through authenticated API routes.
- **AI and verification:** OCR/extraction can report uncertain fields. Patient verification preserves the original AI value and stores corrections separately. AI does not authorize dispensing or replace a clinician.
- **Medication:** Schedule generation requires eligible verified prescription data. Reminder/adherence records have status history and idempotency protections. Guardian notifications require explicit consent and configured thresholds.
- **Consultation:** Patients request consultations with approved doctors. Prescription sharing is consent-scoped. Doctor-issued prescriptions are recorded with provenance distinct from patient-uploaded documents.
- **Pharmacy:** Patients can order only eligible prescriptions. Approved pharmacies manage inventory, quotations, and manual delivery status; order status transitions are constrained and recorded.

## Security and privacy controls

- JWT access/refresh tokens and role-based route guards.
- Current account status is checked against the database on protected role routes, so stale active tokens do not preserve access after suspension, rejection, deletion, or role change.
- Resource ownership checks protect patient, doctor, pharmacy, and prescription operations.
- Doctor verification documents and prescription files use authenticated routes and private storage rather than public static URLs.
- Upload limits and magic-byte checks are enforced at the relevant upload boundaries. AI-service uploads are read with a configured size cap and client filenames are not included in service logs.
- Notification messages use generic content to avoid disclosing medical information in email/SMS previews.
- Secrets are loaded from environment variables. Development fallback JWT secrets must never be used in production.

These are application controls, not a claim of HIPAA, GDPR, or other regulatory compliance. Production deployment requires a documented privacy assessment, threat model, access review, encryption/retention policy, and operational controls.

## Availability and health

- `GET /api/v1/health` reports backend process status and MongoDB connectivity.
- `GET /api/v1/ai/health` reports AI-service connectivity through the backend.
- `GET /health` on FastAPI reports the AI service and its advertised capabilities.

The backend may start while MongoDB is unavailable. An HTTP 200 health response is therefore not sufficient for readiness: verify `database.status` is `connected` before accepting registration or other database-backed traffic.

## External providers and sensitive data

- Without SMTP or Twilio credentials, notification providers use safe mock behavior; no external message is sent.
- The AI service supports local/rule-based behavior and optional external Gemini integration. If Gemini is enabled, prescription content may be transmitted to the configured provider. Review provider terms, privacy obligations, consent, and retention before using real patient records.
- Cloudinary is optional. When selected, files leave the application host and are stored by that provider; configure access, retention, and deletion policies accordingly.
- Local disk storage is private but is not automatically replicated. Persistent volumes and separate file backups are required for deployments that use it.

## Incomplete areas

The Admin Users, Admin Patients, Admin Analytics, and Admin Issues client pages remain “Coming Soon” placeholders. There are no matching admin APIs for those workflows. Do not rely on them for account administration, demographic reporting, or issue management.
