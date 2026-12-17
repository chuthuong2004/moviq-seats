# Seats

Event sign-ups with a fair waitlist. An organizer creates an event with a number of seats. People sign up with a name and email. When the event is full they join a waitlist and see their place in line. When someone with a seat cancels, the person who has waited longest gets it automatically and is emailed. In English and Vietnamese.

**Stack:** Next.js 16 (App Router, Server Actions), React 19, TypeScript, PostgreSQL 17, shadcn/ui + Tailwind 4, next-intl, Zod 4, Vitest. Docker Compose for a one-command start; Mailpit catches emails locally.

| | |
| --- | --- |
| Part 1 answers | [PART1_ANSWERS.md](PART1_ANSWERS.md) |
| Product spec, assumptions, acceptance criteria | [docs/spec.md](docs/spec.md) |
| Design system | [DESIGN.md](DESIGN.md) |
| Decisions (ADRs) | [docs/decisions/](docs/decisions/) |
| How AI is used and checked | [docs/ai-workflow.md](docs/ai-workflow.md), [CLAUDE.md](CLAUDE.md), [.claude/](.claude/) |
| What changed | [CHANGELOG.md](CHANGELOG.md) |

## Run it

Needs Docker.

```bash
docker compose up --build
```

- **App:** http://localhost:3000. Demo data is seeded on first start: a full event with a waitlist, an event with free seats, an empty one.
- **Emails the app sends:** http://localhost:8025 (Mailpit).
- **Try the main flow:** open http://localhost:3000/r/demo-alice (Alice has a seat) and cancel it. On the event page, Dung has moved from waitlist #1 to a seat, and Mailpit has Dung's "A seat opened up" email. http://localhost:3000/r/demo-dung is Dung's private page.
- **Language:** EN / VI switch in the header. The first visit follows the browser's language.
- Health check: http://localhost:3000/api/health

All ports are bound to 127.0.0.1. Postgres is on host port 55432 so it does not clash with a local Postgres.

### Development

```bash
npm install
docker compose up -d db mail      # Postgres (also creates the seats_test database) and Mailpit
cp .env.example .env.local
npm run db:migrate -- --seed      # schema + demo data
npm run dev                       # http://localhost:3000
npm run check                     # lint, typecheck, tests, production build (what CI runs)
```

## What is in it

| Page | What it does |
| --- | --- |
| `/` | Upcoming events with seats left or "Full, N waiting", and a small seat bar for each |
| `/events/new` | Create an event: name, date and time (with a preview of what attendees will see), number of seats |
| `/events/[id]` | Seats left as a big number and a seat map (taken, free, people waiting), who is going, the numbered waitlist, and the sign-up card |
| `/r/[token]` | The attendee's private page: their seat or place in line, cancel (with a confirm step), copy link |

All seat rules live in one file, [`src/lib/seats.ts`](src/lib/seats.ts). Server Actions validate input with Zod, call it, revalidate and redirect. Pages only read.

## Assumptions

The brief left these open. Each is in [docs/spec.md](docs/spec.md) with its reason, and I would confirm them with the client.

1. **No accounts.** Anyone can create an event or sign up.
2. **People cancel with a private link** (`/r/<token>`), shown after sign-up and emailed. Without accounts, something has to stop people cancelling each other. 256 random bits; only the SHA-256 hash is stored ([ADR 002](docs/decisions/002-private-links-instead-of-accounts.md)).
3. **One active sign-up per email per event,** compared trimmed and lowercase. After cancelling you can sign up again, at the back of the line.
4. **First come, first served; promotion is instant.** No "accept within 24 hours" step (see Next).
5. **Names are public, emails never are.** The brief asks for attendee lists; emails are personal data.
6. **Leaving the waitlist promotes nobody;** the people behind move up one place.
7. **Sign-up and cancel close when the event starts.** Past events leave the home page, but their pages still work.
8. **Times are stored in UTC and shown in one zone,** Asia/Ho_Chi_Minh (configurable). The organizer's browser sends an exact instant, so the server never guesses a zone.
9. **Capacity 1 to 10,000, fixed after creation.** Shrinking capacity is a policy question (who loses their seat?) I would ask about, not guess.
10. **English and Vietnamese, same URLs.** A link shared in a group chat opens in each reader's language ([ADR 004](docs/decisions/004-two-languages-without-locale-urls.md)).
11. **Sign-up and event creation are rate limited per IP** (10 sign-ups per 10 minutes, 10 events per hour). A public form with no accounts is an easy spam target.

## Decisions and trade-offs

**The database protects the seat count.** The rule that must never break is "no more confirmed people than seats, and the waitlist in order". Every change to who holds a seat starts by locking that event's row (`SELECT … FOR UPDATE`), so changes for one event run one at a time and different events never wait for each other. A partial unique index backs up the duplicate-email rule. ([ADR 001](docs/decisions/001-lock-the-event-row.md))
- *Considered:* `SERIALIZABLE` with retries (correct, but retry code on every path) and an optimistic counter (fast, but the waitlist still needs a lock). A row lock is the simplest thing that is clearly correct at this scale. It would only become a bottleneck at thousands of sign-ups per second on one event, which needs a queue anyway. A 5-second `lock_timeout` stops a very busy event from tying up the connection pool.

**Promotion happens in the same transaction as the cancel.** No background job that can lag or fail: the seat is never empty after the cancel commits.

**Email after the commit, after the response.** Next.js `after()` sends it once the user has been redirected. It is best effort with short SMTP timeouts, so a slow or broken mail server can never block a sign-up or undo one ([ADR 003](docs/decisions/003-email-after-commit.md)). The trade-off: a failed email is logged, not retried (see Next).

**History, not deletes.** A status column (`confirmed`, `waitlisted`, `cancelled`) plus timestamps. Waitlist order is the row id; positions are computed, so nothing has to be renumbered.

**Postgres in tests, not mocks.** This problem is about concurrency, so the tests use the same locks as production.

**Server Actions, no separate API.** One codebase, one deploy, built-in Origin check against cross-site posts. If a mobile app needed an API, route handlers would call the same `seats.ts` functions.

**A real design system, not a default theme.** [DESIGN.md](DESIGN.md) is the source of truth for screens: one memorable element (the seat map shows taken seats, free seats and the line at a glance), tokens, type, layout, the states every screen handles, writing rules in both languages, and an accessibility floor. Built on shadcn/ui so the components are accessible and owned by the repo.

**Be Vietnam Pro, one family.** Drawn for Vietnamese, so stacked diacritics (ễ, ặ) do not collide, and it reads well in English. Self-hosted, no Google Fonts call.

**Two languages without locale URLs.** next-intl, a cookie, then `Accept-Language`. Validation schemas return keys; actions translate them. Each registration stores its language, so a promotion email reaches the promoted person in their language even when someone using the other language cancelled.

## Tests and why these

```bash
npm test     # 31 tests; the seat tests run against real Postgres (seats_test database)
```

I tested where a bug would hurt people and be hard to see in a demo:

- **30 people sign up at the same moment for 5 seats.** Exactly 5 confirmed, waitlist positions exactly 1 to 25. This is the race that oversells events, and it only appears with real parallel transactions.
- **3 confirmed people cancel at the same moment:** exactly the first three waiting are promoted, once each.
- **Cancels and new sign-ups at the same moment:** freed seats go to people already waiting, never to a newcomer, and the waitlist has no gaps.
- **5 parallel sign-ups with the same email:** one gets the spot, four get a clear "already signed up", not a database error.
- **A double-clicked cancel** counts once and frees one seat.
- **Order and rules:** longest wait is promoted, leaving the waitlist promotes nobody, duplicate email (case and spaces ignored), sign up again after cancelling (back of the line), closed after start, only the token hash stored, a bad event id is "not found", not a 500.
- **Languages:** the registration keeps its language; an explicit locale wins over the visitor's cookie (the email bug below); English and Vietnamese have exactly the same keys; every validation error has a message.
- **Input and abuse:** names must be one plain line (the email-injection finding below); a forged `X-Forwarded-For` cannot dodge the rate limit; the rate limit holds under parallel hits.
- **Time:** 19:00 at UTC+7 is stored as 12:00 UTC and shown as 19:00 (GMT+7) in both languages.

**The tests can fail.** I removed `FOR UPDATE` from the event lock and ran the seat tests three times: all four concurrency tests failed every time; with the lock back they pass. An independent review agent repeated this check.

Not covered by automated tests: the UI. I checked every screen in a browser (Playwright) at 390px and 1280px in both languages, including errors, the cancel dialog and the emails in Mailpit. End-to-end tests are in "Next".

## Extra feature: emails

The attendee gets their private link by email after signing up, and a promoted person gets "A seat opened up", each in the language they signed up in. Automatic promotion is not much use if the promoted person never finds out: they would not come and the seat would be wasted. It also means closing the tab does not lose the private link.

## Production details

- Security headers on every response; `no-referrer`, `noindex` and `no-store` on private links. Tokens and email bodies are never logged; mail errors are logged as codes, without addresses.
- Rate limits stored in Postgres, so they hold across several app instances. Behind a proxy, set `TRUSTED_PROXY_HOPS` to the number of proxies (default 1).
- `/api/health` checks the database; the Docker healthcheck uses it.
- Error page and loading skeletons on every route; forms keep what you typed after an error.
- Multi-stage Docker image with Next.js standalone output, running as a non-root user; migrations run on start and are idempotent.
- CI (GitHub Actions): lint, typecheck, tests against a Postgres service, build, Docker build.

## Not done, and what I would do next

1. **Organizer controls:** an organizer link to edit the event, change capacity, remove people, close sign-ups. Today nobody can change an event after creating it.
2. **Resend my link:** today a lost email means a lost private link. A "send me my link again" form would email it to the address on file, and must answer the same way whether or not the email is registered.
3. **Don't reveal who signed up:** the "already signed up" message tells anyone that an email is registered for an event. Fine for a meetup, not for a sensitive event; the fix is the same neutral answer plus an email.
4. **Accept within a time limit:** a promoted person confirms within, say, 24 hours, or the seat moves on. Needs a scheduled job; `confirmed_at` is ready for it.
5. **Reliable email:** an outbox table written in the same transaction and a worker with retries. Email verification before a spot counts.
6. **HTTP 404 for unknown links:** unknown event or private links show "Not found" (and are `noindex`), but the status code is 200 because the loading skeleton starts streaming first. Check existence before the streamed part.
7. **End-to-end tests** with Playwright for the main flows in both languages; live updates of the waitlist position.

## Time spent

<!-- TODO before sending: replace the [fill in] values with real numbers. -->
- Core brief (seat rules, tests, pages, Docker, first README): about **[fill in]** hours.
- Then, on purpose, beyond the 3-hour guide: design system and shadcn UI, English and Vietnamese, rate limits and production details, the agent harness and the review round: about **[fill in]** hours.
- Part 1 answers: about **[fill in]** minutes.

## AI usage notes

I built this with Claude Code inside a harness that lives in the repo ([docs/ai-workflow.md](docs/ai-workflow.md)): `CLAUDE.md` with rules that are not negotiable, skills that are checklists for each kind of change, hooks that block risky files and lint every edit, and four review agents that run as independent subagents. I decided the data model, the locking approach and the product assumptions before generating code, and I read every line that touches seats.

**Moments where I rejected or changed what the AI produced** (the full log is in [docs/ai-workflow.md](docs/ai-workflow.md#corrections-log)):

1. **Promotion emails in the wrong language.** The AI's next-intl setup always read the visitor's cookie and ignored the locale the mailer passed in. So when Alice cancelled from the Vietnamese interface, Dung, who signed up in English, got a Vietnamese email. Unit tests passed, because they checked the stored language, not the email. I caught it by reading the actual emails in Mailpit during the Docker run, checked the next-intl docs to confirm how the override works, moved the logic into a small pure function and added a regression test.
2. **Validating the email before trimming it.** The first schema was `z.email().trim()`, which checks the format before removing spaces, so an email pasted with a trailing space (common on phones) was rejected. Changed to trim, then validate, with a test.
3. **A validation error wiped the whole form.** Clicking through in a browser, one wrong field (capacity 0) cleared the name and date too: React 19 resets a form after its action, and the generated forms kept no values. Tests could not see this. The actions now send back what was typed and the inputs use it.
4. **The "has the event started?" rule was in two places**, the page (with `Date.now()` in render) and `seats.ts`. The linter flagged the impure render; the real problem was a rule that could drift. It now lives only in `seats.ts`, with an injectable clock and a test.

**What the review agents found.** Before calling it done I ran the four agents from `.claude/agents/` as independent subagents on the whole tree. None found a seat-rule bug, and the concurrency auditor repeated the mutation check. They did find real problems, which I fixed:
- **Email injection (security agent):** a "name" with line breaks wrote its own paragraphs, with a fake link, into the email Seats sends to any address. Names and titles must now be one plain line.
- **Rate limit bypass (reviewer):** the client IP was the first `X-Forwarded-For` entry, which the client controls.
- **Wrong event time for organizers outside GMT+7 (reviewer):** fixed with a live preview of what attendees will see.
- **Two-snapshot reads, pool exhaustion under a hot event, two missing race tests (concurrency agent).**
- **Accessibility and copy gaps (UI agent):** unlinked hints and errors, a faint focus ring, line height too tight for Vietnamese, inconsistent Vietnamese terms.

One finding is written down instead of fixed (HTTP 200 for unknown links, "Next" item 6). The full table is in [docs/ai-workflow.md](docs/ai-workflow.md#what-the-review-agents-found-on-the-near-final-code).

**What I did not trust and checked myself:**
- **The locking.** The mutation check above, and I read the promotion `UPDATE` line by line to confirm it can never promote more people than there are free seats.
- **Library APIs**, against current docs instead of the AI's memory: Zod 4 uses `{ error }` not `{ message }`; Next.js 16 has async `params`, `after()`, and a starter setting (`cacheComponents`) I turned off; next-intl's request config receives explicit locale overrides.
- **Private links:** random token (not an id), only the hash stored, `no-referrer` and `noindex` headers, no email on public pages, all SQL parameterized.
- **The Vietnamese copy:** written, not machine-translated, and read on screen at phone width.
