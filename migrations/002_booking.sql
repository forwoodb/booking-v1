-- The app's own tables. Everything hangs off Better Auth's "user" table with
-- ON DELETE CASCADE: deleting a user deletes their business, its services and
-- its appointments.
-- Docs: https://www.postgresql.org/docs/current/ddl-constraints.html#DDL-CONSTRAINTS-FK

CREATE TABLE booking_businesses (
  id       SERIAL PRIMARY KEY,
  owner_id TEXT NOT NULL UNIQUE REFERENCES "user"(id) ON DELETE CASCADE,
  name     TEXT NOT NULL,
  slug     TEXT NOT NULL UNIQUE,
  timezone TEXT NOT NULL,
  opens    TIME NOT NULL,
  closes   TIME NOT NULL CHECK (closes > opens),
  days     INT[] NOT NULL
);

CREATE TABLE booking_services (
  id          SERIAL PRIMARY KEY,
  business_id INT NOT NULL REFERENCES booking_businesses(id) ON DELETE CASCADE,
  name        TEXT NOT NULL,
  minutes     INT NOT NULL CHECK (minutes > 0)
);
CREATE INDEX booking_services_business ON booking_services (business_id);

CREATE TABLE booking_appointments (
  id             SERIAL PRIMARY KEY,
  business_id    INT NOT NULL REFERENCES booking_businesses(id) ON DELETE CASCADE,
  service_id     INT NOT NULL REFERENCES booking_services(id) ON DELETE CASCADE,
  starts_at      TIMESTAMPTZ NOT NULL,
  ends_at        TIMESTAMPTZ NOT NULL,
  customer_name  TEXT NOT NULL,
  customer_email TEXT NOT NULL,
  -- Random, and given only to the person who booked, to show their confirmation.
  token          UUID NOT NULL DEFAULT gen_random_uuid(),
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX booking_appointments_business_time
  ON booking_appointments (business_id, starts_at);

-- Recent booking attempts per IP address, for rate limiting. Rows are deleted
-- after 10 minutes (see allowBookingAttempt in src/lib/db.ts).
CREATE TABLE booking_attempts (
  ip         TEXT PRIMARY KEY,
  count      INT NOT NULL DEFAULT 1,
  started_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Every booking page looks up its owner's subscription.
CREATE INDEX booking_subscription_reference ON booking_subscription ("referenceId");
