/**
 * The seat rules. Every function takes the pool as an argument so tests can run them
 * against a real Postgres, including many calls at once.
 *
 * Concurrency rule: any change to who holds a seat starts by locking the event row
 * (SELECT ... FOR UPDATE). Sign-ups and cancellations for the same event therefore run
 * one at a time, so "count confirmed, then insert" cannot oversell the last seat, and
 * two cancellations cannot promote the same waitlisted person. Different events never
 * wait for each other. Lock order is always event row, then registration row.
 */
import { createHash, randomBytes } from "node:crypto";
import type { Pool, PoolClient } from "pg";
import type { Locale } from "@/i18n/config";
import { withTransaction } from "./db";

export type RegistrationStatus = "confirmed" | "waitlisted" | "cancelled";

export type EventSummary = {
  id: string;
  title: string;
  startsAt: Date;
  capacity: number;
  confirmedCount: number;
  waitlistCount: number;
};

export type EventDetails = EventSummary & {
  /** True once the event has started: sign-ups and cancellations are closed. */
  started: boolean;
  attendees: { name: string }[];
  waitlist: { name: string; position: number }[];
};

export type Person = { id: string; name: string; email: string; locale: Locale };

export type SignUpResult =
  | { ok: true; status: "confirmed" | "waitlisted"; position: number | null; token: string }
  | { ok: false; reason: "not_found" | "closed" | "already_registered" };

export type CancelResult =
  | { ok: true; previousStatus: "confirmed" | "waitlisted"; eventId: string; promoted: Person[] }
  | { ok: false; reason: "not_found" | "closed" | "already_cancelled" };

export type RegistrationView = {
  eventId: string;
  eventTitle: string;
  startsAt: Date;
  name: string;
  email: string;
  status: RegistrationStatus;
  position: number | null;
  started: boolean;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** 256 random bits, URL-safe. Only its hash is stored. */
export function newToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export async function createEvent(
  pool: Pool,
  input: { title: string; startsAt: Date; capacity: number },
): Promise<string> {
  const { rows } = await pool.query<{ id: string }>(
    "INSERT INTO events (title, starts_at, capacity) VALUES ($1, $2, $3) RETURNING id",
    [input.title, input.startsAt, input.capacity],
  );
  return rows[0].id;
}

const SUMMARY_COLUMNS = `
  e.id, e.title, e.starts_at, e.capacity,
  (SELECT count(*) FROM registrations r WHERE r.event_id = e.id AND r.status = 'confirmed')  AS confirmed_count,
  (SELECT count(*) FROM registrations r WHERE r.event_id = e.id AND r.status = 'waitlisted') AS waitlist_count`;

type SummaryRow = {
  id: string;
  title: string;
  starts_at: Date;
  capacity: number;
  confirmed_count: string;
  waitlist_count: string;
};

function toSummary(row: SummaryRow): EventSummary {
  return {
    id: row.id,
    title: row.title,
    startsAt: row.starts_at,
    capacity: row.capacity,
    confirmedCount: Number(row.confirmed_count),
    waitlistCount: Number(row.waitlist_count),
  };
}

export async function listUpcomingEvents(pool: Pool, now = new Date()): Promise<EventSummary[]> {
  const { rows } = await pool.query<SummaryRow>(
    `SELECT ${SUMMARY_COLUMNS} FROM events e WHERE e.starts_at > $1 ORDER BY e.starts_at LIMIT 100`,
    [now],
  );
  return rows.map(toSummary);
}

export async function getEvent(pool: Pool, eventId: string, now = new Date()): Promise<EventDetails | null> {
  if (!UUID.test(eventId)) return null;
  const { rows } = await pool.query<SummaryRow>(`SELECT ${SUMMARY_COLUMNS} FROM events e WHERE e.id = $1`, [eventId]);
  if (rows.length === 0) return null;

  // Names only: the event page is public, so emails are never shown there.
  const people = await pool.query<{ name: string; status: RegistrationStatus }>(
    `SELECT name, status FROM registrations
      WHERE event_id = $1 AND status <> 'cancelled'
      ORDER BY id`,
    [eventId],
  );
  const attendees = people.rows.filter((p) => p.status === "confirmed").map((p) => ({ name: p.name }));
  const waitlist = people.rows
    .filter((p) => p.status === "waitlisted")
    .map((p, i) => ({ name: p.name, position: i + 1 }));
  // Counts come from the same query as the lists, so a promotion that commits between the two
  // queries cannot show "5 going" next to four names. Title and capacity never change.
  const summary = toSummary(rows[0]);
  return {
    ...summary,
    confirmedCount: attendees.length,
    waitlistCount: waitlist.length,
    started: summary.startsAt <= now,
    attendees,
    waitlist,
  };
}

async function lockEvent(client: PoolClient, eventId: string) {
  const { rows } = await client.query<{ capacity: number; starts_at: Date }>(
    "SELECT capacity, starts_at FROM events WHERE id = $1 FOR UPDATE",
    [eventId],
  );
  return rows[0] ?? null;
}

async function waitlistPosition(client: PoolClient, eventId: string, registrationId: string) {
  const { rows } = await client.query<{ position: string }>(
    `SELECT count(*) AS position FROM registrations
      WHERE event_id = $1 AND status = 'waitlisted' AND id <= $2`,
    [eventId, registrationId],
  );
  return Number(rows[0].position);
}

/**
 * Moves people from the front of the waitlist into free seats, oldest sign-up first.
 * Must run inside a transaction that holds the event lock.
 */
async function fillFreeSeats(client: PoolClient, eventId: string, capacity: number): Promise<Person[]> {
  const { rows } = await client.query<Person>(
    `UPDATE registrations SET status = 'confirmed', confirmed_at = now()
      WHERE id IN (
        SELECT id FROM registrations
         WHERE event_id = $1 AND status = 'waitlisted'
         ORDER BY id
         LIMIT GREATEST($2::int - (SELECT count(*) FROM registrations
                                     WHERE event_id = $1 AND status = 'confirmed')::int, 0)
      )
      RETURNING id::text, name, email, locale`,
    [eventId, capacity],
  );
  return rows;
}

export async function signUp(
  pool: Pool,
  input: { eventId: string; name: string; email: string; locale?: Locale },
  now = new Date(),
): Promise<SignUpResult> {
  if (!UUID.test(input.eventId)) return { ok: false, reason: "not_found" };
  const email = normalizeEmail(input.email);
  const token = newToken();

  return withTransaction(pool, async (client) => {
    const event = await lockEvent(client, input.eventId);
    if (!event) return { ok: false, reason: "not_found" };
    if (event.starts_at <= now) return { ok: false, reason: "closed" };

    const existing = await client.query(
      "SELECT 1 FROM registrations WHERE event_id = $1 AND email = $2 AND status <> 'cancelled'",
      [input.eventId, email],
    );
    if (existing.rowCount) return { ok: false, reason: "already_registered" };

    const { rows } = await client.query<{ confirmed: string }>(
      "SELECT count(*) AS confirmed FROM registrations WHERE event_id = $1 AND status = 'confirmed'",
      [input.eventId],
    );
    const status = Number(rows[0].confirmed) < event.capacity ? "confirmed" : "waitlisted";

    const inserted = await client.query<{ id: string }>(
      `INSERT INTO registrations (event_id, name, email, status, token_hash, locale, confirmed_at)
       VALUES ($1, $2, $3, $4, $5, $6, CASE WHEN $4 = 'confirmed' THEN now() END)
       RETURNING id::text`,
      [input.eventId, input.name.trim(), email, status, hashToken(token), input.locale ?? "en"],
    );
    const position =
      status === "waitlisted" ? await waitlistPosition(client, input.eventId, inserted.rows[0].id) : null;
    return { ok: true, status, position, token };
  });
}

export async function cancel(pool: Pool, token: string, now = new Date()): Promise<CancelResult> {
  const tokenHash = hashToken(token);
  const found = await pool.query<{ event_id: string }>("SELECT event_id FROM registrations WHERE token_hash = $1", [
    tokenHash,
  ]);
  if (found.rows.length === 0) return { ok: false, reason: "not_found" };
  const eventId = found.rows[0].event_id;

  return withTransaction(pool, async (client) => {
    const event = await lockEvent(client, eventId);
    if (!event) return { ok: false, reason: "not_found" };

    // Re-read under the lock: a concurrent request may have cancelled it already.
    const { rows } = await client.query<{ id: string; status: RegistrationStatus }>(
      "SELECT id::text, status FROM registrations WHERE token_hash = $1 FOR UPDATE",
      [tokenHash],
    );
    const registration = rows[0];
    if (!registration) return { ok: false, reason: "not_found" };
    if (registration.status === "cancelled") return { ok: false, reason: "already_cancelled" };
    if (event.starts_at <= now) return { ok: false, reason: "closed" };

    await client.query("UPDATE registrations SET status = 'cancelled', cancelled_at = now() WHERE id = $1", [
      registration.id,
    ]);
    const promoted = registration.status === "confirmed" ? await fillFreeSeats(client, eventId, event.capacity) : [];
    return { ok: true, previousStatus: registration.status, eventId, promoted };
  });
}

export async function getRegistration(pool: Pool, token: string, now = new Date()): Promise<RegistrationView | null> {
  const { rows } = await pool.query<{
    id: string;
    event_id: string;
    title: string;
    starts_at: Date;
    name: string;
    email: string;
    status: RegistrationStatus;
    position: string | null;
  }>(
    // Status and position in one statement (one snapshot): reading the position separately
    // could see a promotion that happened after the status was read ("waitlisted, #0").
    `SELECT r.id::text, r.event_id, e.title, e.starts_at, r.name, r.email, r.status,
            CASE WHEN r.status = 'waitlisted' THEN
              (SELECT count(*) FROM registrations w
                WHERE w.event_id = r.event_id AND w.status = 'waitlisted' AND w.id <= r.id)
            END AS position
       FROM registrations r JOIN events e ON e.id = r.event_id
      WHERE r.token_hash = $1`,
    [hashToken(token)],
  );
  const row = rows[0];
  if (!row) return null;
  return {
    eventId: row.event_id,
    eventTitle: row.title,
    startsAt: row.starts_at,
    name: row.name,
    email: row.email,
    status: row.status,
    position: row.position === null ? null : Number(row.position),
    started: row.starts_at <= now,
  };
}
