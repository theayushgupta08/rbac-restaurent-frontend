# QR Restaurant Ordering & Management

A full-stack restaurant operations MVP for QR-based table ordering. Guests scan
a table code to browse the menu and place order rounds; restaurant staff manage
orders, kitchen progress, table sessions, and cash settlement from a shared
workspace.

## Features

- **Restaurant onboarding:** one-time owner and restaurant setup at `/setup`.
- **Restaurant-scoped access:** Owner/Admin, Kitchen, Waiter, and Cashier
  memberships are assigned per restaurant.
- **Menu configuration:** categories, availability, prices in integer minor
  units, and category/item tax rates.
- **QR table ordering:** each table has a high-entropy QR token; only its hash
  is stored. Guests can start or resume a table session and add multiple order
  rounds.
- **Reliable order submission:** idempotency keys protect against duplicate
  submissions; guests can cancel an order only while it is awaiting approval.
- **Kitchen workflow:** approve or reject incoming orders, then move accepted
  orders through preparation and ready states. Waiters can mark ready orders
  served.
- **Cashier workflow:** view open sessions, settle served orders in cash, and
  close the table session.
- **Tax and bill snapshots:** supports tax-inclusive or tax-exclusive pricing.
  Order item details and tax amounts are snapshotted for the final bill.
- **Daily sales:** cashier and Owner/Admin access to daily totals in the
  restaurant's configured time zone.
- **Printable paid bills:** the guest table page can display a closed session's
  bill for browser printing.
- **Live update foundation:** the API emits Socket.IO events for staff and
  session rooms. The current web UI refreshes order/session data by polling.

## Roles

| Role | Main capabilities |
| --- | --- |
| **Owner/Admin** | Configure restaurant, menu, tables, QR codes, and staff; approve orders; manage kitchen statuses; view and settle sessions; view daily sales. |
| **Kitchen** | Approve or reject orders and move accepted orders through preparation and ready states. |
| **Waiter** | View restaurant orders and mark ready orders served. Cannot settle or close sessions. |
| **Cashier** | View open table sessions, collect cash, close sessions, and view daily sales. |
| **Guest** | Use a table QR code to view the menu, submit order rounds, cancel pending orders, and view a paid bill for that table. No account is required. |

## Technology

- **Frontend:** Next.js 16, React 19, TypeScript, Tailwind CSS, Axios
- **Backend:** NestJS 11, TypeScript, Passport/JWT, Socket.IO
- **Persistence:** PostgreSQL and Prisma 5
- **Testing:** Jest

## Repository layout

```text
frontend/
  app/
    setup/             First-owner onboarding
    staff/             Staff operations workspace
    qr/[token]/        Guest menu, ordering, and bill experience
  lib/                 API clients and shared frontend logic
backend/
  prisma/
    schema.prisma      Database schema
    migrations/        Baseline and restaurant-MVP migrations
    seed.ts            Local demo data
  src/
    auth/              Authentication
    common/prisma/     Prisma client/module
    restaurant-mvp/    Restaurant, guest, order, and settlement APIs
```

The backend retains the original generic ordering models for compatibility.
The restaurant ordering workflows use the restaurant-scoped MVP models and
services.

## Requirements

- Node.js and npm compatible with the versions declared in the project
  manifests
- PostgreSQL
- A modern browser for the Next.js app

## Local development

### 1. Configure PostgreSQL and the backend

Create a PostgreSQL database, then configure the backend environment:

```bash
cd backend
cp .env.example .env
```

Set `DATABASE_URL` to the database you created and replace `JWT_SECRET` with a
long, random secret. The example values are for local development only and
must not be used in a deployed environment.

Install dependencies, generate the Prisma client, and apply migrations to a
new database:

```bash
npm install
npx prisma generate
npx prisma migrate deploy
```

Optionally populate local demo data:

```bash
npm run prisma:seed
```

The seed script creates demo accounts and uses development-only credentials.
Use it only in a local or disposable database; never use its accounts or
passwords in a public or production environment.

Start the API:

```bash
npm run start:dev
```

The API listens on port `3000` by default. Swagger API documentation is
available at `http://localhost:3000/api`.

### 2. Configure and run the frontend

In another terminal:

```bash
cd frontend
cp .env.example .env.local
npm install
npm run dev
```

The frontend runs at `http://localhost:3001` by default. Set
`NEXT_PUBLIC_API_URL` in `.env.local` if the backend is hosted elsewhere.
Set `FRONTEND_URL` in the backend environment to the frontend's origin so
cross-origin API requests and cookies are configured for that origin.

### 3. Create the first restaurant

Open `http://localhost:3001/setup` and submit the restaurant and first
Owner/Admin account details. This is a one-time setup; subsequent staff
accounts are created by an Owner/Admin in the staff workspace.

After setup, use the staff workspace at `/staff`. Create menu categories and
items, create tables, and share the generated QR URLs with guests. Guests
access a table at `/qr/<table-token>`.

## Environment variables

### Backend (`backend/.env`)

| Variable | Purpose | Example/default |
| --- | --- | --- |
| `DATABASE_URL` | PostgreSQL connection string used by Prisma | `postgresql://postgres:postgres@localhost:5432/restaurant?schema=public` |
| `JWT_SECRET` | Secret used to sign and verify JWTs | Replace the example value with a long random secret |
| `JWT_ACCESS_TOKEN_EXPIRATION` | Access token lifetime | `15m` |
| `JWT_REFRESH_TOKEN_EXPIRATION` | Refresh token lifetime | `7d` |
| `PORT` | Backend HTTP port | `3000` |
| `NODE_ENV` | Runtime environment | `development` |
| `FRONTEND_URL` | Allowed frontend origin and QR URL base | `http://localhost:3001` |

### Frontend (`frontend/.env.local`)

| Variable | Purpose | Example/default |
| --- | --- | --- |
| `NEXT_PUBLIC_API_URL` | Backend API base URL, including `/api` | `http://localhost:3000/api` |

Never commit `.env` or `.env.local` files, production secrets, or real customer
data.

## Database migrations

Migration history begins with `20260521100000_legacy_schema_baseline` and then
adds the restaurant ordering MVP in
`20260521120000_restaurant_ordering_mvp`.

- **New database:** run `npx prisma migrate deploy` from `backend/` to apply
  both migrations.
- **Existing database using the old application schema:** back up the
  database first and verify that its schema matches the baseline migration.
  Do not apply the baseline as a normal migration to an already-created legacy
  schema. Once verified, mark the baseline as already applied and deploy the
  additive MVP migration:

  ```bash
  npx prisma migrate resolve --applied 20260521100000_legacy_schema_baseline
  npx prisma migrate deploy
  ```

Test migration procedures against a backup or disposable database before
deploying. The repository does not include production database credentials or
a configured database.

## API overview

All REST endpoints use the `/api` prefix. The interactive Swagger reference is
served by the backend.

| Area | Routes |
| --- | --- |
| Authentication | `POST /api/auth/login`, `POST /api/auth/refresh` |
| First-run setup | `POST /api/setup/owner` |
| Staff restaurant list/settings | `GET /api/staff/restaurants`, `GET/PATCH /api/staff/restaurants/:restaurantId` |
| Staff, menu, and tables | Routes under `/api/staff/restaurants/:restaurantId` for members, categories, menu items, and tables |
| Staff orders | `GET /api/staff/restaurants/:restaurantId/orders`; approve/reject and update order status under `.../orders/:orderId` |
| Settlement and sales | `GET .../sessions`, `POST .../sessions/:sessionId/settle`, `GET .../sales/daily` |
| Public QR ordering | `GET /api/public/qr/:token`; session and order routes under `/api/public/qr/:token` |
| Paid bill | `GET /api/public/qr/:token/sessions/:sessionId/bill` |

Staff APIs require authentication and enforce membership and role permissions
on the server. Public QR endpoints are scoped to the table represented by the
provided token.

The Socket.IO gateway uses the `/orders` namespace and provides authenticated
restaurant rooms and token-scoped session rooms. The current frontend does not
subscribe to these events; it polls for updates instead.

## Pricing and settlement rules

- Prices are stored as integer minor units to avoid floating-point currency
  calculations.
- An item-specific tax rate overrides its category's rate.
- The restaurant chooses whether listed prices include tax or exclude tax.
- Order item names, quantities, listed prices, and tax rates are captured when
  the order is submitted; settlement records the applied tax and a session
  total snapshot.
- Settlement is currently cash-only and is blocked while any order remains
  pending, accepted, preparing, or ready.
- A table session cannot be settled without at least one billable order.

## Scripts and checks

Backend, from `backend/`:

```bash
npm run build
npm test -- --runInBand
npx prisma validate
npx prisma generate
```

Frontend, from `frontend/`:

```bash
npm run lint
npx tsc --noEmit
npm run build
```

The repository includes focused backend unit tests for money calculations and
restaurant staff access. A live API/database flow requires a configured
PostgreSQL database.

## Current scope and limitations

- Payment processing is cash-only; there is no online payment gateway.
- Split bills, delivery, customer accounts, and advanced analytics are outside
  the current MVP.
- The web UI polls for order/session updates; the Socket.IO server is present
  but frontend event subscriptions are not currently wired.
- The app returns table QR URLs, but does not currently generate downloadable
  QR image files.
- The migration workflow for existing legacy databases requires careful
  backup and baseline resolution as described above.

## Repository description and topics

**Description:** QR-based restaurant ordering and operations platform with
table sessions, role-based staff workflows, kitchen order management, and cash
settlement.

**Topics:** `restaurant-management`, `qr-ordering`, `restaurant-pos`,
`food-ordering`, `nestjs`, `nextjs`, `prisma`, `postgresql`, `typescript`,
`role-based-access-control`
