# Billing service

Owns billing RPC and invoice persistence. It listens for TCP requests on
`BILLING_SERVICE_PORT` (default `3002`).

```bash
pnpm install --frozen-lockfile
pnpm run start:dev
```

Set local values in `.env`. Billing PostgreSQL migrations are managed by this
service using `src/data-source.ts`.
