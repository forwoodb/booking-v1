/**
 * Database access for Postgres (e.g. Neon), using `pg`.
 * Docs: https://node-postgres.com
 *
 * The same pool is used by Better Auth (see src/lib/auth.ts), so the app needs
 * only one database driver. The connection string comes from `DATABASE_URL`
 * in `.env.local`, which Next.js loads automatically.
 * Docs: https://nextjs.org/docs/app/guides/environment-variables
 *
 * `server-only` makes the build fail if this file is ever imported into a
 * Client Component, so the database URL can never reach the browser.
 * Docs: https://nextjs.org/docs/app/guides/server-and-client-boundary
 *
 * The tables are created by the SQL files in /migrations: `npm run migrate`.
 */
import "server-only";

import { attachDatabasePool } from "@vercel/functions";
import { Pool, type PoolClient } from "pg";

import { MAX_DAYS_AHEAD } from "@/lib/time";

/** A business, owned by one user. Customers book at /book/<slug>. */
export type Business = {
  id: number;
  name: string;
  slug: string;
  /** IANA time zone, e.g. "America/New_York". Opening hours are in it. */
  timezone: string;
  /** Opening and closing time, "HH:MM:SS". */
  opens: string;
  closes: string;
  /** Open days, ISO numbering: 1 = Monday … 7 = Sunday. */
  days: number[];
  /** True if the owner's Pro subscription is paid or in its grace period, which turns on the booking page. */
  subscribed: boolean;
};

/** Something a business offers, e.g. "Haircut, 30 minutes". */
export type Service = { id: number; name: string; minutes: number };

/** A booked appointment, as the business owner sees it. */
export type Appointment = {
  id: number;
  starts_at: Date;
  service: string;
  customer_name: string;
  customer_email: string;
};

/**
 * Business owners' Stripe subscriptions, kept by Better Auth's Stripe
 * plugin (see src/lib/auth.ts). Other apps in the same database use the
 * plugin's default `subscription` table, so this app keeps its own, and a
 * subscription to another app doesn't count here.
 */
export const SUBSCRIPTION_TABLE = "booking_subscription";

/** Days a booking page stays on after the owner's renewal payment fails. */
const GRACE_DAYS = 7;

/** Start times are offered every this many minutes (9:00, 9:30, 10:00…). */
const SLOT_STEP_MINUTES = 30;

/** Most upcoming appointments one email address can have at a business. */
const MAX_UPCOMING_PER_EMAIL = 3;

/** Most booking attempts one IP address can make every 10 minutes. */
const MAX_BOOKING_ATTEMPTS = 10;

/*
 * Keep one pool per server process. In development, Next.js re-runs modules
 * on every edit, so without `globalThis` each edit would open a new pool and
 * leak the old one.
 * Docs: https://node-postgres.com/features/pooling
 */
const globalForDb = globalThis as unknown as { pool?: Pool };
export const pool = globalForDb.pool ?? createPool();
if (process.env.NODE_ENV !== "production") globalForDb.pool = pool;

function createPool() {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  /*
   * When an idle connection breaks (e.g. Neon closes it while scaling to
   * zero), the pool emits an "error" event. In Node.js an "error" event with
   * no listener crashes the whole server, so log it instead. The pool has
   * already removed the broken connection and opens a new one when needed.
   * Docs: https://node-postgres.com/apis/pool#error
   */
  pool.on("error", (error) => console.error("Postgres pool error:", error));
  /*
   * On Vercel, keep an instance awake just long enough to close its idle
   * connections before it's suspended. Otherwise they'd leak and use up the
   * database's connection limit. Does nothing elsewhere.
   * Docs: https://vercel.com/docs/functions/functions-api-reference/vercel-functions-package#database-connection-pool-management
   */
  attachDatabasePool(pool);
  return pool;
}

/*
 * Queries. Values are passed as `$1, $2…` parameters, never pasted into the
 * SQL text, which prevents SQL injection.
 * Docs: https://node-postgres.com/features/queries#parameterized-query
 *
 * Owner queries take the signed-in user's id and only touch rows of that
 * user's own business, so no one can read or change another business.
 */

/*
 * Whether a subscription turns the booking page on: Stripe counts it as paid
 * ("active", or "trialing" during a free trial), or a renewal payment failed
 * ("past_due") less than GRACE_DAYS ago, so a declined card doesn't turn the
 * page off at once. Stripe tries to renew when a new period starts, so the
 * grace period is counted from `periodStart`.
 * Docs: https://docs.stripe.com/billing/subscriptions/overview#subscription-statuses
 */
const GRACE_ENDS = `"periodStart" + interval '${GRACE_DAYS} days'`;
const IS_SUBSCRIBED = `(status IN ('active', 'trialing')
  OR (status = 'past_due' AND ${GRACE_ENDS} > now()))`;

/** A business's columns, plus whether its owner is subscribed. */
const BUSINESS_COLUMNS = `id, name, slug, timezone, opens, closes, days,
  EXISTS (SELECT 1 FROM ${SUBSCRIPTION_TABLE} sub
           WHERE sub."referenceId" = owner_id AND ${IS_SUBSCRIBED}) AS subscribed`;

/** A user's current subscription, as the billing page shows it. */
export type Subscription = {
  status: string;
  /** See IS_SUBSCRIBED above. */
  subscribed: boolean;
  periodEnd: Date | null;
  cancelAt: Date | null;
  cancelAtPeriodEnd: boolean | null;
  /** When the booking page turns off, if the payment is late. */
  graceEnds: Date | null;
};

/**
 * The user's subscription, or null if they have none. It includes ones with
 * a late payment, which still exist in Stripe: the user should pay those,
 * not start a second one. A working subscription comes first.
 */
export async function getSubscription(userId: string) {
  const { rows } = await pool.query<Subscription>(
    `SELECT status, ${IS_SUBSCRIBED} AS subscribed, "periodEnd", "cancelAt",
            "cancelAtPeriodEnd", ${GRACE_ENDS} AS "graceEnds"
       FROM ${SUBSCRIPTION_TABLE}
      WHERE "referenceId" = $1
        AND status IN ('active', 'trialing', 'past_due', 'unpaid', 'paused')
      ORDER BY subscribed DESC, "periodEnd" DESC NULLS LAST
      LIMIT 1`,
    [userId],
  );
  return rows[0] ?? null;
}

/** The user's business, or null if they haven't set one up yet. */
export async function getBusinessByOwner(userId: string) {
  const { rows } = await pool.query<Business>(
    `SELECT ${BUSINESS_COLUMNS} FROM booking_businesses WHERE owner_id = $1`,
    [userId],
  );
  return rows[0] ?? null;
}

/** The business with this public booking-page slug, or null. */
export async function getBusinessBySlug(slug: string) {
  const { rows } = await pool.query<Business>(
    `SELECT ${BUSINESS_COLUMNS} FROM booking_businesses WHERE slug = $1`,
    [slug],
  );
  return rows[0] ?? null;
}

/**
 * Creates the user's business, or updates it if they already have one
 * (each user has at most one: `owner_id` is UNIQUE).
 * Returns false if the slug is already used by another business.
 * Docs: https://www.postgresql.org/docs/current/sql-insert.html#SQL-ON-CONFLICT
 */
export async function saveBusiness(
  userId: string,
  b: Omit<Business, "id" | "subscribed">,
) {
  try {
    await pool.query(
      `INSERT INTO booking_businesses
         (owner_id, name, slug, timezone, opens, closes, days)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (owner_id) DO UPDATE SET
         name = EXCLUDED.name, slug = EXCLUDED.slug,
         timezone = EXCLUDED.timezone, opens = EXCLUDED.opens,
         closes = EXCLUDED.closes, days = EXCLUDED.days`,
      [userId, b.name, b.slug, b.timezone, b.opens, b.closes, b.days],
    );
    return true;
  } catch (error) {
    // 23505 = unique_violation: here, the slug is taken.
    // Docs: https://www.postgresql.org/docs/current/errcodes-appendix.html
    if ((error as { code?: string }).code === "23505") return false;
    throw error;
  }
}

/** A business's services, in the order they were added. */
export async function getServices(businessId: number) {
  const { rows } = await pool.query<Service>(
    "SELECT id, name, minutes FROM booking_services WHERE business_id = $1 ORDER BY id",
    [businessId],
  );
  return rows;
}

/** Adds a service to the user's own business. */
export async function createService(userId: string, name: string, minutes: number) {
  await pool.query(
    `INSERT INTO booking_services (business_id, name, minutes)
     SELECT id, $2, $3 FROM booking_businesses WHERE owner_id = $1`,
    [userId, name, minutes],
  );
}

/** Deletes a service (and its appointments) from the user's own business. */
export async function deleteService(userId: string, id: number) {
  await pool.query(
    `DELETE FROM booking_services s USING booking_businesses b
     WHERE s.id = $2 AND s.business_id = b.id AND b.owner_id = $1`,
    [userId, id],
  );
}

/** The user's business's appointments from now on, soonest first. */
export async function getUpcomingAppointments(userId: string) {
  const { rows } = await pool.query<Appointment>(
    `SELECT a.id, a.starts_at, s.name AS service, a.customer_name, a.customer_email
       FROM booking_appointments a
       JOIN booking_services s ON s.id = a.service_id
       JOIN booking_businesses b ON b.id = a.business_id
      WHERE b.owner_id = $1 AND a.ends_at > now()
      ORDER BY a.starts_at`,
    [userId],
  );
  return rows;
}

/** Cancels (deletes) an appointment of the user's own business. */
export async function cancelAppointment(userId: string, id: number) {
  await pool.query(
    `DELETE FROM booking_appointments a USING booking_businesses b
     WHERE a.id = $2 AND a.business_id = b.id AND b.owner_id = $1`,
    [userId, id],
  );
}

/**
 * The free start times for a service on a date (`YYYY-MM-DD`, a day in the
 * business's own time zone). Postgres does the time-zone math, including
 * daylight-saving changes, so no date library is needed:
 *
 * - `date + time AT TIME ZONE tz` turns "2027-01-04 09:00 in New York" into
 *   an exact moment.
 *   Docs: https://www.postgresql.org/docs/current/functions-datetime.html#FUNCTIONS-DATETIME-ZONECONVERT
 * - `generate_series` lists every SLOT_STEP_MINUTES from opening time until
 *   the last start that still ends by closing time.
 *   Docs: https://www.postgresql.org/docs/current/functions-srf.html
 * - Then it drops closed days, days more than MAX_DAYS_AHEAD from today,
 *   times already past, and times that overlap
 *   an existing appointment (two ranges overlap when each starts before the
 *   other ends).
 *
 * `db` lets `book()` run it inside its transaction.
 */
export async function getFreeSlots(
  businessId: number,
  serviceId: number,
  date: string,
  db: Pool | PoolClient = pool,
) {
  const { rows } = await db.query<{ slot: Date }>(
    `SELECT slot
       FROM booking_businesses b
       JOIN booking_services s ON s.business_id = b.id AND s.id = $2
      CROSS JOIN LATERAL generate_series(
             ($3::date + b.opens) AT TIME ZONE b.timezone,
             ($3::date + b.closes) AT TIME ZONE b.timezone
               - make_interval(mins => s.minutes),
             make_interval(mins => $4)) AS slot
      WHERE b.id = $1
        AND extract(isodow FROM $3::date) = ANY (b.days)
        AND $3::date <= (now() AT TIME ZONE b.timezone)::date + $5::int
        AND slot > now()
        AND NOT EXISTS (
              SELECT 1 FROM booking_appointments a
               WHERE a.business_id = b.id
                 AND a.starts_at < slot + make_interval(mins => s.minutes)
                 AND a.ends_at > slot)
      ORDER BY slot`,
    [businessId, serviceId, date, SLOT_STEP_MINUTES, MAX_DAYS_AHEAD],
  );
  return rows.map((row) => row.slot);
}

/**
 * Counts a booking attempt from an IP address, and returns false if it has
 * made too many. The count is in the database, so all server instances share
 * it. Each address's count starts over 10 minutes after its first attempt.
 *
 * Expired rows are deleted first, so addresses aren't kept longer than
 * needed. The insert then adds 1 in a single step, so attempts made at the
 * same moment are all counted.
 * Docs: https://www.postgresql.org/docs/current/sql-insert.html#SQL-ON-CONFLICT
 */
export async function allowBookingAttempt(ip: string) {
  await pool.query(
    "DELETE FROM booking_attempts WHERE started_at < now() - interval '10 minutes'",
  );
  const { rows } = await pool.query<{ count: number }>(
    `INSERT INTO booking_attempts (ip) VALUES ($1)
     ON CONFLICT (ip) DO UPDATE SET count = booking_attempts.count + 1
     RETURNING count`,
    [ip],
  );
  return rows[0].count <= MAX_BOOKING_ATTEMPTS;
}

/**
 * The appointment with this confirmation token, or null. The token is a
 * random UUID that only the person who booked is given, so a confirmation
 * can't be faked or guessed. It's compared as text, because the URL's value
 * might not be a UUID, which Postgres would reject with an error.
 */
export async function getBookedAppointment(businessId: number, token: string) {
  const { rows } = await pool.query<{ starts_at: Date; service: string }>(
    `SELECT a.starts_at, s.name AS service
       FROM booking_appointments a
       JOIN booking_services s ON s.id = a.service_id
      WHERE a.business_id = $1 AND a.token::text = $2`,
    [businessId, token],
  );
  return rows[0] ?? null;
}

/**
 * Books an appointment if `start` is still free. Returns its confirmation
 * token, or an error code from src/lib/auth-errors.ts: `slot_taken` (someone
 * else just took it, or the time was never offered) or
 * `too_many_appointments` (this email already has the most allowed).
 *
 * Two customers could pick the same time at once. To stop both getting it,
 * the check and the insert run in one transaction holding a lock for this
 * business, so bookings for the same business happen one at a time. The
 * lock is released automatically at COMMIT or ROLLBACK.
 * Docs: https://node-postgres.com/features/transactions
 *       https://www.postgresql.org/docs/current/explicit-locking.html#ADVISORY-LOCKS
 */
export async function book(
  businessId: number,
  serviceId: number,
  date: string,
  start: Date,
  customerName: string,
  customerEmail: string,
): Promise<{ token: string } | { error: "slot_taken" | "too_many_appointments" }> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    // Two-key lock: a fixed key for this app, then the business id.
    await client.query(
      "SELECT pg_advisory_xact_lock(hashtext('booking_appointments'), $1)",
      [businessId],
    );
    // Re-check against the real opening hours and current bookings, so a
    // tampered form can't book outside them.
    const free = await getFreeSlots(businessId, serviceId, date, client);
    if (!free.some((slot) => slot.getTime() === start.getTime())) {
      await client.query("ROLLBACK");
      return { error: "slot_taken" };
    }
    // Inside the lock, so bookings made at the same moment can't pass it.
    const { rows: upcoming } = await client.query<{ count: number }>(
      `SELECT count(*)::int AS count FROM booking_appointments
        WHERE business_id = $1 AND lower(customer_email) = lower($2) AND ends_at > now()`,
      [businessId, customerEmail],
    );
    if (upcoming[0].count >= MAX_UPCOMING_PER_EMAIL) {
      await client.query("ROLLBACK");
      return { error: "too_many_appointments" };
    }
    const { rows } = await client.query<{ token: string }>(
      `INSERT INTO booking_appointments
         (business_id, service_id, starts_at, ends_at, customer_name, customer_email)
       SELECT $1, id, $3, $3::timestamptz + make_interval(mins => minutes), $4, $5
         FROM booking_services WHERE id = $2
       RETURNING token`,
      [businessId, serviceId, start, customerName, customerEmail],
    );
    await client.query("COMMIT");
    return { token: rows[0].token };
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    // Always give the connection back to the pool.
    client.release();
  }
}
