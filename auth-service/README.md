# Auth service

Owns signup, login, refresh, logout, and user profile APIs. It listens on
`AUTH_SERVICE_PORT` (default `3001`) and currently uses the existing tenders
PostgreSQL database for the users table.

```bash
pnpm install --frozen-lockfile
pnpm run start:dev
```

Set local values in `.env`; start the shared PostgreSQL infrastructure from
`procure-x-backend/compose.yaml` before using the API.
