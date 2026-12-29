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
 */
import "server-only";

import { Pool, type PoolClient } from "pg";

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
  /** True if the owner has an active Pro subscription, which turns on the booking page. */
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
 * subscription to another app doesn't count here. Create it with
 * `npx auth@latest migrate` (see README).
 */
export const SUBSCRIPTION_TABLE = "booking_subscription";

/** Start times are offered every this many minutes (9:00, 9:30, 10:00…). */
const SLOT_STEP_MINUTES = 30;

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
  return pool;
}

/*
 * Create the tables the first time a query runs, so there is no separate
 * migration step. The names start with `booking_` so they can't clash with
 * other apps' tables in the same database.
 *
 * Everything hangs off Better Auth's `user` table with ON DELETE CASCADE:
 * deleting a user deletes their business, its services and appointments.
 * The promise is kept so this runs only once per process (unless it fails).
 * Docs: https://www.postgresql.org/docs/current/sql-createtable.html
 *       https://www.postgresql.org/docs/current/ddl-constraints.html#DDL-CONSTRAINTS-FK
 */
let ready: Promise<unknown> | undefined;
function ensureTables() {
  ready ??= pool
    .query(
      `CREATE TABLE IF NOT EXISTS booking_businesses (
        id       SERIAL PRIMARY KEY,
        owner_id TEXT NOT NULL UNIQUE REFERENCES "user"(id) ON DELETE CASCADE,
        name     TEXT NOT NULL,
        slug     TEXT NOT NULL UNIQUE,
        timezone TEXT NOT NULL,
        opens    TIME NOT NULL,
        closes   TIME NOT NULL CHECK (closes > opens),
        days     INT[] NOT NULL
      );
      CREATE TABLE IF NOT EXISTS booking_services (
        id          SERIAL PRIMARY KEY,
        business_id INT NOT NULL REFERENCES booking_businesses(id) ON DELETE CASCADE,
        name        TEXT NOT NULL,
        minutes     INT NOT NULL CHECK (minutes > 0)
      );
      CREATE TABLE IF NOT EXISTS booking_appointments (
        id             SERIAL PRIMARY KEY,
        business_id    INT NOT NULL REFERENCES booking_businesses(id) ON DELETE CASCADE,
        service_id     INT NOT NULL REFERENCES booking_services(id) ON DELETE CASCADE,
        starts_at      TIMESTAMPTZ NOT NULL,
        ends_at        TIMESTAMPTZ NOT NULL,
        customer_name  TEXT NOT NULL,
        customer_email TEXT NOT NULL,
        created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
      );
      CREATE INDEX IF NOT EXISTS booking_appointments_business_time
        ON booking_appointments (business_id, starts_at);`,
    )
    .catch((error) => {
      // Forget a failed attempt (e.g. the database was briefly unreachable),
      // so the next request tries again instead of failing forever.
      ready = undefined;
      throw error;
    });
  return ready;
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
 * A business's columns, plus `subscribed`: whether its owner has a
 * subscription Stripe counts as paid ("active", or "trialing" during a free
 * trial). Past-due, canceled and unpaid ones don't count.
 * Docs: https://docs.stripe.com/billing/subscriptions/overview#subscription-statuses
 */
const BUSINESS_COLUMNS = `id, name, slug, timezone, opens, closes, days,
  EXISTS (SELECT 1 FROM ${SUBSCRIPTION_TABLE} sub
           WHERE sub."referenceId" = owner_id
             AND sub.status IN ('active', 'trialing')) AS subscribed`;

/** The user's business, or null if they haven't set one up yet. */
export async function getBusinessByOwner(userId: string) {
  await ensureTables();
  const { rows } = await pool.query<Business>(
    `SELECT ${BUSINESS_COLUMNS} FROM booking_businesses WHERE owner_id = $1`,
    [userId],
  );
  return rows[0] ?? null;
}

/** The business with this public booking-page slug, or null. */
export async function getBusinessBySlug(slug: string) {
  await ensureTables();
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
  await ensureTables();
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
  await ensureTables();
  const { rows } = await pool.query<Service>(
    "SELECT id, name, minutes FROM booking_services WHERE business_id = $1 ORDER BY id",
    [businessId],
  );
  return rows;
}

/** Adds a service to the user's own business. */
export async function createService(userId: string, name: string, minutes: number) {
  await ensureTables();
  await pool.query(
    `INSERT INTO booking_services (business_id, name, minutes)
     SELECT id, $2, $3 FROM booking_businesses WHERE owner_id = $1`,
    [userId, name, minutes],
  );
}

/** Deletes a service (and its appointments) from the user's own business. */
export async function deleteService(userId: string, id: number) {
  await ensureTables();
  await pool.query(
    `DELETE FROM booking_services s USING booking_businesses b
     WHERE s.id = $2 AND s.business_id = b.id AND b.owner_id = $1`,
    [userId, id],
  );
}

/** The user's business's appointments from now on, soonest first. */
export async function getUpcomingAppointments(userId: string) {
  await ensureTables();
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
  await ensureTables();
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
 * - Then it drops closed days, times already past, and times that overlap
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
  await ensureTables();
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
        AND slot > now()
        AND NOT EXISTS (
              SELECT 1 FROM booking_appointments a
               WHERE a.business_id = b.id
                 AND a.starts_at < slot + make_interval(mins => s.minutes)
                 AND a.ends_at > slot)
      ORDER BY slot`,
    [businessId, serviceId, date, SLOT_STEP_MINUTES],
  );
  return rows.map((row) => row.slot);
}

/**
 * Books an appointment if `start` is still free. Returns false if it isn't
 * (someone else just took it, or the time was never offered).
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
) {
  await ensureTables();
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
      return false;
    }
    await client.query(
      `INSERT INTO booking_appointments
         (business_id, service_id, starts_at, ends_at, customer_name, customer_email)
       SELECT $1, id, $3, $3::timestamptz + make_interval(mins => minutes), $4, $5
         FROM booking_services WHERE id = $2`,
      [businessId, serviceId, start, customerName, customerEmail],
    );
    await client.query("COMMIT");
    return true;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    // Always give the connection back to the pool.
    client.release();
  }
}
