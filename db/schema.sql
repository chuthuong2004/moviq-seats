-- Seats schema. Applied by scripts/migrate.mjs on every start; every statement is idempotent.

CREATE TABLE IF NOT EXISTS events (
  id          uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  title       text        NOT NULL CHECK (char_length(title) BETWEEN 1 AND 120),
  starts_at   timestamptz NOT NULL,
  capacity    integer     NOT NULL CHECK (capacity BETWEEN 1 AND 10000),
  created_at  timestamptz NOT NULL DEFAULT now()
);

-- One row per sign-up. A cancelled row is kept (history), never deleted.
-- `id` is also the queue order: the waitlist is "status = 'waitlisted' ORDER BY id".
-- Sign-ups for one event are serialized by a lock on the event row, so for a given
-- event, id order is the order in which sign-ups were accepted.
CREATE TABLE IF NOT EXISTS registrations (
  id            bigserial   PRIMARY KEY,
  event_id      uuid        NOT NULL REFERENCES events (id) ON DELETE CASCADE,
  name          text        NOT NULL CHECK (char_length(name) BETWEEN 1 AND 80),
  email         text        NOT NULL CHECK (email = lower(email)),
  status        text        NOT NULL CHECK (status IN ('confirmed', 'waitlisted', 'cancelled')),
  -- SHA-256 of the private manage-link token. The token itself is never stored.
  token_hash    text        NOT NULL UNIQUE,
  created_at    timestamptz NOT NULL DEFAULT now(),
  confirmed_at  timestamptz,
  cancelled_at  timestamptz
);

-- One active (confirmed or waitlisted) sign-up per email per event.
-- The application checks this first for a friendly message; this index is the backstop.
CREATE UNIQUE INDEX IF NOT EXISTS registrations_one_active_per_email
  ON registrations (event_id, email)
  WHERE status <> 'cancelled';

CREATE INDEX IF NOT EXISTS registrations_by_event_status
  ON registrations (event_id, status, id);

-- Fixed-window rate limit counters (src/lib/rate-limit.ts). Kept in Postgres so the limit
-- holds across several app instances without adding Redis.
CREATE TABLE IF NOT EXISTS rate_limits (
  key           text        NOT NULL,
  window_start  timestamptz NOT NULL,
  hits          integer     NOT NULL,
  PRIMARY KEY (key, window_start)
);

-- Language the attendee signed up in, so later emails (promotion) use it too.
ALTER TABLE registrations
  ADD COLUMN IF NOT EXISTS locale text NOT NULL DEFAULT 'en' CHECK (locale IN ('en', 'vi'));
