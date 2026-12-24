# Jeemno

QR ordering and table service for restaurants. Guests scan the code on their
table and order from their phone. The ticket reaches the kitchen at once, the
waiter sees what is ready, and the cashier closes a bill that is already added up.

Any number of restaurants can sign up. Each one's data is separate.

| Who | What they get |
| --- | --- |
| **Guest** | Menu with search and veg filter, one shared bill per table, live order progress, call a waiter, UPI button for the exact amount, receipt. No account. |
| **Kitchen** | Ticket board from new to ready, late tickets highlighted, optional sound, sold-out switches. |
| **Waiter** | Floor view with calls and ready plates, takes orders for a table. Cannot close bills. |
| **Cashier** | Records cash, UPI or card, works out change, prints receipts, sees the day's bills. |
| **Owner** | All of the above, plus menu, photos, tables, team invites, settings and sales reports. |

## Layout

- `backend/`: NestJS 11, Prisma 5, PostgreSQL, Socket.IO
- `frontend/`: Next.js 16, React 19, Tailwind CSS 4

The product name and tagline live in `frontend/lib/brand.ts`.

## Run it locally

You need Node 22 and PostgreSQL. Start with the API:

```bash
cd backend
npm ci
cp .env.example .env      # set DATABASE_URL and JWT_SECRET
npx prisma migrate deploy
npm run prisma:seed       # optional demo restaurant
npm run start:dev         # http://localhost:3000
```

Then the web app, in a second terminal:

```bash
cd frontend
npm ci
cp .env.example .env.local
npm run dev               # http://localhost:3001
```

The seed creates "Spice Garden" with 30 days of invented sales. Sign in as
`owner@example.com`, `kitchen@example.com`, `waiter@example.com` or
`cashier@example.com`, password `jeemno-demo`. Never seed a production database.

## Deploy

1. Back up the database, then run `npx prisma migrate deploy`.
2. Deploy the API and the web app together. Neither works with the older version
   of the other.
3. Set the variables in `backend/.env.example` and `frontend/.env.example`.
   `FRONTEND_URL` must be the public address, because QR codes and invite links
   are built from it.
4. **Set `QR_SECRET` before printing any table codes and never change it.** Codes
   that are already printed keep working, but they can't be shown or reprinted
   under a different secret.
5. Set `SMTP_URL` and `MAIL_FROM` from any email provider, or people who forget
   their password can't get back in. Send yourself a reset link to check it.
6. Serve both over HTTPS.

Run one API instance. Live updates and rate limits are held in its memory, so
more than one needs a Socket.IO adapter and a shared throttler store first. The
API holds open WebSocket connections, so it needs a long-running host rather than
serverless functions.

### Upgrading from the earlier version

- The migration only adds columns and tables. The old `orders`, `order_items` and
  `payment_methods` tables stay in the database, and nothing reads them.
- Everyone signs in once more.
- QR codes already on tables keep working. The old version stored only a hash of
  them, so to reprint one, use **Replace code** on the Tables page.

## Known limits

- Password reset links are the only email sent. Owners share invite links
  themselves.
- UPI payments go directly to the restaurant. The cashier confirms the money
  arrived; the app cannot check it.
- One bill per table, with no split bills, discounts or refunds.
