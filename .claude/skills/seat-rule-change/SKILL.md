---
name: seat-rule-change
description: Use when changing who gets a seat, waitlist order, cancel or promotion behaviour, or anything in src/lib/seats.ts or db/schema.sql. Walks through spec, lock rules, a failing concurrency test first, and the mutation check.
---

# Changing a seat rule

Seat rules are where a bug costs real people their place. Follow these steps in order; do not skip the failing test.

1. **Write the rule down first.** Add or change the assumption (A-number) and acceptance criterion (AC-number) in `docs/spec.md`. If the rule is a judgement call (for example "what happens to the waitlist when capacity shrinks"), stop and ask the human; do not pick a policy yourself.
2. **Read** `docs/decisions/001-lock-the-event-row.md` and the function you are changing in `src/lib/seats.ts`.
3. **Write the test before the code** in `tests/seats.test.ts`, against the real database (`tests/helpers.ts`). If the rule can race (two people, one seat; two cancels; a double click), the test must fire the requests in parallel with `Promise.all`, and assert on final database state with `statuses()`, not only on return values. Run it and see it fail for the right reason.
4. **Implement** inside `withTransaction`, starting with `SELECT … FROM events WHERE id = $1 FOR UPDATE`. Lock order: event row, then registration rows. Never call email or HTTP inside the transaction; return what the caller needs and let `actions.ts` use `after()`.
5. **Schema changes** go in `db/schema.sql` as idempotent statements (`IF NOT EXISTS`, `ADD COLUMN IF NOT EXISTS`). Never `DROP` or `TRUNCATE` there; the guard hook blocks it.
6. **Mutation check.** Temporarily remove the `FOR UPDATE` (or the new guard you added) and run `npx vitest run tests/seats.test.ts` three times. At least one of your new tests must fail. Restore the code. If nothing fails, the test does not protect the rule: fix the test.
7. Run the `concurrency-auditor` agent on the diff and fix what it finds.
8. Finish with the `verify` skill and a `CHANGELOG.md` entry.
