import { readFileSync } from "node:fs";
import path from "node:path";
import { Pool } from "pg";
import { createEvent } from "@/lib/seats";

const url = process.env.TEST_DATABASE_URL ?? "postgres://seats:seats@localhost:55432/seats_test";

export function testPool() {
  // Bigger than the app's pool so tests can really run 30 transactions at the same time.
  return new Pool({ connectionString: url, max: 40 });
}

export async function resetDatabase(pool: Pool) {
  await pool.query(readFileSync(path.join(__dirname, "..", "db", "schema.sql"), "utf8"));
  await pool.query("TRUNCATE registrations, events, rate_limits RESTART IDENTITY CASCADE");
}

export function inOneHour() {
  return new Date(Date.now() + 60 * 60 * 1000);
}

export async function makeEvent(pool: Pool, capacity: number, startsAt = inOneHour()) {
  return createEvent(pool, { title: `Test event (${capacity} seats)`, startsAt, capacity });
}

export async function statuses(pool: Pool, eventId: string) {
  const { rows } = await pool.query<{ email: string; status: string }>(
    "SELECT email, status FROM registrations WHERE event_id = $1 ORDER BY id",
    [eventId],
  );
  return rows;
}
