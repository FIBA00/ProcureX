# ProcureX services

The backend runs as four independent services in their own folders. Each
service has its own `package.json` and `pnpm-lock.yaml`; there is no shared
package workspace. Traefik is the HTTP entry point and S3-compatible storage
runs as a separate infrastructure service.

| Service folder | Application started |
|---|---|
| `auth-service/` | Auth service |
| `billing-service/` | Billing service |
| `notification-service/` | Notification API and worker |
| `tenders-service/` | Tenders service |

Traefik listens on `http://localhost:8000` and routes `/api/v1/auth`,
`/api/v1/tenders`, `/api/v1/vendors`, and `/api/v1/notifications` to the
appropriate services. Use `http://localhost:8000/api/v1` as the frontend API
base URL. Billing is an internal TCP service called by tenders.

The independent SeaweedFS service exposes its S3 API at
`http://localhost:8333` and its master UI/API at `http://localhost:9333`. It
persists data in its own Docker volume and initializes separate tender,
billing-invoice, and notification-attachment buckets. Its access key and secret
are configured in `infra/compose-env/seaweedfs.env`; the example
credentials are for local development only.

The Compose stack, build definition, and infrastructure environment files are
in `infra/`. Run the full stack, including building the service
containers, with:

```bash
./start-all-services.sh
```

Make sure Docker is running. The script creates a local `.env` file from its
example if one is missing, then starts the services. Press `Ctrl+C` to stop
them. To remove the containers but keep saved database and file data, run:

```bash
docker compose --env-file infra/compose-env/seaweedfs.env \
  -f infra/compose.yaml down
```

Apply the auth service's user migrations before the tender migration that
creates the vendor foreign key. Migrations are not run automatically at
startup. Auth and tenders currently use the same PostgreSQL database because
the vendor table has a foreign key to auth users; replacing that cross-service
foreign key is required before separating their databases.

The frontend is started separately:

```bash
cd procure-x-frontend
pnpm install --frozen-lockfile
pnpm dev
```

Set `NEXT_PUBLIC_API_URL=http://localhost:8000/api/v1` in
`procure-x-frontend/.env.local` before starting it. The frontend is available
at `http://localhost:3000`. RabbitMQ management is at
`http://localhost:15672` (local default login: `guest` / `guest`); the
SeaweedFS master UI/API is at `http://localhost:9333`. SeaweedFS's S3 API is
at `http://localhost:8333`.