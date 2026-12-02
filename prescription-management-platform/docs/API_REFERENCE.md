# API reference

The browser-facing API is served by Express under `/api/v1`. Unless an endpoint is explicitly public, send `Authorization: Bearer <access-token>`. Requests that upload documents use `multipart/form-data`. Response envelopes vary between controllers; consult the endpoint's implementation or FastAPI `/docs` for exact schemas.

## Health

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/health` | Backend process and MongoDB connectivity |
| `GET` | `/ai/health` | AI service connectivity via backend |

## Authentication

Base: `/api/v1/auth`

| Method | Path | Purpose |
|---|---|---|
| `POST` | `/register/patient` | Patient registration |
| `POST` | `/register/pharmacy` | Pharmacy registration; account requires approval |
| `POST` | `/register/doctor` | Doctor registration with verification documents; account requires approval |
| `POST` | `/login` | Authenticate and obtain tokens |
| `POST` | `/refresh` | Refresh access token |
| `POST` | `/logout` | Logout/refresh-token handling |
| `GET` | `/me` | Current authenticated account |
| `POST` | `/change-password` | Change authenticated account password |

## Patient

Base: `/api/v1/patient` (patient access token required)

| Path | Methods | Purpose |
|---|---|---|
| `/dashboard` | `GET` | Patient summary |
| `/prescriptions` | `GET`, `POST` | List and upload prescriptions |
| `/prescriptions/:id` | `GET`, `DELETE` | Read/delete owned prescription |
| `/prescriptions/:id/file` | `GET` | Stream owned private document |
| `/prescriptions/:id/analyze` | `POST` | Analyze document through AI service |
| `/prescriptions/:id/analysis` | `GET` | Read analysis |
| `/prescriptions/:id/verification` | `GET` | Read verification state |
| `/prescriptions/:id/verification/fields` | `PATCH` | Update field verification |
| `/prescriptions/:id/verification/submit` | `POST` | Submit patient verification |
| `/prescriptions/:id/verification/status` | `GET` | Read verification status |
| `/prescriptions/:id/explanations` | `GET`, `POST` | Read/generate explanation |
| `/prescriptions/:id/medication-schedules/generate` | `POST` | Generate eligible medication schedules |
| `/medication-schedules` | `GET` | List schedules |
| `/medication-schedules/:id` | `GET`, `PATCH` | Read/update schedule |
| `/medication-schedules/:id/{confirm,pause,resume,cancel}` | `POST` | Manage schedule |
| `/medication-reminders/today` | `GET` | Today's reminders |
| `/medication-reminders/:reminderId/{mark-taken,mark-skipped}` | `POST` | Record reminder outcome |
| `/notifications` | `GET`; `/:id/read` `PATCH` | Read/mark in-app notifications |
| `/medication-adherence` | `GET` | Adherence records |
| `/medication-adherence/{summary,history}` | `GET` | Adherence summary/history |
| `/medication-adherence/:id` | `GET` | Read adherence record |
| `/guardian` | `GET`, `POST`, `PATCH`, `DELETE` | Manage guardian details |
| `/guardian/consent` | `PATCH` | Set/revoke guardian notification consent |
| `/guardian-notifications` | `GET` | Read guardian notification history |
| `/voice-assistant/message` | `POST` | Send a patient voice-assistant message |
| `/voice-assistant/conversations` | `GET` | List conversations |
| `/voice-assistant/conversations/:id` | `GET`, `DELETE` | Read/delete conversation |
| `/doctors` | `GET` | Discover approved doctors |
| `/consultations` | `GET`, `POST` | List/request consultations |
| `/consultations/:id` | `GET` | Read consultation |
| `/consultations/:id/cancel` | `PATCH` | Cancel a consultation request |
| `/pharmacies` | `GET` | Discover approved pharmacies |
| `/orders` | `GET`, `POST` | List/create eligible prescription orders |
| `/orders/:id` | `GET` | Read owned order |
| `/orders/:id/{accept-quotation,reject-quotation,cancel}` | `POST` | Respond to quotation/cancel order |

## Doctor

Base: `/api/v1/doctor` (approved doctor access token required)

| Path | Methods | Purpose |
|---|---|---|
| `/dashboard`, `/profile`, `/availability` | `GET`; profile `PATCH`, availability `PUT` | Dashboard and doctor profile/availability |
| `/consultations` | `GET` | List consultation requests |
| `/consultations/:id` | `GET` | Read authorized consultation |
| `/consultations/:id/status` | `PATCH` | Update consultation status |
| `/consultations/:id/notes` | `POST` | Add consultation note |
| `/consultations/:id/documents/:docId` | `GET` | Read authorized consultation document |
| `/patients` | `GET` | List doctor-linked patients |
| `/prescriptions` | `GET`, `POST` | List/create doctor-issued prescriptions |
| `/notifications` | `GET` | Read doctor notifications |

## Pharmacy

Base: `/api/v1/pharmacy` (approved pharmacy access token required)

| Path | Methods | Purpose |
|---|---|---|
| `/dashboard`, `/profile` | `GET`; profile `PATCH` | Dashboard and pharmacy profile |
| `/notifications` | `GET`; `/:id/read` `PATCH` | Read/mark notifications |
| `/inventory` | `GET`, `POST` | List/add inventory |
| `/inventory/:id` | `GET`, `PATCH`, `DELETE` | Read/update/deactivate inventory item |
| `/orders` | `GET` | List pharmacy orders |
| `/orders/:id` | `GET` | Read assigned order |
| `/orders/:id/prescription-file` | `GET` | Read order's authorized prescription file |
| `/orders/:id/review` | `PATCH` | Review order |
| `/orders/:id/quotation` | `POST` | Send quotation |
| `/orders/:id/status` | `PATCH` | Update order status |
| `/orders/:id/delivery` | `PATCH` | Update manual delivery details |

## Admin

Base: `/api/v1/admin` (admin access token required)

| Path | Methods | Purpose |
|---|---|---|
| `/dashboard` | `GET` | Dashboard statistics |
| `/pharmacies` | `GET` | List pharmacies |
| `/pharmacies/:id/approve` | `PATCH` | Approve pharmacy |
| `/pharmacies/:id/suspend` | `PATCH` | Suspend pharmacy |
| `/doctors` | `GET` | List doctors |
| `/doctors/:id` | `GET` | Read doctor details |
| `/doctors/:id/documents/:docId` | `GET` | Read private verification document |
| `/doctors/:id/{approve,reject,suspend}` | `PATCH` | Manage doctor approval status |
| `/orders` | `GET` | List all orders |
| `/orders/:id` | `GET` | Read order details |

Admin user/patient management, analytics, and issue-reporting endpoints are not implemented. See the [current limitations](./architecture.md#incomplete-areas).

## AI service (internal)

FastAPI is intended to be called by Express, not directly by the browser:

- `GET /health`
- `POST /api/v1/prescription/analyze`
- `POST /api/v1/prescription/explain`
- `POST /api/v1/voice-assistant/respond`

FastAPI publishes interactive schemas at `/docs` while enabled. Restrict its network exposure in production.


