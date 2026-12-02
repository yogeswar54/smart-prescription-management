# Role guide

This guide covers the workflows currently present in the application. Pages marked “Coming Soon” are explicitly not functional.

## Getting started

1. Start MongoDB, the Express API, Vite client, and (for AI workflows) FastAPI as described in the [root README](../README.md).
2. Verify `http://localhost:4000/api/v1/health` reports `database.status: "connected"`.
3. Create the first administrator with `npm run seed:admin` from `server\`.
4. Register the account types available on the sign-in/registration screens. A pharmacy or doctor must be approved by an administrator before role-protected features are enabled.

There are no demo credentials or fabricated login tokens. Use accounts stored in your configured database.

## Patient workflows

- Upload a prescription document and open its detail page to request AI analysis.
- Review extracted fields. Confirm or correct information before using eligible prescription data to create a medication schedule.
- Generate an explanation in a supported language. Drug names, strengths, and dosage quantities are intentionally preserved rather than translated.
- Manage schedules, reminders, adherence, and optional guardian settings. Guardian alerts require explicit consent; configure SMTP/Twilio before expecting external delivery.
- Find approved doctors, request a consultation, and choose whether to share prior prescriptions.
- Find approved pharmacies and create an order from an eligible prescription. Pharmacy quotation, patient acceptance, and manual delivery updates drive the order lifecycle. There is no integrated payment gateway.

## Doctor workflows

- Register and submit the requested professional verification details/documents.
- Wait for administrator approval. Pending, rejected, or suspended accounts cannot use protected doctor workflows.
- After approval, manage profile/availability, consultation requests, patient records, notifications, and doctor-issued prescriptions.
- Only access patient/consultation information permitted by the consultation and prescription-sharing consent workflow.

## Pharmacy workflows

- Register with pharmacy details and wait for administrator approval.
- After approval, maintain profile and inventory, review incoming orders, send quotations, update order status, and enter manual delivery details.
- Expired inventory is not available for fulfillment. Medicine/strength information remains tied to the eligible prescription.

## Administrator workflows

- Sign in using the seeded admin account.
- The dashboard reports available user counts and backend/database/AI service health.
- Review and approve/reject/suspend doctor accounts; approve/suspend pharmacies; inspect and monitor orders.
- Admin Users, Admin Patients, Admin Analytics, and Admin Issues remain placeholders. They do not provide actual search, reporting, or issue management.

## Safety and troubleshooting

- A backend HTTP 200 response does not imply database readiness; check `database.status`.
- AI extraction can be incomplete or incorrect. Do not treat it as medical advice or a prescription.
- If an account is suspended/deleted/changed in the database, protected requests should stop working even if its old access token has not expired.
- If notifications appear only in the application, SMTP/Twilio may be unset and operating in mock mode.
- For API paths and authorization requirements, see the [API reference](./API_REFERENCE.md).

