# Tenders service

Owns tender, bid, vendor, analytics, and outbox operations. It serves HTTP on
`TENDERS_SERVICE_PORT` (default `3003`), requests billing over TCP, publishes
events to RabbitMQ, and stores tender documents in S3-compatible storage.

```bash
pnpm install --frozen-lockfile
pnpm run start:dev
```

Set the database, billing, RabbitMQ, JWT, and S3 values in `.env`. Apply the
auth service's user migrations before the tender migration that creates the
vendor foreign key. In the Compose setup, S3-compatible object storage is
provided separately and the `procurex-tender-documents` bucket is initialized
for direct browser uploads.
