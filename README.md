# Seats

Event sign-ups with a fair waitlist. Organizers create an event with a fixed number of seats and share its link. People sign up with a name and email; when the event is full they join a waitlist and see their place in line. When someone with a seat cancels, the person who has waited longest gets it automatically and is emailed. English and Vietnamese.

![Event page: seat map with taken seats and the waiting line, attendees, waitlist and the sign-up card](docs/screenshots/event.png)

**Live:** https://seats.tangokit.cloud (demo data; deployed from `main` by CI/CD, see [docs/deployment.md](docs/deployment.md)). The live demo does not send email: your private link is shown right after you sign up. To see the sign-up and "a seat opened up" emails, run it locally and open Mailpit at http://localhost:8025.

> **Reviewing the take-home?** Try the [live site](https://seats.tangokit.cloud), or run it locally with `docker compose up --build` ([Quick start](#quick-start)), then read [Take-home notes](#take-home-notes) for assumptions, trade-offs, the extra feature, time spent and AI usage. Part 1 answers are in [PART1_ANSWERS.md](PART1_ANSWERS.md).

## Contents

- [Features](#features)
- [Tech stack](#tech-stack)
- [Architecture](#architecture)
- [Getting started](#getting-started)
- [Configuration](#configuration)
- [Scripts](#scripts)
- [Project structure](#project-structure)
- [Testing](#testing)
- [Deployment and operations](#deployment-and-operations)
- [Security](#security)
- [Contributing and AI agents](#contributing-and-ai-agents)
- [Roadmap](#roadmap)
- [Take-home notes](#take-home-notes)

## Features

- **Create an event** with a name, date and time (with a live preview of what attendees will see in the event's time zone) and a number of seats.
- **Event page:** seats left, a seat map of taken and free seats with the waiting line after it, who is going, the numbered waitlist, and the sign-up card.
- **Sign up** with a name and email: you get a seat if one is free, otherwise a place in the waitlist with your position.
- **Automatic promotion:** when someone with a seat cancels, the person who has waited longest gets it in the same transaction, and is emailed.
- **Private link per attendee** (`/r/<token>`), shown as a ticket: your seat or place in line, cancel with a confirm step, copy link. No accounts.
- **Remembers you on this device:** the event page shows "You are #2 on the waitlist" instead of the form once you have signed up or opened your link.
- **Emails** with the private link after sign-up and "A seat opened up" on promotion, in the language the person signed up in.
- **English and Vietnamese**, chosen by a switch or the browser's language; the same URLs in both.
- **Production basics:** rate limits, security headers, health check, error and loading states, Docker image, CI.

<table>
  <tr>
    <td width="30%" valign="top"><img src="docs/screenshots/event-mobile.png" alt="Event page on a phone in Vietnamese, showing 'You are #1 on the waitlist' instead of the form"></td>
    <td valign="top">
      <img src="docs/screenshots/home.png" alt="Upcoming events with calendar tiles and seat availability"><br>
      <img src="docs/screenshots/ticket.png" alt="Private page shown as a ticket with the attendee's waitlist position">
    </td>
  </tr>
</table>

## Tech stack

| Layer | Choice | Why |
| --- | --- | --- |
| Framework | Next.js 16 (App Router, Server Components, Server Actions), React 19, TypeScript | One codebase and one deploy; Server Actions come with an Origin check |
| Database | PostgreSQL 17 via `pg` | Row locks make the seat rules simple and provably correct ([ADR 001](docs/decisions/001-lock-the-event-row.md)) |
| Validation | Zod 4 | One schema per form, validated on the server |
| UI | shadcn/ui (Radix), Tailwind CSS 4, lucide icons, sonner toasts | Accessible components owned by the repo; tokens from [DESIGN.md](DESIGN.md) |
| Font | Be Vietnam Pro (self-hosted) | Drawn for Vietnamese diacritics, reads well in English |
| i18n | next-intl | Server Components, Server Actions and emails, ICU plurals ([ADR 004](docs/decisions/004-two-languages-without-locale-urls.md)) |
| Email | nodemailer; Mailpit locally | Sent after the commit and the response ([ADR 003](docs/decisions/003-email-after-commit.md)) |
| Tests | Vitest against a real Postgres | The bugs that matter only appear with real transactions |
| Delivery | Docker Compose, multi-stage image, GitHub Actions → GHCR → VPS behind Traefik | One command to run locally; every push to `main` is checked, built and deployed ([ADR 005](docs/decisions/005-deploy-to-a-vps-with-github-actions.md)) |

## Architecture

```mermaid
flowchart LR
  B[Browser] -->|pages| RSC[Server Components]
  B -->|forms| SA[Server Actions<br/>validate with Zod, rate limit]
  RSC --> L[src/lib/seats.ts<br/>all seat rules]
  SA --> L
  L -->|"BEGIN; SELECT … FOR UPDATE on the event row; …; COMMIT"| PG[(PostgreSQL)]
  SA -.->|"after(): once the response is sent"| M[mailer.ts] -.-> SMTP[SMTP / Mailpit]
```

- **One module owns the rules.** Every change to who holds a seat goes through `src/lib/seats.ts`. Each one starts by locking the event row, so sign-ups and cancels for one event run one at a time while different events never wait for each other. Pages and actions never write registration SQL.
- **Promotion is part of the cancel.** The same transaction fills freed seats from the waitlist in order (`UPDATE … WHERE id IN (SELECT … ORDER BY id LIMIT free_seats)`), so a seat is never left empty after a cancel commits.
- **Email never blocks or undoes a seat change.** It runs after the commit and after the response, best effort, with short SMTP timeouts.

**Data model**

| Table | Purpose | Notes |
| --- | --- | --- |
| `events` | id (uuid), title, starts_at (UTC), capacity | Capacity 1–10,000 |
| `registrations` | event, name, email, status (`confirmed` / `waitlisted` / `cancelled`), `token_hash`, locale, timestamps | Waitlist order is the row id; positions are computed. Partial unique index: one active sign-up per email per event. Only the SHA-256 of the private-link token is stored. |
| `rate_limits` | key, window, hits | Fixed windows, shared by all app instances |

The schema is in [db/schema.sql](db/schema.sql). It is idempotent and applied on every start by `scripts/migrate.mjs`.

**Full architecture document:** [docs/architecture.md](docs/architecture.md) covers context and container diagrams, the registration state machine, sequence diagrams for sign-up, cancel and promotion and the last-seat race, the concurrency model, invariants, security, trade-offs, a risk register, service-level targets and how the system is expected to grow.

## Getting started

### Prerequisites

- Docker with Compose v2 (for the quick start and for the database in development)
- Node.js 24 and npm (for local development only)

### Quick start

```bash
docker compose up --build
```

| What | Where |
| --- | --- |
| App | http://localhost:3000 |
| Emails the app sends (Mailpit) | http://localhost:8025 |
| Health check | http://localhost:3000/api/health |

Demo data is seeded on first start: a full event with a waitlist, an event with free seats and an empty one. To see the main flow, open http://localhost:3000/r/demo-alice (Alice has a seat) and cancel it. On the event page Dung moves from waitlist #1 to a seat, and Mailpit has Dung's "A seat opened up" email.

All ports are bound to 127.0.0.1. Postgres is published on host port 55432 so it does not clash with a local Postgres. Reset the data with `docker compose down -v`.

### Local development

```bash
npm install
docker compose up -d db mail      # Postgres (also creates the seats_test database) and Mailpit
cp .env.example .env.local
npm run db:migrate -- --seed      # schema + demo data
npm run dev                       # http://localhost:3000
```

## Configuration

Set in `.env.local` for development; `docker-compose.yml` sets them for the container.

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `DATABASE_URL` | yes | — | Postgres connection string |
| `APP_URL` | yes in production | `http://localhost:3000` | Public base URL, used for links in emails |
| `SMTP_URL` | no | unset: emails are only logged | `smtp://` or `smtps://` URL, credentials allowed. Use `127.0.0.1`, not `localhost`, for a local Mailpit |
| `MAIL_FROM` | no | `Seats <no-reply@seats.local>` | Sender address |
| `NEXT_PUBLIC_APP_TIMEZONE` | no | `Asia/Ho_Chi_Minh` | Time zone all times are shown in (build-time) |
| `TRUSTED_PROXY_HOPS` | no | `1` | Number of proxies in front of the app; the rate limit reads the client IP that many entries from the right of `X-Forwarded-For` |
| `TEST_DATABASE_URL` | tests only | `postgres://seats:seats@localhost:55432/seats_test` | Database the test suite resets |
| `SEED` | no | unset | Container only: `1` seeds demo data into an empty database on start. Do not set it in production |
| `PORT` | no | `3000` | Port the server listens on |

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` / `npm start` | Production build / server (the Docker image runs the standalone server instead) |
| `npm run check` | Lint, typecheck, tests and build: the definition of done, same as CI |
| `npm test` | Vitest; needs the `db` container |
| `npm run lint` / `npm run typecheck` | ESLint / `tsc --noEmit` |
| `npm run format` | Prettier on `src`, `tests`, `scripts` |
| `npm run db:migrate [-- --seed]` | Apply the schema (and seed demo data into an empty database) |

## Project structure

```
src/
  app/                    routes (App Router)
    page.tsx              upcoming events
    events/new/           create an event
    events/[id]/          event page, sign-up form
    r/[token]/            private page (ticket), cancel, copy link
    api/health/           health check
    actions.ts            Server Actions: validate, rate limit, call seats.ts, revalidate
  components/             app components: SeatMap, DateTile, StatusBadge, LocaleSwitcher, …
  components/ui/          shadcn/ui components (generated)
  lib/
    seats.ts              all seat rules and their transactions
    validation.ts         Zod schemas for every input
    rate-limit.ts         Postgres-backed rate limits
    mailer.ts             best-effort email after the response
    my-spots.ts           remembers private links on this device (httpOnly cookie)
    format.ts, db.ts      time formatting, pool and transactions
  i18n/                   language selection for next-intl
messages/                 en.json, vi.json: every user-visible string
db/schema.sql             idempotent schema
scripts/migrate.mjs       migrations and demo seed
tests/                    Vitest suites against Postgres
docs/                     architecture, spec, ADRs, AI workflow, screenshots
deploy/                   production compose file and the server-side deploy script
.github/workflows/        CI/CD: checks, image, deploy
.claude/                  agent harness: skills, review agents, hooks
```

## Testing

```bash
docker compose up -d db
npm test            # 39 tests
```

The seat tests run real parallel transactions against Postgres, because overselling and double promotion only happen under real concurrency:

- 30 simultaneous sign-ups for 5 seats: exactly 5 confirmed, waitlist positions exactly 1–25.
- 3 simultaneous cancels: exactly the first three waiting are promoted, once each.
- Cancels and new sign-ups at the same moment: freed seats go to people already waiting, never to a newcomer.
- 5 parallel sign-ups with one email: one spot, four clear "already signed up" answers, no database error.
- A double-clicked cancel frees one seat, not two.
- Rules: promotion order, leaving the waitlist, duplicate emails (case and spaces), re-sign-up goes to the back, closed after start, only token hashes stored.

Other suites cover input validation (including one-line names that cannot inject email content), the rate limit (also with a forged `X-Forwarded-For`), time display in both languages, language selection, translation key parity, and the device cookie.

**The tests can fail:** with `FOR UPDATE` removed from the event lock, the four concurrency tests fail on every run. The UI is checked by hand in a browser at 390px and 1280px in both languages; end-to-end tests are on the [roadmap](#roadmap).

## Deployment and operations

Production runs at **https://seats.tangokit.cloud** on a VPS shared with other apps, behind its existing Traefik (TLS from Let's Encrypt). The full runbook is in [docs/deployment.md](docs/deployment.md).

- **CI/CD** ([.github/workflows/ci.yml](.github/workflows/ci.yml)): every push and pull request runs lint, typecheck, the tests against Postgres and the build, and builds the Docker image. On `main` the image is pushed to GHCR tagged with the commit SHA, then deployed. A failing check deploys nothing.
- **Deploy:** CI connects with an SSH key that the server restricts to one script, [deploy/remote-deploy.sh](deploy/remote-deploy.sh). It pulls the image, runs `docker compose up --wait` and, if the healthcheck fails, rolls back to the previous version. A smoke test hits the live site at the end of every run.
- **Image:** multi-stage Dockerfile, Next.js standalone server, non-root `node` user. On start it applies the schema (idempotent), then starts the server.
- **Database:** PostgreSQL 17 in the same stack, on a private network, with a named volume. Backup and restore commands are in the runbook.
- **Behind a proxy:** set `TRUSTED_PROXY_HOPS` to the number of proxies that append to `X-Forwarded-For` (1 for the Traefik setup). Without a proxy, the rate limit can be dodged with a forged header.
- **Health:** `GET /api/health` returns 200 when the database answers, 503 otherwise. Compose, Traefik and the CI smoke test use it.
- **Scaling:** the app is stateless and can run several instances; rate limits live in Postgres. A single event's sign-ups are serialized by its row lock, with a 5-second `lock_timeout` so a very busy event cannot exhaust the connection pool (10 per instance).
- **Limits and logs:** 512 MB and 1 CPU for the app, 512 MB for Postgres, so this stack cannot starve its neighbours. Logs go to stdout with rotation. Private-link tokens, email bodies and recipient addresses are never logged.

## Security

- Private links are 256 random bits; only their SHA-256 is stored ([ADR 002](docs/decisions/002-private-links-instead-of-accounts.md)). `/r/*` sends `Referrer-Policy: no-referrer`, `X-Robots-Tag: noindex` and `Cache-Control: private, no-store`. The device cookie holding them is httpOnly and SameSite=Lax.
- Security headers on every response: `X-Content-Type-Options`, `frame-ancestors 'none'`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`.
- All SQL is parameterized; every input is validated with Zod on the server; names and titles must be one plain line.
- Rate limits on sign-up (10 per 10 minutes per IP) and event creation (10 per hour per IP).
- Emails are never shown on public pages.
- Known gaps are on the [roadmap](#roadmap): no link-resend flow, and "already signed up" reveals that an email is registered for an event.

## Contributing and AI agents

Read [CLAUDE.md](CLAUDE.md) first; it applies to people and AI agents alike. How the system fits together is in [docs/architecture.md](docs/architecture.md), requirements in [docs/spec.md](docs/spec.md), decisions in [docs/decisions/](docs/decisions/), and every screen follows [DESIGN.md](DESIGN.md).

A change is done when `npm run check` passes, new seat logic has a test (in parallel if it can race), [CHANGELOG.md](CHANGELOG.md) has an entry, and the review agents have been run.

The repo includes the harness used to build it with Claude Code: rules in `CLAUDE.md`, skills in `.claude/skills/`, four review agents in `.claude/agents/`, and hooks in `.claude/settings.json` that block edits to secrets, generated components and the lockfile and run Prettier and ESLint on every edit. How it is used, and every time the AI got something wrong, is in [docs/ai-workflow.md](docs/ai-workflow.md).

## Roadmap

1. **Organizer controls:** an organizer link to edit the event, change capacity, remove people, close sign-ups.
2. **Resend my link:** email the private link again, with the same answer whether or not the email is registered.
3. **Don't reveal who signed up:** replace "already signed up" with that same neutral answer plus an email.
4. **Accept within a time limit:** a promoted person confirms within, say, 24 hours, or the seat moves on (`confirmed_at` is ready for it).
5. **Reliable email:** an outbox table written in the same transaction, a worker with retries, and email verification before a spot counts.
6. **HTTP 404 for unknown links:** they show "Not found" and are `noindex`, but return 200 because the loading skeleton streams first.
7. **End-to-end tests** with Playwright in both languages; live updates of the waitlist position.

---

## Take-home notes

The brief asked the README to cover these. Part 1 answers are in [PART1_ANSWERS.md](PART1_ANSWERS.md).

### Assumptions

The brief left these open. Each is in [docs/spec.md](docs/spec.md) with its reason; I would confirm them with the client.

1. **No accounts.** Anyone can create an event or sign up.
2. **People cancel with a private link**, shown after sign-up and emailed, so nobody can cancel someone else.
3. **One active sign-up per email per event**, compared trimmed and lowercase. After cancelling you can sign up again, at the back of the line.
4. **First come, first served; promotion is instant**, with no "accept within 24 hours" step.
5. **Names are public, emails never are.**
6. **Leaving the waitlist promotes nobody;** the people behind move up one place.
7. **Sign-up and cancel close when the event starts.**
8. **Times are stored in UTC and shown in one zone** (Asia/Ho_Chi_Minh, configurable).
9. **Capacity 1 to 10,000, fixed after creation.** Shrinking capacity is a policy question (who loses their seat?) to ask, not guess.
10. **English and Vietnamese, same URLs**, so a link shared in a group chat opens in each reader's language.
11. **Rate limits per IP** on sign-up and event creation: a public form with no accounts is an easy spam target.

### Decisions and trade-offs

- **A row lock on the event**, not `SERIALIZABLE` with retries (retry code on every path) or an optimistic counter (the waitlist still needs a lock). The simplest thing that is clearly correct at this scale; it only becomes a bottleneck at thousands of sign-ups per second on one event, which needs a queue anyway.
- **Promotion inside the cancel transaction**, not a background job that can lag or fail.
- **Email after the commit and after the response**: it can never block or undo a sign-up. The cost: a failed email is logged, not retried (roadmap 5).
- **History, not deletes**: a status column and timestamps; positions are computed, so nothing is renumbered.
- **Postgres in tests, not mocks**, because the problem is concurrency.
- **Server Actions, no JSON API**: one codebase and deploy. A mobile app would get route handlers calling the same `seats.ts`.
- **A written design system** ([DESIGN.md](DESIGN.md)) with one memorable element, the seat map, instead of a default theme; built on shadcn/ui.
- **Two languages without locale URLs**: a cookie, then `Accept-Language`. Each registration stores its language so emails reach people in theirs.
- **A single app, not a monorepo**: one deployable and one package. A monorepo would pay off once a second app (for example a React Native client) shares the seat rules or types.

### Extra feature: English and Vietnamese

The brief is in English, but most people signing up for events here read Vietnamese first. So the one extra feature I picked is full support for both languages: a switch in the header (or the browser's language on the first visit), every message and form error in both, dates in the local format, and a test that fails if a translation is missing. You can try it on the [live site](https://seats.tangokit.cloud) with the switch in the header.

Everything else beyond the brief (the design system, the live deploy with CI/CD, the agent harness, emails that work locally in Mailpit) was done on purpose to show how I work on a real product, and is listed under Time spent.

### Time spent

- Core brief (seat rules, tests, pages, Docker, first README): about 1 hour, with Claude Code.
- Then, on purpose, beyond the 3-hour guide: design system and UI, emails, production deploy with CI/CD, the agent harness and the review round: about 4.5 hours.
- Part 1 answers: about 30 minutes for the first draft, and about 1 hour on 21 Dec to make the details more accurate.

Commit times: I committed the work in logical chunks at the end of each sitting, not as I went, so several commits share the same timestamp.

### AI usage notes

I built this with Claude Code inside the harness described in [Contributing and AI agents](#contributing-and-ai-agents). I decided the data model, the locking approach and the product assumptions before generating code, and I read every line that touches seats.

**Moments where I rejected or changed what the AI produced** (full log in [docs/ai-workflow.md](docs/ai-workflow.md#corrections-log)):

1. **Promotion emails in the wrong language.** The AI's next-intl setup always read the visitor's cookie and ignored the locale the mailer passed in, so when Alice cancelled from the Vietnamese interface, Dung, who signed up in English, got a Vietnamese email. Unit tests passed because they checked the stored language, not the email. I caught it by reading the emails in Mailpit during the Docker run, confirmed the override in the next-intl docs, moved the logic into a pure function and added a regression test.
2. **Validating the email before trimming it.** `z.email().trim()` checks the format before removing spaces, so an email pasted with a trailing space (common on phones) was rejected. Changed to trim, then validate, with a test.
3. **A validation error wiped the whole form.** In the browser, one wrong field cleared the name and date too: React 19 resets a form after its action, and the generated forms kept no values. The actions now send back what was typed.
4. **The sign-up form showed again after signing up.** Testing as a user, the event page still offered "Join the waitlist" to someone already on it. The private link is now remembered on the device (httpOnly cookie), and the page shows your place instead.

**What the review agents found.** Before calling it done I ran the four agents in `.claude/agents/` as independent subagents. None found a seat-rule bug, and the concurrency auditor repeated the mutation check. They found real problems that I fixed: email injection through a multi-line name, a rate limit that a forged `X-Forwarded-For` could bypass, the wrong event time for organizers outside GMT+7, two-snapshot reads, pool exhaustion under one busy event, two missing race tests, and accessibility and copy gaps. The full table is in [docs/ai-workflow.md](docs/ai-workflow.md#what-the-review-agents-found-on-the-near-final-code).

**What I did not trust and checked myself:** the locking (mutation check, and the promotion `UPDATE` read line by line); library APIs against current docs (Zod 4 `{ error }`, Next.js 16 async `params` and `after()`, next-intl locale overrides); private-link handling; and the Vietnamese copy, written rather than machine-translated and read at phone width.
