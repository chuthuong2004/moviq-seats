# ADR 001: Lock the event row for every seat change

**Status:** accepted

## Context

The one rule that must never break is "no more confirmed attendees than seats". Sign-up is "count confirmed, then insert", and cancel is "free a seat, then promote the first waitlisted person". Both are read-then-write, so two requests running at the same time can both see one free seat (oversold event) or both promote the same person.

## Options

1. **`SELECT … FOR UPDATE` on the event row** at the start of every transaction that changes registrations. Changes for one event run one at a time; different events never wait for each other.
2. **`SERIALIZABLE` isolation with retries.** Correct, but every code path needs a retry loop, and a missed one is a bug that only appears under load.
3. **A `seats_taken` counter with a conditional update** (`UPDATE … SET seats_taken = seats_taken + 1 WHERE seats_taken < capacity`). Fast, but the waitlist position and promotion still need ordering guarantees, so a lock comes back anyway.
4. **A queue (one worker per event).** Scales to ticket drops, but adds infrastructure and makes sign-up asynchronous.

## Decision

Option 1. It is the simplest approach that is clearly correct, and it is easy to check in review: one rule ("lock the event first") instead of a property of the whole system.

Lock order is always event row, then registration row, so two transactions cannot deadlock. The waitlist order is the registration `id` (a `bigserial`), assigned while the lock is held, so id order equals acceptance order.

## Consequences

- Throughput per event is limited to one seat change at a time. A transaction here takes a few milliseconds, so this is fine for hundreds of sign-ups per second per event, far above the target. A ticket-drop scale event would need option 4.
- Tests prove it: `tests/seats.test.ts` runs 30 parallel sign-ups for 5 seats and 3 parallel cancels. With the lock removed, both tests fail on every run (checked on purpose).
- Every future code path that changes registrations must take the lock. This rule is in `CLAUDE.md`, and the `concurrency-auditor` agent checks for it.
