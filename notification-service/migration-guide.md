# ProcureX Database Migration Guide

This guide is the practical workflow for changing the ProcureX database schema.
It covers the tenders database and the separate billing database.

## The short version

For a normal schema change, work in this order:

1. Decide which service owns the table.
2. Change that service's TypeORM entity.
3. Make sure that database is running and already has all existing migrations.
4. Generate a new migration by comparing the entity to the current database.
5. Review the generated SQL and its rollback.
6. Apply the migration to the correct database.
7. Verify the database schema and application behavior.
8. Commit the entity and migration together.

**Changing an entity does not change the database.** This project has
`synchronize: false`; a migration is required to apply schema changes.

## 1. Choose the database owner

| Table or schema | Owner | Data source | Host port when CLI runs on your machine |
|---|---|---|---:|
| Tenders, bids, envelopes, users, outbox, analytics | Tenders gateway | `apps/tenders-gateway/src/data-source.ts` | `5432` |
| Invoices | Billing service | `apps/billing-service/src/data-source.ts` | `5433` |
| `foreign_invoices` and FDW server/mapping | Tenders database, but reads billing | Tenders data source | `5432` |

Change a table in the service that owns it. For example, add an invoice column
in the billing `InvoiceEntity` and create a **billing** migration. Do not create
the invoice column in the tenders migration just because the tenders database
queries it through FDW.

## 2. Start and check the databases

Run commands from the backend package root, `procure-x-backend/`:

```bash
docker compose up -d
docker compose ps
```

Wait until both `tenders-db` and `billing-db` are healthy. Host-side migration
commands connect to `localhost:5432` for tenders and `localhost:5433` for
billing. The billing port is `5433` on your machine even though its port inside
Compose is `5432`.

Do not use `docker compose down -v` to restart the stack. The `-v` option deletes
the database volumes and their data. `docker compose down` keeps the volumes.

## 3. Check migration status before changing anything

From `procure-x-backend/`, show applied and pending migrations:

```bash
# Tenders database
pnpm exec typeorm-ts-node-esm migration:show \
  --dataSource apps/tenders-gateway/src/data-source.ts

# Billing database
pnpm exec typeorm-ts-node-esm migration:show \
  --dataSource apps/billing-service/src/data-source.ts
```

If existing migrations are pending, apply them before generating a new
migration. TypeORM generation compares entity definitions with the **live
database schema**. It does not use pending migration files as the current
schema. Generating against a fresh or outdated database can produce duplicate
`CREATE TABLE` statements or other changes that already exist in migrations.

## 4. Example: adding a nullable column

Suppose `tenders` needs an optional `description`.

### Step 4.1: Change the entity first

Edit `apps/tenders-gateway/src/tenders/entities/tender.entity.ts`:

```typescript
@Column({ type: 'text', nullable: true })
description?: string;
```

The entity describes the schema the application expects. It has not changed
PostgreSQL yet.

### Step 4.2: Generate the migration for the owning database

Since `TenderEntity` belongs to the tenders database, generate with the tenders
data source:

```bash
pnpm run migration:generate -- \
  apps/tenders-gateway/src/migrations/AddTenderDescription
```

The script already supplies the tenders `--dataSource`. The `--` separates
pnpm's script options from the migration name. Use a descriptive name, such as
`AddTenderDescription`, not `UpdateDatabase`.

For a billing entity instead, use the billing data source explicitly:

```bash
pnpm exec typeorm-ts-node-esm migration:generate \
  apps/billing-service/src/migrations/AddInvoiceDescription \
  --dataSource apps/billing-service/src/data-source.ts
```

Generation writes a timestamped TypeScript file into that service's migrations
directory. If it says “No changes in database schema were found,” check that:

- You changed the correct entity.
- That entity is included in the selected data source.
- You used the data source for the database that owns the table.
- The database is at the expected migration level.

### Step 4.3: Review the generated migration

Open the new file before running it. For the example, the migration should add a
nullable `description` column to `tenders`; it should not recreate the whole
schema or modify unrelated tables.

Check both methods:

- `up()` applies the change.
- `down()` reverses that change.

If the generated SQL is surprising, **do not run it**. First check the entity,
data source, live database, and pending migrations. Never delete or rewrite an
already-applied migration to make a new change.

### Step 4.4: Apply the migration

```bash
# Tenders database
pnpm run migration:run

# Billing database (use this instead for a billing migration)
pnpm run billing:migration:run
```

Run only the command for the database that owns the migration. If a change
requires migrations in both databases, apply each service's migrations to its
own database.

### Step 4.5: Verify

Show migration status again:

```bash
pnpm exec typeorm-ts-node-esm migration:show \
  --dataSource apps/tenders-gateway/src/data-source.ts
```

The new migration should no longer be pending. You can also inspect the table
in your database client or query PostgreSQL:

```sql
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'tenders'
  AND column_name = 'description';
```

Then run the relevant application type-check/build and exercise the feature.
Commit the entity and migration in the same change.

## 5. Adding a non-null column to a table with existing rows

Do not blindly add a required column with no default to a populated table:
PostgreSQL has no value to put in the new column for existing records.

Choose the data and rollout deliberately. Common options:

### Option A: A safe database default

If every old row should truly have the same value, add a default in the
migration. Keep the entity's default consistent if new application inserts
should also receive that value.

### Option B: Expand, backfill, then require

For a value that needs real per-row data:

1. Add the column as nullable.
2. Deploy code that can handle both `NULL` and populated values, or populate it.
3. Backfill existing rows with an intentional value.
4. Verify no rows remain `NULL`.
5. In a later migration, make the column `NOT NULL` and update the entity.

The invariant before making it non-null is:

```sql
SELECT count(*) FROM tenders WHERE new_column IS NULL;
```

It must return `0`. Do not invent a backfill value merely to make a migration
pass; choose one that preserves the domain meaning.

## 6. Renaming or removing a column

Treat renames and removals as data-affecting changes:

- **Rename:** use an explicit rename migration where possible. Do not assume
  that TypeORM will always infer a rename; it can interpret a rename as
  drop-and-add, which loses the old values.
- **Remove:** first confirm no deployed code reads or writes the column. Back up
  important data, then remove the property and drop the database column in a
  migration.
- Review the migration's `down()` method. A rollback after dropping data cannot
  restore the dropped values unless the migration explicitly preserved them.

For a zero-downtime production rollout, use an expand/migrate/contract sequence:
add the new structure, deploy compatible code and copy data, then remove the old
structure in a later release.

## 7. Applying the existing FDW migrations

The FDW setup is a special dependency because the tenders database references
the billing database's `public.invoices` table. Apply billing migrations first,
then tenders migrations:

```bash
pnpm run billing:migration:run
pnpm run migration:run
```

The FDW server and foreign table belong to the tenders database, while the
remote `invoices` table belongs to billing. The remote billing table must exist
before the FDW migration analyzes or queries the foreign table.

## 8. What each migration command does

Run these from `procure-x-backend/`:

| Command | Purpose |
|---|---|
| `pnpm run migration:generate -- <name>` | Compare tenders entities with the live tenders DB and generate SQL changes. It does **not** apply them. |
| `pnpm exec typeorm-ts-node-esm migration:generate <path/name> --dataSource apps/billing-service/src/data-source.ts` | Generate a migration for billing entities against the live billing DB. It does **not** apply it. |
| `pnpm run migration:run` | Apply pending tenders migrations. |
| `pnpm run billing:migration:run` | Apply pending billing migrations. |
| `pnpm run migration:revert` | Revert the most recently applied tenders migration. |
| `pnpm run billing:migration:revert` | Revert the most recently applied billing migration. |
| `pnpm exec typeorm-ts-node-esm migration:show --dataSource <data-source>` | Show which migrations are applied or pending for that data source. |
| `pnpm exec typeorm-ts-node-esm migration:create <path/name>` | Create a blank migration when you need to write custom SQL. It does not inspect entities or generate SQL. |

Avoid `migration:revert` as a casual undo button. It runs the latest migration's
`down()` method for that one database and may remove data or schema. Inspect the
migration and confirm the target database before reverting.

## 9. Resetting local Docker databases

Normal stop/start; data is retained:

```bash
docker compose down
docker compose up -d
```

Destructive reset; database, RabbitMQ, and RustFS/MinIO volume data is removed:

```bash
docker compose down -v
docker compose up -d
```

After an intentional reset, wait for the databases to be healthy, then replay
the migrations in dependency order:

```bash
pnpm run billing:migration:run
pnpm run migration:run
```

Do not generate migrations against the newly empty databases if the migration
files already contain the schema. Run the existing migrations first.

## 10. Checklist before opening a migration PR

- [ ] I changed the entity owned by the database I intend to migrate.
- [ ] I checked `migration:show` and applied prior migrations first.
- [ ] I generated against the correct live database/data source.
- [ ] I reviewed the generated `up()` SQL for unrelated or duplicate changes.
- [ ] I reviewed `down()` and considered whether it can lose data.
- [ ] Existing rows have a valid value before adding `NOT NULL`.
- [ ] I applied the migration to the correct local database.
- [ ] I verified the migration is applied and the resulting schema.
- [ ] I ran the relevant build/type-check and feature test.
- [ ] I committed the entity and migration together.
