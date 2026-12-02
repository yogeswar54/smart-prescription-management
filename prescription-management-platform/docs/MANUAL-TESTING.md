# Manual verification checklist

Use synthetic accounts and documents only. Record environment, date, tester, and result in your release process. Items marked **NOT TESTED** are workflow suggestions, not claims that the workflow passed.

## Automated checks run for the current change

- [x] Backend automated tests: 64 passed.
- [x] AI-service automated tests: 19 passed.
- [x] Frontend production build: passed; Vite reported a large-chunk warning.
- [x] Frontend lint: exited successfully with existing warnings.

## Local integration workflows

The following workflows were not verified against a connected MongoDB and running browser application during this change:

- [ ] **NOT TESTED** — Start MongoDB and all services; confirm the backend reports `database.status: connected` and AI status correctly reflects FastAPI.
- [ ] **NOT TESTED** — Register patient, doctor, and pharmacy accounts; verify doctor/pharmacy approval status and subsequent protected access.
- [ ] **NOT TESTED** — Sign in with valid credentials; verify invalid credentials fail and fabricated/demo login is unavailable.
- [ ] **NOT TESTED** — As a patient, upload a valid test document, analyze it, review uncertain fields, verify/correct data, and generate an explanation.
- [ ] **NOT TESTED** — Reject oversized and extension/signature-mismatched uploads; confirm user-facing errors and no public file URL.
- [ ] **NOT TESTED** — Create/confirm a schedule from eligible verified data; exercise reminder, taken/skipped, adherence history, and schedule pause/cancel paths.
- [ ] **NOT TESTED** — Verify guardian notification consent can be enabled/revoked and that mock mode does not imply real email/SMS delivery.
- [ ] **NOT TESTED** — Request a doctor consultation with and without prescription-sharing consent; verify only authorized resources can be read.
- [ ] **NOT TESTED** — Issue a doctor prescription, find an approved pharmacy, create an eligible order, quote, accept/reject, cancel, and update manual delivery status.
- [ ] **NOT TESTED** — Suspend/delete an account after issuing a token; confirm protected API requests are denied with the stale token.
- [ ] **NOT TESTED** — Admin approval/rejection/suspension of doctors and pharmacies and order inspection.
- [ ] **NOT TESTED** — Verify the Admin Users, Patients, Analytics, and Issues pages are clearly identified as unfinished placeholders.

## External and production checks

- [ ] **NOT TESTED** — Real SMTP and Twilio delivery using test accounts and generic notification content.
- [ ] **NOT TESTED** — Gemini/OCR provider behavior, quality, latency, limits, and privacy review with synthetic data.
- [ ] **NOT TESTED** — Cloudinary private access, deletion, and recovery if selected.
- [ ] **NOT TESTED** — HTTPS, production CORS, secret manager, reverse-proxy limits, production logs, and monitoring.
- [ ] **NOT TESTED** — MongoDB and document-storage backup restore into isolated staging, including record-to-file integrity.
- [ ] **NOT TESTED** — Browser/device accessibility and responsive behavior across target environments.

Do not mark an item passed without actually executing and recording it.

