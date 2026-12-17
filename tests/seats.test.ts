/**
 * These tests run against a real Postgres, not mocks: the bugs that matter here
 * (overselling the last seat, promoting the same person twice) only show up with real
 * transactions and real locks. See README "Tests" for why these cases were chosen.
 */
import type { Pool } from "pg";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { cancel, getEvent, getRegistration, hashToken, signUp } from "@/lib/seats";
import { makeEvent, resetDatabase, statuses, testPool } from "./helpers";

let pool: Pool;

beforeEach(async () => {
  pool ??= testPool();
  await resetDatabase(pool);
});

afterAll(async () => {
  await pool?.end();
});

async function join(eventId: string, n: number) {
  const result = await signUp(pool, { eventId, name: `Person ${n}`, email: `p${n}@example.com` });
  if (!result.ok) throw new Error(`sign-up ${n} failed: ${result.reason}`);
  return result;
}

describe("capacity under concurrent sign-ups", () => {
  it("never confirms more people than there are seats, and gives the waitlist unique positions", async () => {
    const eventId = await makeEvent(pool, 5);

    // 30 sign-ups at the same moment for 5 seats.
    const results = await Promise.all(Array.from({ length: 30 }, (_, i) => join(eventId, i)));

    expect(results.filter((r) => r.status === "confirmed")).toHaveLength(5);
    const positions = results
      .filter((r) => r.status === "waitlisted")
      .map((r) => r.position)
      .sort((a, b) => a! - b!);
    expect(positions).toEqual(Array.from({ length: 25 }, (_, i) => i + 1));

    const event = await getEvent(pool, eventId);
    expect(event?.confirmedCount).toBe(5);
    expect(event?.waitlistCount).toBe(25);
  });
});

describe("cancel and automatic promotion", () => {
  it("promotes the person who has waited longest when a confirmed attendee cancels", async () => {
    const eventId = await makeEvent(pool, 2);
    const a = await join(eventId, 1);
    await join(eventId, 2);
    await join(eventId, 3); // waitlist #1
    await join(eventId, 4); // waitlist #2

    const result = await cancel(pool, a.token);

    expect(result).toMatchObject({ ok: true, previousStatus: "confirmed" });
    expect(result.ok && result.promoted.map((p) => p.email)).toEqual(["p3@example.com"]);
    expect(await statuses(pool, eventId)).toEqual([
      { email: "p1@example.com", status: "cancelled" },
      { email: "p2@example.com", status: "confirmed" },
      { email: "p3@example.com", status: "confirmed" },
      { email: "p4@example.com", status: "waitlisted" },
    ]);
    const p4 = await getEvent(pool, eventId);
    expect(p4?.waitlist).toEqual([{ name: "Person 4", position: 1 }]);
  });

  it("does not promote anyone when a waitlisted person leaves, and moves the people behind them up", async () => {
    const eventId = await makeEvent(pool, 1);
    await join(eventId, 1);
    const w1 = await join(eventId, 2);
    const w2 = await join(eventId, 3);

    const result = await cancel(pool, w1.token);

    expect(result).toMatchObject({ ok: true, previousStatus: "waitlisted", promoted: [] });
    expect((await getRegistration(pool, w2.token))?.position).toBe(1);
    expect((await getEvent(pool, eventId))?.confirmedCount).toBe(1);
  });

  it("fills each freed seat exactly once when several attendees cancel at the same moment", async () => {
    const eventId = await makeEvent(pool, 3);
    const confirmed = await Promise.all([1, 2, 3].map((n) => join(eventId, n)));
    for (const n of [4, 5, 6, 7]) await join(eventId, n);

    const results = await Promise.all(confirmed.map((c) => cancel(pool, c.token)));

    const promoted = results.flatMap((r) => (r.ok ? r.promoted.map((p) => p.email) : []));
    expect(promoted.sort()).toEqual(["p4@example.com", "p5@example.com", "p6@example.com"]);
    const event = await getEvent(pool, eventId);
    expect(event?.confirmedCount).toBe(3);
    expect(event?.waitlist).toEqual([{ name: "Person 7", position: 1 }]);
  });

  it("treats a double-clicked cancel as one cancellation", async () => {
    const eventId = await makeEvent(pool, 1);
    const a = await join(eventId, 1);
    await join(eventId, 2);
    await join(eventId, 3);

    const [first, second] = await Promise.all([cancel(pool, a.token), cancel(pool, a.token)]);

    const outcomes = [first, second].map((r) => (r.ok ? "ok" : r.reason)).sort();
    expect(outcomes).toEqual(["already_cancelled", "ok"]);
    // Only one seat was freed, so only one person moves up.
    expect(await statuses(pool, eventId)).toEqual([
      { email: "p1@example.com", status: "cancelled" },
      { email: "p2@example.com", status: "confirmed" },
      { email: "p3@example.com", status: "waitlisted" },
    ]);
  });
});

describe("sign-ups and cancels racing each other", () => {
  it("never lets a new sign-up jump the waitlist while seats are being freed", async () => {
    const eventId = await makeEvent(pool, 3);
    const confirmed = await Promise.all([1, 2, 3].map((n) => join(eventId, n)));
    for (const n of [4, 5, 6]) await join(eventId, n); // waitlist #1..#3

    // 3 cancels and 10 new sign-ups at the same moment.
    await Promise.all([
      ...confirmed.map((c) => cancel(pool, c.token)),
      ...Array.from({ length: 10 }, (_, i) => join(eventId, 100 + i)),
    ]);

    const rows = await statuses(pool, eventId);
    // The freed seats go to the people who were already waiting, never to a newcomer.
    expect(rows.filter((r) => r.status === "confirmed").map((r) => r.email)).toEqual([
      "p4@example.com",
      "p5@example.com",
      "p6@example.com",
    ]);
    const event = await getEvent(pool, eventId);
    expect(event?.waitlist.map((w) => w.position)).toEqual(Array.from({ length: 10 }, (_, i) => i + 1));
  });

  it("answers parallel sign-ups with the same email with one seat and a clear refusal, not a crash", async () => {
    const eventId = await makeEvent(pool, 5);

    const results = await Promise.all(
      Array.from({ length: 5 }, () => signUp(pool, { eventId, name: "Ann", email: "ann@example.com" })),
    );

    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(results.filter((r) => !r.ok && r.reason === "already_registered")).toHaveLength(4);
  });
});

describe("rules around sign-up and cancel", () => {
  it("remembers the language someone signed up in, so their promotion email uses it", async () => {
    const eventId = await makeEvent(pool, 1);
    const first = await join(eventId, 1);
    await signUp(pool, { eventId, name: "Lan", email: "lan@example.com", locale: "vi" });

    const result = await cancel(pool, first.token);

    expect(result.ok && result.promoted).toEqual([expect.objectContaining({ email: "lan@example.com", locale: "vi" })]);
  });

  it("rejects a second active sign-up with the same email, ignoring case and spaces", async () => {
    const eventId = await makeEvent(pool, 5);
    await signUp(pool, { eventId, name: "Ann", email: "ann@example.com" });

    const again = await signUp(pool, { eventId, name: "Ann again", email: "  ANN@Example.com " });

    expect(again).toEqual({ ok: false, reason: "already_registered" });
  });

  it("lets someone sign up again after cancelling, at the back of the line", async () => {
    const eventId = await makeEvent(pool, 1);
    const ann = await signUp(pool, { eventId, name: "Ann", email: "ann@example.com" });
    await join(eventId, 2); // waitlisted, then promoted when Ann cancels
    if (!ann.ok) throw new Error("setup failed");
    await cancel(pool, ann.token);

    const again = await signUp(pool, { eventId, name: "Ann", email: "ann@example.com" });

    expect(again).toMatchObject({ ok: true, status: "waitlisted", position: 1 });
  });

  it("closes sign-ups and cancellations once the event has started", async () => {
    const startsAt = new Date(Date.now() + 60_000);
    const eventId = await makeEvent(pool, 2, startsAt);
    const a = await join(eventId, 1);
    const later = new Date(startsAt.getTime() + 1);

    expect(await signUp(pool, { eventId, name: "Late", email: "late@example.com" }, later)).toEqual({
      ok: false,
      reason: "closed",
    });
    expect(await cancel(pool, a.token, later)).toEqual({ ok: false, reason: "closed" });
  });

  it("stores only a hash of the private link token, and rejects unknown tokens", async () => {
    const eventId = await makeEvent(pool, 1);
    const a = await join(eventId, 1);

    const { rows } = await pool.query("SELECT token_hash FROM registrations");
    expect(rows[0].token_hash).toBe(hashToken(a.token));
    expect(rows[0].token_hash).not.toContain(a.token);
    expect(await cancel(pool, "not-a-real-token")).toEqual({ ok: false, reason: "not_found" });
    expect(await getRegistration(pool, "not-a-real-token")).toBeNull();
  });

  it("returns not found for an id that is not a UUID instead of a database error", async () => {
    expect(await getEvent(pool, "1 OR 1=1")).toBeNull();
    expect(await signUp(pool, { eventId: "abc", name: "A", email: "a@example.com" })).toEqual({
      ok: false,
      reason: "not_found",
    });
  });
});
