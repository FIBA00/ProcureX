# ProcureX services

The backend is available as five independent service folders at the repository
root. Each folder has its own `package.json` and `pnpm-lock.yaml`; there is no
shared package workspace.

| Service folder | Application started |
|---|---|
| `auth-service/` | Auth service |
| `billing-service/` | Billing service |
| `notification-service/` | Notification API and worker |
| `tenders-service/` | Tenders service |
| `gateway-service/` | Public HTTP gateway |

The gateway listens on `http://localhost:8000/api` and forwards auth,
tenders/vendors, and notification API requests to their respective services.
Use it as the frontend API base URL. Billing is an internal TCP service called
by tenders; it is not exposed as an HTTP route through the gateway.

Run all services and the shared local infrastructure with:

```bash
./start-all-services.sh
```

The shared Compose configuration and its environment files are in
`infrastructure/`. The script creates ignored local environment files from the
checked-in examples without overwriting existing configuration, installs
dependencies from each service's lockfile when needed, starts Docker Compose
infrastructure once, and launches each service in development mode. Press
`Ctrl+C` to stop the service processes; the infrastructure containers stay up.
Use `./start-all-services.sh --skip-infra` when the infrastructure is already
running.