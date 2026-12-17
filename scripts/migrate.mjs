// Applies db/schema.sql (idempotent) and, with --seed, adds demo data to an empty database.
// Usage: node scripts/migrate.mjs [--seed]
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set");
  process.exit(1);
}

// Postgres may still be starting when the app container starts. A pg.Client that failed to
// connect cannot be reused, so each attempt gets a new one.
let client;
for (let attempt = 1; ; attempt++) {
  client = new pg.Client({ connectionString: url });
  try {
    await client.connect();
    break;
  } catch (error) {
    await client.end().catch(() => {});
    if (attempt >= 30) throw error;
    console.log(`waiting for the database (${error.code ?? error.message})`);
    await new Promise((r) => setTimeout(r, 1000));
  }
}

try {
  await client.query(readFileSync(path.join(root, "db", "schema.sql"), "utf8"));
  console.log("schema applied");

  if (process.argv.includes("--seed")) await seed();
} finally {
  await client.end();
}

async function seed() {
  const { rows } = await client.query("SELECT count(*)::int AS n FROM events");
  if (rows[0].n > 0) {
    console.log("seed skipped: database already has events");
    return;
  }

  const day = 24 * 60 * 60 * 1000;
  const at = (days, hourUtc) => {
    const d = new Date(Date.now() + days * day);
    d.setUTCHours(hourUtc, 0, 0, 0);
    return d;
  };

  const insertEvent = async (title, startsAt, capacity) =>
    (
      await client.query("INSERT INTO events (title, starts_at, capacity) VALUES ($1, $2, $3) RETURNING id", [
        title,
        startsAt,
        capacity,
      ])
    ).rows[0].id;

  // Demo tokens are fixed so the README can link to them. Real tokens are random.
  const insertPerson = async (eventId, name, status, token) =>
    client.query(
      `INSERT INTO registrations (event_id, name, email, status, token_hash, confirmed_at)
       VALUES ($1, $2, $3, $4, $5, CASE WHEN $4::text = 'confirmed' THEN now() END)`,
      [
        eventId,
        name,
        `${name.toLowerCase().replace(/\s+/g, ".")}@example.com`,
        status,
        createHash("sha256").update(token).digest("hex"),
      ],
    );

  // 12:00 UTC = 19:00 in Ho Chi Minh City.
  const full = await insertEvent("Small React Native meetup", at(3, 12), 3);
  await insertPerson(full, "Alice Nguyen", "confirmed", "demo-alice");
  await insertPerson(full, "Bao Tran", "confirmed", "demo-bao");
  await insertPerson(full, "Chi Le", "confirmed", "demo-chi");
  await insertPerson(full, "Dung Pham", "waitlisted", "demo-dung");
  await insertPerson(full, "Em Vo", "waitlisted", "demo-em");

  const open = await insertEvent("Friday board game night", at(5, 11), 8);
  await insertPerson(open, "Giang Ho", "confirmed", "demo-giang");

  await insertEvent("Postgres study group", at(10, 2), 20);

  console.log("seed added: 3 events. Demo private links: /r/demo-alice (confirmed), /r/demo-dung (waitlist #1)");
}
