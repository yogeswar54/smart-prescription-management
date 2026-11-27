# MediScript AI Service

Python FastAPI microservice for AI-powered prescription processing.

## Setup

```bash
# Create virtual environment
python -m venv venv

# Activate (Windows)
venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Configure environment
copy .env.example .env
```

## Run

```bash
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

## Health Check

```
GET http://localhost:8000/health
```

## API Documentation (auto-generated)

```
http://localhost:8000/docs
```

## Phase 1 Status

This is the Phase 1 skeleton. No AI processing is implemented yet.
Future phases will add OCR, extraction, explanation, and multilingual modules.
