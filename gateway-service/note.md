# Local Development Troubleshooting Notes

This note records the startup, migration, dependency-injection, and HTTP issues encountered while bringing up the tender workflow locally. It describes the root causes, the code-level details that were easy to miss, and a repeatable way to start and test the current apps.

## 1. PostgreSQL FDW option syntax

The first migration error was:

```text
syntax error at or near "fetch_size"
```

The `CREATE SERVER ... OPTIONS` list was missing a comma between `dbname` and `fetch_size`. Every option in the list must be comma-separated:

```sql
CREATE SERVER IF NOT EXISTS billing_remote_server
FOREIGN DATA WRAPPER postgres_fdw
OPTIONS (
    host 'billing-db',
    port '5432',
    dbname 'procurex_billing_db',
    fetch_size '200',
    use_remote_estimate 'true'
);
```

The corresponding TypeScript migration is [SetupPostGresFdw](./apps/tenders-gateway/src/migrations/1796221803322-SetupPostGresFdw.ts).

**Mitigation:** When PostgreSQL reports a syntax error near an option, inspect the SQL list delimiters first. Logging the exact SQL, as TypeORM did here, makes missing commas and quotes easier to find than looking only at the TypeScript template string.

## 2. Hostnames depend on where the connection originates

`localhost` means “this machine/container,” not “the other database.” The correct host and port depend on which process opens the connection:

| Connection | Host | Port | Reason |
|---|---|---:|---|
| TypeORM migration CLI on the host → tenders PostgreSQL | `localhost` | `5432` | Compose publishes tenders PostgreSQL as `5432:5432`. |
| Tenders PostgreSQL FDW → billing PostgreSQL | `billing-db` | `5432` | The FDW connection originates inside the tenders container and uses Compose DNS/internal port. |
| Billing migration CLI on the host → billing PostgreSQL | `localhost` | `5433` | Compose publishes billing PostgreSQL as `5433:5432`. |
| Tenders gateway process on the host → billing TCP service | `localhost` | `3002` | The Nest apps are run as host processes during local development. |

Using `localhost:5432` for the FDW made it connect back to the tenders database. PostgreSQL then reported that the configured billing database did not exist. Restarting a shell cannot fix a wrong connection target.

The gateway’s billing client target and the billing server’s bind address are separate concepts:

```text
BILLING_SERVICE_HOST=localhost       # address the gateway connects to
BILLING_SERVICE_BIND_HOST=0.0.0.0    # address the billing service listens on
BILLING_SERVICE_PORT=3002
```

Do not use `0.0.0.0` as a client destination. It is a bind address. If the Nest apps are later run inside Compose, the gateway’s target should become the billing service’s Compose hostname instead.

**Mitigation:** Write down the origin and destination for every connection before setting an environment variable. Avoid reusing one host variable for both a server bind address and a client target.

## 3. Compose environment variable names must match

Compose interpolates names from `compose.yaml`; a similarly named variable is not considered equivalent. An unset variable warning such as:

```text
The "TENDERS_DB_DB" variable is not set. Defaulting to a blank string.
```

means Compose did not find that exact key. The configured database variable in this project is `TENDERS_DB_NAME`; billing uses `BILLING_DB_NAME`.

The billing container has the host port mapping `5433:5432`: host-side tools use port `5433`, while other containers use port `5432`.

**Mitigation:** Keep `POSTGRES_DB`, health checks, and application configuration tied to the same `*_DB_NAME` variable. Use `docker compose config -q` to validate interpolation and `docker compose ps` to check health.

## 4. A TypeORM entity does not create its table

The outbox error was:

```text
relation "outbox_events" does not exist
```

The query originates in [OutboxRelayService.processOutbox](./apps/tenders-gateway/src/common/outbox/outbox-relay.service.ts), where the service executes:

```typescript
const outboxRepo = this.dataSource.getRepository(OutboxEntity);
const events = await outboxRepo.find({
    where: { status: OutboxStatus.Pending },
    order: { createdAt: 'ASC' },
    take: 20,
});
```

[OutboxEntity](./apps/tenders-gateway/src/common/outbox/outbox.entity.ts) maps that class to the table name `outbox_events`; it is not DDL. This app deliberately has `synchronize: false` in [database.config.ts](./apps/tenders-gateway/src/database.config.ts), so the database table must be created by a migration.

The baseline migration creates the outbox table. However, TypeORM was running all pending migrations in one transaction. When the FDW migration failed later, the log showed `ROLLBACK`, which undid the baseline table creation too. That is why the entity existed in code while the table was absent from PostgreSQL.

**Mitigation:** Run prerequisite migrations successfully before starting the app. Check the actual database, not just the entity:

```sql
SELECT to_regclass('public.outbox_events');
SELECT name FROM migrations ORDER BY id;
```

`to_regclass` should return `outbox_events`; the migration table should list the applied migration names.

## 5. The FDW target table must exist in the billing database

After correcting the FDW host, the error changed to:

```text
relation "public.invoices" does not exist
```

The foreign table `foreign_invoices` in the tenders database maps to `public.invoices` in the billing database. `ANALYZE foreign_invoices` contacts that remote relation, so creating the FDW server and foreign-table mapping is not enough: the remote table must exist first.

The billing app had an `InvoiceEntity` but no billing migration or billing TypeORM data source. A TypeORM CLI data source is separate from the gateway’s data source because the two migrations target different databases.

The fix added:

- [BillingDataSource](./apps/billing-service/src/data-source.ts), with host-side defaults `localhost:5433`.
- [CreateInvoicesTable](./apps/billing-service/src/migrations/1796250000000-CreateInvoicesTable.ts).
- Scripts `billing:migration:run` and `billing:migration:revert` in `package.json`.
- A `varchar(50)` status column to match the FDW foreign-table definition.

Run the billing migration before the tenders migration:

```bash
pnpm run billing:migration:run
pnpm run migration:run
```

**Mitigation:** The service that owns a table should own the migration that creates it. A consumer’s FDW migration should not be expected to create the remote service’s schema.

## 6. Duplicate baseline migrations

The migrations folder contained two full baseline migrations. The later one recreated the same enums and tables, so it would fail after the earlier baseline had succeeded.

The second baseline was converted to an additive migration that only adds the bids-to-tenders foreign key:

- Original: `1796242915643-BaselineProcureXSchema.ts`
- Current: [1796242915643-AddBidTenderForeignKey](./apps/tenders-gateway/src/migrations/1796242915643-AddBidTenderForeignKey.ts)

The `BidEntity` relation is explicitly non-nullable to agree with the original baseline schema.

**Mitigation:** Baseline migrations should be created once. Later schema changes should be small forward-only migrations; do not generate another full baseline into a directory that is already loaded by `migration:run`.

## 7. Nest dependency injection and TypeORM

The gateway initially failed with:

```text
Nest can't resolve dependencies of the PublishTenderHandler
... DataSource at index [0] is not available
```

The TypeORM CLI `DataSource` configures commands such as `migration:run`; it does not register a provider in Nest’s dependency-injection container. The Nest module needs `TypeOrmModule.forRoot(...)`, and feature repositories/entities are registered with `TypeOrmModule.forFeature(...)`.

The connection options now live in [database.config.ts](./apps/tenders-gateway/src/database.config.ts) and are shared between the CLI data source and the Nest module. Injected `DataSource` classes import from the server package:

```typescript
import { DataSource } from 'typeorm';
```

Do not import the injected class from `typeorm/browser/...`; Nest’s provider token must match the server `DataSource` token.

**Mitigation:** Distinguish “create a TypeORM object for CLI use” from “register TypeORM in Nest.” Share options, but still register the runtime provider through the module.

## 8. API URL, versioning, and selecting the right Nest app

The REST client uses:

```text
http://localhost:8000/api/v1
```

The gateway controller declares URI version `1`, but the app also needs to enable URI versioning and set the `api` global prefix. These are configured in [tenders-gateway main.ts](./apps/tenders-gateway/src/main.ts):

```typescript
app.setGlobalPrefix('api');
app.enableVersioning({ type: VersioningType.URI });
```

The actual routes are then `/api/v1/tenders...`.

`pnpm run start:dev` uses Nest’s default project, which is the starter `procure-x` app on port `3000`. That app is not the tender gateway or an orchestrator. Use the named scripts instead:

```bash
pnpm run start:billing-service
pnpm run start:notification-worker
pnpm run start:tenders-gateway
```

The gateway defaults to HTTP port `8000`; billing listens for TCP RPC on port `3002`; the notification worker connects to RabbitMQ. Start infrastructure first:

```bash
docker compose up -d
```

Then run the three Nest apps in separate terminals. The `procure-x` scaffold can remain in the repository, but it does not need to be running for this workflow.

If Nest reports `EADDRINUSE`, a process already owns that port. Check the exact listener before starting another copy:

```bash
ss -ltnp '( sport = :8000 or sport = :3002 )'
```

Do not stop an unknown process; either stop the specific app you started or choose another port and update the REST client base URL.

## 9. Routes and CQRS metadata

Two other missing metadata pieces caused HTTP 500 responses after the server was reachable:

1. The billing controller method had no `@Get(':id/billing')` decorator.
2. `GetTenderBillingHandler` was a provider but lacked `@QueryHandler(GetTenderBillingQuery)`.

Both are required: a method needs a route decorator to be reachable over HTTP, and a CQRS handler needs the matching query/command decorator for the bus to discover it.

The analytics entity used `@ViewColumn` but had no `@ViewEntity` decorator. Without entity metadata, TypeORM raised:

```text
EntityMetadataNotFoundError: No metadata for "TenderAnalyticsViewEntity" was found.
```

It is now marked as a materialized view with synchronization disabled, since the migration creates the database object:

```typescript
@ViewEntity({
    name: 'tender_analytics_mv',
    materialized: true,
    synchronize: false,
})
```

The analytics handler returns `find()` results instead of `findOneOrFail()`, so an empty development database returns `[]` rather than a 500.

The billing SQL also had tokens concatenated together (`... "paidAt"FROM tenders tLEFT JOIN ...`). SQL keywords need whitespace boundaries. The query is now formatted across lines in [GetTenderBillingHandler](./apps/tenders-gateway/src/tenders/queries/handlers/get-tender-billing.handler.ts).

## 10. REST client request formatting and test data

The `Authorization` headers in the publish and seal requests were malformed by putting `Content-Type` and `Authorization` on one line. Keep each HTTP header on its own line:

```http
POST {{baseUrl}}/tenders/{{tenderId}}/publish
Content-Type: application/json
Authorization: Bearer {{officerToken}}

{}
```

The client creates a draft tender through `POST /api/v1/tenders` before requesting an upload URL or exercising publish, bid, and billing operations. Its response ID is referenced by later requests, so run the create request first. Creating and publishing are restricted to authenticated procurement officers or admins; the procurement officer ID is taken from the verified JWT, not the request body.

The primary connection check is:

```http
GET http://localhost:8000/api/v1/tenders
Accept: application/json
```

Then try analytics and billing:

```http
GET http://localhost:8000/api/v1/tenders/analytics
GET http://localhost:8000/api/v1/tenders/00000000-0000-0000-0000-000000000001/billing
```

During verification, all three returned HTTP 200; analytics and billing returned `[]` because no sample tender/invoice rows existed. Requests that call S3 also require valid local S3 configuration.

## 11. Current local runbook

From `procure-x-backend/` (the backend package root):

```bash
# Infrastructure
docker compose up -d

# Apply schema in the owning database first, then the consumer database
pnpm run billing:migration:run
pnpm run migration:run
```

In three terminals:

```bash
pnpm run start:billing-service
```

```bash
pnpm run start:notification-worker
```

```bash
pnpm run start:tenders-gateway
```

Open [client.http](./client.http) in a REST Client extension and send the requests. For connection failures, check that the gateway process is actually listening on the configured port before investigating the request path:

```bash
curl -i http://localhost:8000/api/v1/tenders
```

## 12. Verification notes

The following checks succeeded during the fixes:

- Before the latest `docker compose down -v`, billing and tenders migrations had completed. That command removed their volumes, so both databases are now empty and their migrations are pending again.
- `outbox_events` and `foreign_invoices` existed in the tenders database after migrations.
- Billing database contained `public.invoices` with a `varchar` status column matching the FDW definition.
- Nest builds succeeded for the gateway and billing service.
- The gateway started, and the versioned root, analytics, and billing URLs returned HTTP 200.

The repository’s unit test command had existing sample/controller failures (stale `getHello` expectations and a test module missing CQRS providers). Those are separate from the migration and HTTP startup issues described above.

## 13. Creating migrations and handling Docker database volumes

For the step-by-step workflow—including what to edit first for a new column,
exact commands, safe non-null/backfill changes, and how to verify the result—see
the separate [Database Migration Guide](./migration-guide.md). The notes below
capture the Docker-volume and existing-project-specific gotchas.

### Do not use `down -v` for a normal restart

From `procure-x-backend/`:

```bash
# Stop/remove containers and the Compose network, but keep database and MinIO data
docker compose down

# Start the stack again with the same named volumes
docker compose up -d
```

`docker compose down -v` also deletes the named volumes, including
`tenders_db_data`, `billing_db_data`, `rabbitmq_data`, and `minio_data`. This
permanently removes the local database rows, RabbitMQ state, and MinIO objects
stored in those volumes unless they were backed up. A later `docker compose up -d`
creates empty databases; it does not restore the data or apply migrations.

If the databases were intentionally reset with `down -v`, start the services and
replay the existing migrations in dependency order:

```bash
docker compose up -d
pnpm run billing:migration:run
pnpm run migration:run
```

Run billing first: the tenders FDW migration creates and analyzes
`foreign_invoices`, which requires the billing database's `public.invoices` table
to exist. The FDW SQL lives in
[SetupPostGresFdw](./apps/tenders-gateway/src/migrations/1796221803322-SetupPostGresFdw.ts);
it is intentionally separate from generated entity migrations because
[ForeignInvoicesEntity](./apps/tenders-gateway/src/tenders/entities/foreign-invoice.entity.ts)
has `synchronize: false`.

### Generate an incremental migration

TypeORM compares entity metadata with the **current database schema**. It does not
replay pending migration files to infer the schema. Therefore, do not generate a
new migration against an empty database when baseline migrations already exist:
TypeORM will try to generate all missing tables again, causing duplicate-table
errors when the pending baseline migrations run.

Before generating a migration, bring the target database up to date using its
existing migrations, then change the entity and generate the next incremental
migration. From `procure-x-backend/`, use:

```bash
# Tenders database
pnpm run migration:generate apps/tenders-gateway/src/migrations/AddExampleFeature

# Billing database
pnpm exec typeorm-ts-node-esm migration:generate \
  apps/billing-service/src/migrations/AddExampleFeature \
  --dataSource apps/billing-service/src/data-source.ts
```

Replace `AddExampleFeature` with a descriptive migration name before running the
command. The current tenders sequence is baseline schema, analytics view, FDW,
bids-to-tenders foreign key, then users. Billing has its own invoices migration.
Each data source tracks its migrations separately.

Review the generated SQL before applying it. Use `migration:show` to see which
migrations are pending:

```bash
pnpm exec typeorm-ts-node-esm migration:show \
  --dataSource apps/tenders-gateway/src/data-source.ts
pnpm exec typeorm-ts-node-esm migration:show \
  --dataSource apps/billing-service/src/data-source.ts
```

Keep migrations owned by their database: billing schema changes go in billing
migrations, while the FDW server and foreign table remain in the tenders
migrations. Do not regenerate or replace a baseline to represent a later
entity-only change.
