# Jeemno API

See the [root README](../README.md) for setup and deployment.

- All routes start with `/api`. Swagger is at `/api` in development, and in
  production when `ENABLE_API_DOCS=true`.
- `/api/auth`: register, login, refresh, account and invites. Bearer tokens only.
- `/api/staff/restaurants/:id`: everything staff do, checked against the
  caller's role in that restaurant.
- `/api/public/qr/:token`: everything a guest does.
- `/api/health`: for uptime checks.
- Socket.IO namespace `/live`: says what changed. Clients then fetch it, so no
  order data travels over the socket.

Rules worth knowing before changing code:

- Money is an integer in minor units (paise). Tax rates are in basis points.
- Dish name, price and tax rate are copied onto the order when it is placed.
- Anything that changes a table's bill takes that table's row lock first.
- An order carries an idempotency key, so a retry never orders twice.
- Report days follow the restaurant's time zone.

```bash
npm run lint
npm test
```

The end-to-end tests need a separate, migrated PostgreSQL database:

```bash
DATABASE_URL=postgresql://postgres@localhost:5432/jeemno_test JWT_SECRET=test-secret-test-secret-test-secret npm run test:e2e
```
