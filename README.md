# Booking

Online appointment booking for small businesses, built with Next.js, Better
Auth and Postgres (Neon).

- **Business owners** sign up (email/password or Google), set their opening
  hours and services on `/dashboard`, and see and cancel appointments there.
- **Subscriptions:** a business's booking page is on only while its owner
  has an active Pro subscription (Stripe, via Better Auth's Stripe plugin),
  managed on `/billing`.
- **Customers** book at the owner's public link, `/book/<slug>`, with no
  account: pick a service, a day and a free time, then enter a name and email.

## Setup

1. Fill in `.env.local`: `DATABASE_URL`, `BETTER_AUTH_SECRET`,
   `BETTER_AUTH_URL` (e.g. `http://localhost:3000`), `GOOGLE_CLIENT_ID`,
   `GOOGLE_CLIENT_SECRET`, `STRIPE_SECRET_KEY`, `STRIPE_PRICE_ID` (a
   recurring price), `STRIPE_WEBHOOK_SECRET`, `RESEND_API_KEY`, and
   `EMAIL_FROM` (e.g. `Booking <hello@yourdomain.com>`), whose domain must be
   verified in Resend. Without `EMAIL_FROM`, emails only reach your own
   Resend account's address.
2. Create Better Auth's tables, including `booking_subscription`:
   `npx auth@latest migrate --config src/lib/auth.ts`. The app creates its
   other `booking_*` tables on first use.
3. `npm run dev`, then open http://localhost:3000.
4. Stripe reports renewals and cancellations to `/api/auth/stripe/webhook`.
   Locally, forward them with the Stripe CLI:
   `stripe listen --forward-to localhost:3000/api/auth/stripe/webhook`
   and put the `whsec_…` it prints in `STRIPE_WEBHOOK_SECRET`. (A new
   subscription is recorded on return from Checkout even without this.)
   Turn on the customer portal once in the Stripe dashboard (Settings →
   Billing → Customer portal) for "Manage billing".

To make someone an admin (for `/admin`), set their `role` to `admin` in the
`user` table.

## How booking works

Free times are computed in Postgres (`getFreeSlots` in `src/lib/db.ts`):
every 30 minutes within opening hours, in the business's time zone, skipping
past times and times that overlap an appointment. Booking re-checks the time
inside a transaction with a per-business lock, so two customers can't book
the same time.
