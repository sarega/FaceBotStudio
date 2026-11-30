# Railway Deploy Runbook

## Services
- `FaceBotStudio` web service
- `Postgres` database service
- `Redis` database service

## Required variables on the web service
- `DATABASE_URL`
- `PGSSLMODE=require` (Railway private Postgres TLS; use `verify-full` only when a trusted CA is configured)
- `REDIS_URL`
- `OPENROUTER_API_KEY`
- `PAGE_ACCESS_TOKEN`
- `FACEBOOK_APP_SECRET` (recommended)
- `APP_URL`
- `TRUST_PROXY` (explicit in production, for example `1`)
- `ADMIN_USER`
- `ADMIN_PASS`
- `DB_PATH` (temporary fallback during SQLite -> Postgres transition)
- `APP_RUNTIME` (optional; default is `all`)
- `CHECKIN_ACCESS_SESSION_TTL_MINUTES` (optional; default `120`)
- `JSON_BODY_LIMIT` (optional; default `256kb`)
- `CSRF_ALLOWED_ORIGINS` (optional comma-separated origin allow-list)
- `DIRECT_TICKET_SECRET` (required only when `PUBLIC_DIRECT_TICKETING_ENABLED=1`; public direct ticketing remains disabled until this generated secret is configured)

## Database migration
Run after pulling a new version that changes the schema:

```bash
npm run db:migrate
```

The migration runner will:
- create the `schema_migrations` table
- apply SQL files from `backend/db/migrations`
- bootstrap Postgres from the legacy SQLite file if Postgres is still empty
- seed default settings that are missing

## Deploy sequence
1. Ensure `DATABASE_URL` and `REDIS_URL` are connected to the web service.
2. For a single-service deploy, keep start command as `npm run start`.
3. Deploy the latest commit.
4. Verify `/api/health` returns `database: postgres`.
5. Verify `/api/health` reports `queue: redis` when Redis is available.
6. Test registration creation.
7. Test ticket preview/download.
8. If `FACEBOOK_APP_SECRET` is configured, confirm Meta webhook signature verification passes.
9. Test Facebook webhook verification and a live message.
10. Confirm the Facebook outbound row is claimed and reaches `sent` in `notification_deliveries`.

## Production acceptance gate

Do not approve the release until all of these checks are recorded:

- `/api/ready` returns HTTP 200 with `database: postgres` and `redis: ok`.
- A registration can be created, cancelled, checked in, and recovered through the public flow.
- Private channel/admin-agent media returns 404 without staff auth or a valid short-lived token.
- A backup is restored into a separate database and the restored event, registrations, messages, and settings are readable.
- A load/soak test covers login, public registration, public chat, admin registration list, and webhook retry paths.
- Customer flows are checked on a real iOS Safari and Android Chrome device; admin flows are checked at 1280x800.

## Optional split runtime
When ready to separate web and worker services:

1. Web service:
   - Start command: `npm run start:web`
   - `APP_RUNTIME=web`
2. Worker service:
   - Start command: `npm run start:worker`
   - `APP_RUNTIME=worker`
3. Both services must share the same `DATABASE_URL`, `REDIS_URL`, and app secrets.

## Runtime notes
- Use Node.js 22.12 or newer for Puppeteer. CI uses Node.js 24. Check the Node version in both Railway service build logs before release.
- Login and webhook rate limiting use Redis when available, with in-memory fallback.
- Facebook inbound webhook events are deduplicated before processing.
- Facebook bot replies and inbox admin ticket/reply actions are queued in `notification_deliveries` with retry/backoff; the worker must be running for delivery.
- If Redis is unavailable, the app falls back to inline processing.
- Document embedding jobs generate local vectors through OpenRouter; `EMBEDDING_HOOK_URL` is optional and only mirrors payloads outward.
- In `NODE_ENV=production`, startup now fails fast for invalid security config (for example missing `TRUST_PROXY`, invalid `APP_URL`, invalid `SESSION_TTL_DAYS`, or missing worker `OPENROUTER_API_KEY`).

## Rollback notes
- Keep the SQLite volume in place during Sprint 1.
- If Postgres startup fails, unset `DATABASE_URL` to fall back to SQLite temporarily.
- Do not remove the SQLite volume until the Postgres cutover is fully validated.
- Treat SQLite fallback as a recovery/development mode, not the final multi-instance production database.
