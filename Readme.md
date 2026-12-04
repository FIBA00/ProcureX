# ProcureX services

The backend is available as five independent service folders at the repository
root. Each folder has its own `package.json` and `pnpm-lock.yaml`; there is no
shared package workspace.

| Service folder | Application started |
|---|---|
| `auth-service/` | Auth service |
| `billing-service/` | Billing service |
| `notification-service/` | Notification worker |
| `tenders-service/` | Tenders service |
| `gateway-service/` | Tenders gateway |

Run all services and the shared local infrastructure with:

```bash
./start-all-services.sh
```

The script creates ignored local `.env` files from the checked-in examples
without overwriting existing configuration, installs dependencies from each
service's lockfile when needed, starts Docker Compose infrastructure once, and
launches each service in development mode. Press `Ctrl+C` to stop the service
processes; the infrastructure containers stay up. Use
`./start-all-services.sh --skip-infra` when the infrastructure is already
running.