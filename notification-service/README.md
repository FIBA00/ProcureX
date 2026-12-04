# Notification service

Consumes tender and sealed-bid events from RabbitMQ and serves the notification
list and SSE endpoints over HTTP on `NOTIFICATION_SERVICE_PORT` (default
`3004`).

```bash
pnpm install --frozen-lockfile
pnpm run start:dev
```

Set `RABBITMQ_URL`, `RABBITMQ_QUEUE`, and the JWT settings in `.env`.
