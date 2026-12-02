# MediScript AI service

FastAPI service used by the Express backend for prescription document analysis, multilingual explanations, and patient voice-assistant responses. It is not a medical decision-maker or source of persistent patient records.

## Local setup (PowerShell)

From `ai-service\`:

```powershell
python -m venv venv
.\venv\Scripts\python.exe -m pip install -r requirements.txt
Copy-Item .env.example .env
.\venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

Health and interactive API documentation:

- `GET http://localhost:8000/health`
- `http://localhost:8000/docs`

The Express service calls this service using `AI_SERVICE_URL` (default `http://127.0.0.1:8000`). In production, keep this service on a private network and do not expose it directly to the public internet.

## Configuration and providers

Copy `.env.example` to `.env`. Important settings include:

- `AI_PROVIDER`: selected clinical text provider (for example `gemini`, `rule-based`, or `mock`)
- `OCR_ENGINE`: OCR selection (`auto`, `gemini`, `heuristic`, or `mock`)
- `GEMINI_API_KEY`: optional credential for configured Gemini integration
- `MAX_PDF_PAGES`, `MAX_FILE_SIZE_MB`, and `AI_REQUEST_TIMEOUT`: resource limits
- `ALLOWED_ORIGINS`: allowed origins

Provider behavior depends on settings and available credentials. Rule-based fallback is not equivalent to a clinical-grade OCR/translation service. If Gemini is enabled, uploaded prescription content may be sent to Google; review privacy, consent, and retention requirements before using real patient records.

## Implemented API groups

- `POST /api/v1/prescription/analyze` — analyze an uploaded prescription document
- `POST /api/v1/prescription/explain` — generate a patient-facing explanation
- `POST /api/v1/voice-assistant/respond` — return a constrained assistant response
- `GET /health` — liveness and advertised capability status

The Express backend is the intended client-facing gateway. See the [API reference](../docs/API_REFERENCE.md) for the application API.

## Tests

From `ai-service\`:

```powershell
.\venv\Scripts\python.exe -m pytest -q
```

Automated tests do not establish OCR accuracy or validate external provider accounts, privacy agreements, or production hosting.
