# Deployment, security, and recovery preparation

This is a deployment checklist, not a claim that a production environment has been provisioned or tested. The repository currently has no Docker/Compose or deployment manifests. Validate every item in a non-production environment first.

## Deployment topology

- Serve the built `client/dist` as a static site over HTTPS.
- Run Express behind a trusted reverse proxy/load balancer; expose only the required API routes.
- Run FastAPI on an internal network reachable by Express through `AI_SERVICE_URL`. Do not expose it directly to the public internet.
- Keep MongoDB private and reachable only by the backend and authorized operations tooling.
- Use a persistent private volume for local prescription storage, or configure the Cloudinary provider and its access/retention controls.
- Use a process supervisor/platform health checks for backend and AI restarts. Configure request/body/time limits at the reverse proxy consistently with application limits.

## Environment and secret checklist

1. Set `NODE_ENV=production`, `PORT`, `CLIENT_ORIGIN`, and `MONGODB_URI` in the server environment.
2. Generate independent, high-entropy `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` values. Do not use the development fallback values or reuse keys across environments.
3. Set `AI_SERVICE_URL` to the private service address. Configure the AI service's production `ENVIRONMENT`, `ALLOWED_ORIGINS`, provider, upload/page limits, and timeout.
4. Set `VITE_API_BASE_URL` to the public HTTPS API base (ending in `/api/v1`) at frontend build time.
5. Configure SMTP/Twilio or Cloudinary only after creating the corresponding provider account and reviewing credentials, permissions, privacy, and retention.
6. Store secrets in the hosting platform's secret manager. Do not bake them into images, static assets, build logs, or repository files.
7. Seed the initial admin using short-lived `ADMIN_NAME`, `ADMIN_EMAIL`, and strong `ADMIN_PASSWORD` values; unset them afterward.

The AI service may send prescription content to Gemini when configured. Treat prescription images and extracted data as sensitive health information; review provider terms, legal basis/consent, and retention before enabling external inference. A local/rule-based provider is not a substitute for clinical-grade verification.

## Pre-release checks

- Run backend tests, AI tests, frontend build, and frontend lint (see the [README](../README.md)).
- Confirm database connectivity and verify the backend's `database.status` is `connected`; do not use process liveness alone as readiness.
- Verify public registration/login, role authorization, account approval, private file access, and cross-account ownership boundaries with test data.
- Verify CORS permits only intended web origins; require TLS; inspect reverse-proxy and application logs for sensitive fields or credentials.
- Confirm upload size limits at the proxy, Express, and AI-service layers. Confirm uploaded documents are not publicly reachable.
- Review rate limiting, password/token lifetimes, logging, deletion/retention, dependency updates, and incident-response ownership.
- Do not use real patient data until privacy/security review, provider agreements, and operational safeguards are approved.

## Backups and recovery

Plan backups for **both** MongoDB and prescription files. A database-only backup cannot recover locally stored documents; a file-only backup cannot restore their records and permissions.

1. Determine the actual private storage directory from the server storage configuration and back it up consistently with MongoDB.
2. Use encrypted, access-controlled backup storage with documented retention and deletion periods. Treat archives as sensitive health records.
3. Example MongoDB archive creation in PowerShell (set `MONGODB_URI` securely in the current environment first):

   ```powershell
   mongodump --uri="$env:MONGODB_URI" --archive="prescription-backup.archive.gz" --gzip
   ```

4. Restore only into an isolated staging database first:

   ```powershell
   mongorestore --uri="$env:MONGODB_RESTORE_URI" --archive="prescription-backup.archive.gz" --gzip
   ```

5. Restore the matching protected-file backup, then verify record-to-file references, account authorization, and representative workflows.
6. Record backup frequency, retention, recovery owner, and measured recovery time. A backup is not verified until restore has been tested.

These are example MongoDB Database Tools commands; configure encryption, destination permissions, and a tested restore procedure for the target environment. Do not overwrite production data during a recovery drill.

## Health and rollout

- `GET /api/v1/health`: require a running backend **and** connected database.
- `GET /api/v1/ai/health`: verify backend-to-AI connectivity if AI features are enabled.
- `GET /health` on FastAPI: service liveness/capability endpoint.
- Roll out first to a non-production environment with synthetic data. Exercise the [manual checklist](./MANUAL-TESTING.md), including backup restoration, before a production release.

No hosted deployment, real provider delivery, or restore drill has been performed as part of this repository change.

