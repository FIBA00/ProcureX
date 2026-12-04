# Gateway service

Exposes the public HTTP API on `PORT` (default `8000`) and proxies auth,
tenders/vendors, and notification routes to their service URLs.

```bash
pnpm install --frozen-lockfile
pnpm run start:dev
```

Set `AUTH_SERVICE_URL`, `TENDERS_SERVICE_URL`, and `NOTIFICATION_SERVICE_URL`
in `.env`. The gateway does not own application data or database migrations.
