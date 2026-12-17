# Architecture: Seats

> **Goal:** anyone can create an event with N seats and share a link; people sign up with a name and email; once the event is full they join a waitlist and see their place in line; when someone with a seat cancels, the person who has waited longest gets the seat **in the same transaction** and is emailed. No seat is ever given twice, and no seat is left empty after a cancel commits.
>
> **Status:** describes the system as built (v1). Section 15 covers how it is expected to grow.
>
> **Related:** [spec](spec.md) · [deployment](deployment.md) · [ADR 001 lock the event row](decisions/001-lock-the-event-row.md) · [ADR 002 private links](decisions/002-private-links-instead-of-accounts.md) · [ADR 003 email after commit](decisions/003-email-after-commit.md) · [ADR 004 two languages](decisions/004-two-languages-without-locale-urls.md) · [DESIGN.md](../DESIGN.md) · [AI workflow](ai-workflow.md)

## Contents

1. [Scope](#1-scope)
2. [Forces that shape the design](#2-forces-that-shape-the-design)
3. [System context](#3-system-context)
4. [Containers and deployment](#4-containers-and-deployment)
5. [Components inside the app](#5-components-inside-the-app)
6. [Data model](#6-data-model)
7. [Registration lifecycle](#7-registration-lifecycle)
8. [Critical flows](#8-critical-flows)
9. [Concurrency model](#9-concurrency-model)
10. [Domain events and side effects](#10-domain-events-and-side-effects)
11. [Cross-cutting concerns](#11-cross-cutting-concerns)
12. [Trade-offs](#12-trade-offs)
13. [Risk register](#13-risk-register)
14. [Service levels and acceptance criteria](#14-service-levels-and-acceptance-criteria)
15. [Evolution](#15-evolution)

---

## 1. Scope

### 1.1. In scope

| Capability | Where |
| --- | --- |
| Create an event (title, start time, capacity 1–10,000) | `/events/new`, `createEventAction` |
| List upcoming events with availability | `/` |
| Event page: seats, seat map, attendees, numbered waitlist, sign-up | `/events/[id]`, `signUpAction` |
| Private page per attendee (ticket): status, position, cancel, copy link | `/r/[token]`, `cancelAction` |
| Automatic promotion from the waitlist on cancel | `src/lib/seats.ts` `cancel()` |
| Emails: private link after sign-up, "a seat opened up" on promotion | `src/lib/mailer.ts` |
| "Your spot" on the event page for a device that already signed up | `my_spots` cookie, `rememberSpotAction` |
| English and Vietnamese UI and emails | next-intl, `messages/*.json` |
| Abuse limits, security headers, health check | `rate-limit.ts`, `next.config.ts`, `/api/health` |

### 1.2. Out of scope (v1)

Accounts and organizer controls (edit, remove people, change capacity), payments, time-limited acceptance of a promoted seat, live updates over WebSockets, guaranteed email delivery. Each is either a product decision to confirm with the client or listed in [section 15](#15-evolution).

---

## 2. Forces that shape the design

This is a new system, so instead of "pain points" these are the forces each design decision answers. They are referenced as **F1…F7** throughout.

| # | Force | Why it matters |
| --- | --- | --- |
| **F1** | **Never oversell.** Many people may press "Take a seat" for the last seat in the same second. | Overselling is the one failure users notice and remember. It only shows up under real concurrency. |
| **F2** | **Fair, stable waitlist order.** First come, first served, and the position someone sees must be true. | A waitlist that reorders or skips people is worse than none. |
| **F3** | **Promotion must be immediate and exactly once.** | A seat left empty after a cancel, or given to two people, breaks trust. |
| **F4** | **No accounts**, yet nobody can cancel someone else's spot. | Sign-up must take seconds; a login wall kills a meetup sign-up. |
| **F5** | **Email must never block or undo a seat change.** | SMTP is slow and unreliable; the seat is the product, the email is a notification. |
| **F6** | **A public form with no accounts is an easy spam target.** | Bots can fill an event or flood the database. |
| **F7** | **Two languages, one link.** A link shared in a group chat must open in each reader's language, and emails must use the recipient's language. | The audience is Vietnamese and international. |

Scale assumption: meetup-sized events (tens to a few thousand seats), bursts of at most hundreds of sign-ups per minute on one event. Nothing here needs more than one Postgres primary.

---

## 3. System context

Who uses the system and what it talks to (C4 level 1).

```mermaid
flowchart LR
  organizer(["Organizer<br/>creates an event, shares the link"])
  attendee(["Attendee<br/>signs up, checks place, cancels"])
  seats["<b>Seats</b><br/>Next.js web app + PostgreSQL"]
  smtp["SMTP provider<br/>(Mailpit locally)"]
  inbox(["Attendee's inbox"])

  organizer -->|HTTPS| seats
  attendee -->|HTTPS| seats
  seats -->|"SMTP, after commit"| smtp
  smtp --> inbox
  inbox -.->|"private link /r/token"| attendee

  classDef system fill:#2F54EB,color:#fff,stroke:#2F54EB
  classDef external fill:#F4F6FA,stroke:#5B6780,color:#18233B
  class seats system
  class smtp,inbox external
```

Blue is the system; grey is outside it. There is no identity provider: the private link (F4) is the credential.

---

## 4. Containers and deployment

### 4.1. Containers (C4 level 2)

```mermaid
flowchart TB
  browser["Browser<br/>React 19, server-rendered HTML,<br/>small client islands"]

  subgraph app["Next.js 16 app (Node 24, standalone server)"]
    rsc["Server Components<br/>pages: /, /events/[id], /r/[token]"]
    sa["Server Actions<br/>create, sign up, cancel,<br/>set locale, remember spot"]
    health["Route handler<br/>GET /api/health"]
    lib["Domain + infrastructure modules<br/>src/lib/*"]
    rsc --> lib
    sa --> lib
    health --> lib
  end

  pg[("PostgreSQL 17<br/>events, registrations, rate_limits")]
  smtp["SMTP server"]

  browser -->|"GET pages"| rsc
  browser -->|"POST form actions<br/>(Origin-checked)"| sa
  lib -->|"pg pool, max 10"| pg
  lib -.->|"after() the response"| smtp

  classDef ext fill:#F4F6FA,stroke:#5B6780,color:#18233B
  class pg,smtp ext
```

| Container | Technology | Responsibility | State |
| --- | --- | --- | --- |
| Web app | Next.js 16 App Router, React 19, TypeScript | Render pages, run Server Actions, validate input, enforce seat rules, send mail | None (stateless; any instance can serve any request) |
| Database | PostgreSQL 17 (13+ works) | Source of truth; serializes seat changes per event; stores rate-limit counters | All of it |
| SMTP | Any provider; Mailpit in development | Deliver notifications | None we depend on |

### 4.2. Deployment topology

```mermaid
flowchart LR
  user(["Users"]) -->|HTTPS| proxy["Reverse proxy / load balancer<br/>terminates TLS, appends X-Forwarded-For"]
  proxy --> a1["app instance 1"]
  proxy --> a2["app instance N"]
  a1 --> db[("PostgreSQL primary")]
  a2 --> db
  a1 -.-> smtp["SMTP"]
  a2 -.-> smtp
```

- **Production:** https://seats.tangokit.cloud. One VPS shared with other apps; its Traefik terminates TLS and routes by host name to `seats-app` on the `edge` network; Postgres sits on the stack's private network. GitHub Actions builds the image, pushes it to GHCR and deploys over a forced-command SSH key with healthcheck-based rollback ([deployment](deployment.md), [ADR 005](decisions/005-deploy-to-a-vps-with-github-actions.md)).
- **Local / review:** `docker compose up --build` runs `app`, `db` (Postgres 17, also creates `seats_test`) and `mail` (Mailpit). All ports bind to `127.0.0.1`.
- **Image:** multi-stage Dockerfile, Next.js standalone output, runs as the non-root `node` user. Startup is `node scripts/migrate.mjs [--seed] && node server.js`: the schema is idempotent, so every start is also a migration.
- **Health:** `GET /api/health` runs `SELECT 1`; 200 or 503. The Compose healthcheck and any uptime monitor use it.
- **Scaling:** add app instances behind the proxy. Rate limits live in Postgres, so they hold across instances. Set `TRUSTED_PROXY_HOPS` to the number of proxies so the client IP is read correctly.

---

## 5. Components inside the app

### 5.1. Module map

```mermaid
flowchart TB
  subgraph ui["UI layer: src/app, src/components"]
    pages["Pages (Server Components)"]
    forms["Client forms<br/>useActionState"]
    comps["SeatMap, DateTile, StatusBadge,<br/>shadcn/ui"]
  end

  subgraph actions["Application layer: src/app/actions.ts"]
    act["validate → rate limit → call domain →<br/>revalidate → redirect<br/>schedule side effects with after()"]
  end

  subgraph domain["Domain: src/lib/seats.ts"]
    seats["signUp, cancel, createEvent,<br/>getEvent, getRegistration, listUpcomingEvents"]
  end

  subgraph infra["Infrastructure: src/lib"]
    db["db.ts<br/>pool, withTransaction"]
    val["validation.ts<br/>Zod schemas"]
    rl["rate-limit.ts"]
    mail["mailer.ts"]
    spots["my-spots.ts"]
    fmt["format.ts"]
    i18n["src/i18n<br/>resolveLocale"]
  end

  pages --> seats
  pages --> spots
  pages --> fmt
  forms --> act
  act --> val
  act --> rl
  act --> seats
  act --> mail
  act --> spots
  seats --> db
  rl --> db
  mail --> seats
  mail --> i18n
```

### 5.2. Rules between layers

| Rule | Reason | Enforced by |
| --- | --- | --- |
| Only `seats.ts` writes to `registrations`. Pages and actions never contain registration SQL. | One place to reason about F1–F3 | `CLAUDE.md` rule 1, reviewer agent, code review |
| Every seat-changing transaction starts with `SELECT … FROM events WHERE id = $1 FOR UPDATE`. | Serializes all changes to one event (section 9) | `CLAUDE.md` rule 1, hook reminder on edits to `seats.ts`, concurrency tests |
| No network calls inside a transaction. | A slow SMTP server must not hold a row lock (F5) | `CLAUDE.md` rule 2, ADR 003 |
| Actions validate with Zod before touching the domain. | The client is untrusted | `CLAUDE.md` rule 5 |
| Domain functions take `now` as a parameter. | "Has the event started?" is testable without fake timers | Code review; tests pass explicit dates |
| No user-visible string outside `messages/*.json`. | F7 | `CLAUDE.md` rule 8, key-parity test |

---

## 6. Data model

### 6.1. Entities

```mermaid
erDiagram
  events ||--o{ registrations : "has"
  events {
    uuid id PK "gen_random_uuid()"
    text title "1-120 chars, one plain line"
    timestamptz starts_at "stored in UTC"
    int capacity "1-10000, fixed after creation"
    timestamptz created_at
  }
  registrations {
    bigserial id PK "also the waitlist order"
    uuid event_id FK "ON DELETE CASCADE"
    text name "1-80 chars, public"
    text email "lowercase, never shown publicly"
    text status "confirmed | waitlisted | cancelled"
    text token_hash UK "SHA-256 of the private-link token"
    text locale "en | vi, language for later emails"
    timestamptz created_at
    timestamptz confirmed_at "set on seat or promotion"
    timestamptz cancelled_at
  }
  rate_limits {
    text key PK "rule:ip"
    timestamptz window_start PK
    int hits
  }
```

`rate_limits` is not related to the other tables; it is an operational counter kept in Postgres so the limit holds across instances without Redis.

### 6.2. Schema (abridged from [db/schema.sql](../db/schema.sql))

```sql
-- One row per sign-up. Cancelled rows are kept (history), never deleted.
-- id order = the order sign-ups were accepted for an event, because sign-ups for one
-- event are serialized by the event row lock. The waitlist is
--   status = 'waitlisted' ORDER BY id
CREATE TABLE IF NOT EXISTS registrations (
  id            bigserial   PRIMARY KEY,
  event_id      uuid        NOT NULL REFERENCES events (id) ON DELETE CASCADE,
  name          text        NOT NULL CHECK (char_length(name) BETWEEN 1 AND 80),
  email         text        NOT NULL CHECK (email = lower(email)),
  status        text        NOT NULL CHECK (status IN ('confirmed', 'waitlisted', 'cancelled')),
  token_hash    text        NOT NULL UNIQUE,     -- the token itself is never stored
  created_at    timestamptz NOT NULL DEFAULT now(),
  confirmed_at  timestamptz,
  cancelled_at  timestamptz
);

-- One active sign-up per email per event. The app checks first for a friendly
-- message; this index is the backstop if two requests race.
CREATE UNIQUE INDEX IF NOT EXISTS registrations_one_active_per_email
  ON registrations (event_id, email) WHERE status <> 'cancelled';

-- Serves "count confirmed", "list the waitlist in order" and promotion.
CREATE INDEX IF NOT EXISTS registrations_by_event_status
  ON registrations (event_id, status, id);

ALTER TABLE registrations
  ADD COLUMN IF NOT EXISTS locale text NOT NULL DEFAULT 'en' CHECK (locale IN ('en', 'vi'));
```

### 6.3. Invariants

These must hold after every committed transaction. The tests in `tests/seats.test.ts` check them, several under parallel load.

| # | Invariant | Held by |
| --- | --- | --- |
| I1 | `count(confirmed) ≤ capacity` for every event | Event row lock + count before insert (F1) |
| I2 | If someone is waitlisted, `count(confirmed) = capacity` (no empty seat while people wait) | Promotion inside the cancel transaction (F3) |
| I3 | Waitlist positions are exactly 1…k with no gaps or duplicates | Positions are computed from `id` order, never stored (F2) |
| I4 | At most one active registration per (event, email) | App check under the lock + partial unique index |
| I5 | A private-link token cannot be recovered from the database | Only `token_hash` is stored (F4) |

**Why positions are computed, not stored:** a stored `position` column would have to be renumbered for everyone behind a person who leaves, which is more writes, more lock time and more ways to be wrong. `count(*) WHERE status='waitlisted' AND id <= mine` on the `(event_id, status, id)` index is cheap at this scale.

---

## 7. Registration lifecycle

```mermaid
stateDiagram-v2
  [*] --> confirmed: sign up, seat free
  [*] --> waitlisted: sign up, event full
  waitlisted --> confirmed: someone with a seat cancels and this is the oldest waitlisted row
  confirmed --> cancelled: cancel via private link (frees a seat → promotion)
  waitlisted --> cancelled: leave the waitlist (nobody is promoted, people behind move up)
  cancelled --> [*]

  note right of cancelled
    Terminal. Signing up again creates a new row
    at the back of the line.
  end note
```

All transitions are refused once `starts_at` has passed ("closed"). There is no transition back from `cancelled`, which keeps the history honest and the queue order simple.

---

## 8. Critical flows

### 8.1. Sign up

```mermaid
sequenceDiagram
  autonumber
  actor U as Attendee
  participant F as SignUpForm (client)
  participant A as signUpAction
  participant R as rate-limit.ts
  participant S as seats.signUp
  participant DB as PostgreSQL
  participant M as mailer (after response)

  U->>F: name, email → "Take a seat"
  F->>A: Server Action POST (Origin checked by Next.js)
  A->>A: Zod validate (one plain line, email trimmed then checked)
  alt invalid
    A-->>F: field errors + typed values
  end
  A->>R: hit("sign-up", client IP)
  R->>DB: upsert counter for the 10-minute window
  alt over 10 per window
    A-->>F: "Too many sign-ups" message
  end
  A->>S: signUp(eventId, name, email, locale)
  S->>DB: BEGIN, SET LOCAL lock_timeout = '5s'
  S->>DB: SELECT capacity, starts_at FROM events WHERE id=$1 FOR UPDATE
  Note over S,DB: Other sign-ups/cancels for this event wait here
  S->>DB: active row for this email? → "already registered"
  S->>DB: count confirmed
  S->>DB: INSERT registration (confirmed or waitlisted, token_hash, locale)
  opt waitlisted
    S->>DB: count waitlisted with id ≤ mine → position
  end
  S->>DB: COMMIT
  S-->>A: { status, position, token }
  A->>A: set my_spots cookie (httpOnly)
  A->>A: revalidatePath(event, home)
  A-->>U: redirect /r/{token}?new=1
  A--)M: after(): sendSignUpEmail (recipient's locale)
```

### 8.2. Cancel and promotion

```mermaid
sequenceDiagram
  autonumber
  actor U as Alice (has a seat)
  participant P as /r/[token] page
  participant A as cancelAction
  participant S as seats.cancel
  participant DB as PostgreSQL
  participant M as mailer (after response)
  actor D as Dung, first in line

  U->>P: "Cancel my seat" → confirm dialog
  P->>A: cancelAction(token)
  A->>A: tokenSchema.safeParse(token)
  A->>S: cancel(token)
  S->>DB: SELECT event_id WHERE token_hash = sha256(token)
  S->>DB: BEGIN, lock event row FOR UPDATE
  S->>DB: re-read registration FOR UPDATE (lock order: event, then registration)
  alt already cancelled (double click, second tab)
    S-->>A: already_cancelled (no seat freed twice)
  end
  S->>DB: UPDATE status = 'cancelled'
  S->>DB: UPDATE … SET status='confirmed' WHERE id IN (oldest waitlisted LIMIT free seats) RETURNING
  S->>DB: COMMIT
  S-->>A: { promoted: [Dung] }
  A->>A: revalidatePath(event, home, private page)
  A-->>U: page shows "cancelled" + toast
  A--)M: after(): notifyPromoted(event, [Dung])
  M--)D: "A seat opened up" in Dung's stored language
```

Promotion fills *all* free seats (`LIMIT capacity − confirmed`), not just one, so the system heals itself if seats were ever freed without a promotion.

### 8.3. Last-seat race

Two people press "Take a seat" for the last seat at the same moment.

```mermaid
sequenceDiagram
  participant A as Request A
  participant B as Request B
  participant DB as PostgreSQL

  par
    A->>DB: BEGIN, SELECT … FROM events WHERE id=E FOR UPDATE
    DB-->>A: lock granted
  and
    B->>DB: BEGIN, SELECT … FROM events WHERE id=E FOR UPDATE
    Note over B,DB: blocked, waiting for A's lock (max 5 s)
  end
  A->>DB: count confirmed = 4 of 5 → INSERT confirmed
  A->>DB: COMMIT (releases lock)
  DB-->>B: lock granted
  B->>DB: count confirmed = 5 of 5 → INSERT waitlisted, position 1
  B->>DB: COMMIT
```

Without `FOR UPDATE`, both would read "4 of 5" and both would be confirmed. That exact mutation is how the concurrency tests were shown to work: removing the lock makes them fail on every run.

### 8.4. Coming back to an event ("your spot")

```mermaid
sequenceDiagram
  actor U as Attendee
  participant E as /events/[id] page
  participant T as /r/[token] page
  participant C as my_spots cookie
  participant S as seats.getRegistration

  Note over U,C: Cookie written by signUpAction, or by RememberSpot when a private page is opened (e.g. from the email on another device)
  U->>T: open private link
  T->>C: rememberSpotAction(token): validate, check active, add eventId.token
  U->>E: open the event page later
  E->>C: read token for this event
  E->>S: getRegistration(token)
  alt active registration
    E-->>U: "You are number 2 on the waitlist" card + link to private page
  else none / cancelled / cookie cleared
    E-->>U: sign-up form
  end
```

---

## 9. Concurrency model

| Aspect | Choice | Detail |
| --- | --- | --- |
| Unit of serialization | One event | `SELECT … FROM events WHERE id = $1 FOR UPDATE` at the start of `signUp` and `cancel`. Different events never wait on each other. |
| Isolation level | READ COMMITTED (Postgres default) | Safe because every read that decides a seat happens after taking the lock. |
| Lock order | Event row, then registration row | One global order, so two transactions can never deadlock on these rows. |
| Lock wait cap | `SET LOCAL lock_timeout = '5s'` | A very busy event fails fast with an error instead of piling up waiting requests. |
| Pool | `max: 10`, `connectionTimeoutMillis: 5000` per instance | If every connection is busy, a request fails after 5 s instead of queueing forever. A connection whose rollback failed is destroyed, not returned to the pool. |
| Duplicate email race | App check under the lock + partial unique index | Five parallel sign-ups with one email → one spot, four "already signed up", no database error surfaced. |
| Reads | One snapshot per fact | `getEvent` derives the counts from the same query that returns the attendee and waitlist lists, and `getRegistration` computes status and position in one statement, so a page never shows "5 going" next to four names. |

**Capacity of this design:** each sign-up holds the event lock for a few short indexed statements (single-digit milliseconds on a warm database), which gives on the order of hundreds of sign-ups per second *per event*. Different events run in parallel. Beyond that, the right move is a queue in front of the hot event (section 15), not a different lock.

**Proof, not assertion** (`tests/seats.test.ts`, real Postgres, real parallel transactions):

- 30 simultaneous sign-ups for 5 seats → exactly 5 confirmed, waitlist positions exactly 1–25.
- 3 simultaneous cancels → exactly the first three waiting are promoted, once each.
- Cancels and new sign-ups at the same moment → freed seats go to people already waiting, never to a newcomer.
- A double-clicked cancel frees one seat, not two.
- Mutation check: with `FOR UPDATE` removed, the four concurrency tests fail on every run.

---

## 10. Domain events and side effects

There is no message broker. Domain events are the *results* returned by `seats.ts` after commit; the action turns them into side effects with Next.js `after()`, which runs once the response has been sent.

### 10.1. Event catalog

| Event | Produced by (after commit) | Consumers | Purpose |
| --- | --- | --- | --- |
| `EventCreated` | `createEvent` | `revalidatePath("/")` | New event appears on the home page |
| `SignedUp { status: confirmed \| waitlisted, position, token }` | `signUp` | `sendSignUpEmail`, `my_spots` cookie, revalidate event + home | Attendee gets the private link; page and counts update |
| `Cancelled { previousStatus }` | `cancel` | revalidate event, home, private page | Lists and counts update |
| `Promoted { people[] }` | `cancel` (same transaction as `Cancelled`) | `notifyPromoted` | "A seat opened up" email in each person's stored language |
| `LeftWaitlist` | `cancel` with `previousStatus = waitlisted` | revalidate | People behind move up (positions are computed, so nothing to write) |

### 10.2. Side-effect pipeline

```mermaid
flowchart LR
  tx["seats.ts transaction<br/>COMMIT"] --> res["result object<br/>(the domain event)"]
  res --> rv["revalidatePath<br/>(cache)"]
  res --> redirect["redirect / response<br/>sent to the browser"]
  redirect --> after["after()"]
  after --> mail["mailer.ts<br/>timeouts 5 s connect / 5 s greeting / 10 s socket"]
  mail -->|ok| smtp["SMTP"]
  mail -->|error| log["log code only<br/>(no address, no token)"]
```

Delivery is **at most once, best effort** (ADR 003). A failed email is logged and not retried; the attendee still has the private link on screen. The upgrade path to at-least-once is an outbox table written in the same transaction (section 15, phase 2).

**Why no queue in v1:** a broker adds a container, a worker, retries and idempotency handling to deliver two kinds of email. The seat change, the part that must be correct, is already atomic in Postgres. A queue becomes worth it when delivery must be guaranteed or when there are more consumers than email.

---

## 11. Cross-cutting concerns

### 11.1. Security

| Threat | Control |
| --- | --- |
| Cancelling someone else's spot | Private link with 256 random bits (`randomBytes(32)`); only SHA-256 stored; validated by `tokenSchema` before any query |
| Link leaking from the private page | `/r/*` sends `Referrer-Policy: no-referrer`, `X-Robots-Tag: noindex, nofollow`, `Cache-Control: private, no-store` |
| Device cookie theft by scripts | `my_spots` is httpOnly, SameSite=Lax, Secure over HTTPS, at most 20 entries, 180 days |
| CSRF on actions | Next.js Server Actions compare `Origin` with the host |
| Spam / filling events | Postgres-backed fixed-window limits: sign-up 10 per 10 min per IP, create event 10 per hour per IP; client IP read `TRUSTED_PROXY_HOPS` from the right of `X-Forwarded-For` so a forged header does not help |
| Email header / content injection through names | Names and titles must be one plain line: control and bidi-override characters rejected (`UNSAFE_TEXT`) |
| SQL injection | Every query parameterized |
| Clickjacking, sniffing | `frame-ancestors 'none'`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Permissions-Policy` |
| Personal data exposure | Emails never rendered on public pages; logs carry no addresses or tokens |

Known gaps (accepted for v1, see section 13): "already signed up" reveals that an email is registered for an event; no link-resend flow.

### 11.2. Languages (F7)

`resolveLocale(explicit, cookie, Accept-Language)` in `src/i18n/config.ts`: an explicit locale wins (emails pass the recipient's), then the `locale` cookie set by the switcher, then the browser's `Accept-Language`, then English. URLs are the same in both languages (ADR 004). Each registration stores its `locale`, so a promotion email triggered by someone browsing in Vietnamese still reaches an English-speaking attendee in English. A test checks that both message files have the same keys.

### 11.3. Rendering and caching

Pages are dynamic Server Components reading Postgres per request (`connection()`); there is no data cache to go stale. After a write, actions call `revalidatePath` for every page whose output changed (event, home, private page). Loading skeletons (`loading.tsx`) stream first, so pages render without blocking on the database.

### 11.4. Errors and observability

- Expected outcomes (full, closed, already registered, not found) are return values, not exceptions, and map to translated messages.
- Unexpected errors reach `error.tsx` with a retry button; the server logs them.
- Logs go to stdout. Mail failures log only the SMTP code. Tokens, email bodies and addresses are never logged.
- `GET /api/health` gives liveness plus database reachability.

---

## 12. Trade-offs

| Decision | Pros | Cons | Mitigation |
| --- | --- | --- | --- |
| Row lock on the event (`FOR UPDATE`) instead of SERIALIZABLE + retry or an optimistic counter | Simple, obviously correct, no retry loops on every path; different events run in parallel | One hot event is serialized | `lock_timeout` 5 s; queue in front of hot events if ever needed (phase 4) |
| Promotion inside the cancel transaction | No moment where a seat is free while someone waits (I2); exactly once | Cancel transaction does slightly more work | It is one indexed `UPDATE … LIMIT` |
| Email after commit, best effort | Can never block or undo a seat change (F5) | A failed email is lost | Link shown on screen; outbox in phase 2 |
| Private links instead of accounts | Sign-up in seconds (F4) | Lose the link, lose easy access; email reuse possible | Link emailed; device cookie; resend flow in phase 1 |
| Positions computed, not stored | No renumbering, no drift (I3) | A count per read | Covered by the `(event_id, status, id)` index |
| Server Actions, no public JSON API | One codebase, built-in Origin check, typed end to end | No API for a mobile app yet | Route handlers calling the same `seats.ts` when needed |
| Rate limits in Postgres, not Redis | No extra service; works across instances | One write per limited request | Tiny table; old windows can be pruned |
| Schema applied on every start (idempotent SQL), no migration tool | Zero setup; the container is self-contained | Not suited to destructive or data migrations | Adopt a versioned migration tool before the first non-additive change; hook blocks destructive SQL in the schema |
| Single Next.js app, not a monorepo | One package, one deploy, nothing to wire | Sharing code with a future mobile app needs a split | Split into `apps/web`, `apps/mobile`, `packages/core` when a second app exists |

---

## 13. Risk register

P = probability, I = impact (L / M / H).

| # | Risk | P | I | Mitigation |
| --- | --- | --- | --- | --- |
| R1 | A future change writes to `registrations` without the event lock and oversells | M | H | `CLAUDE.md` rule 1; hook reminder on `seats.ts`; concurrency tests fail without the lock; `concurrency-auditor` agent |
| R2 | Emails fail silently (SMTP misconfigured) | M | M | Failures logged with SMTP code; Mailpit check in review; outbox + alerting in phase 2 |
| R3 | One very popular event exhausts the connection pool | L | M | `lock_timeout` 5 s, pool timeout 5 s, broken connections destroyed; queue in phase 4 |
| R4 | Rate limit bypassed when deployed without a proxy or with the wrong hop count | M | M | `TRUSTED_PROXY_HOPS` documented; forged-header test |
| R5 | Bots sign up with throwaway emails and hold seats | M | M | Rate limit now; email verification before a spot counts in phase 2 |
| R6 | Shared computer: next person opens the private page from the event page | L | L | httpOnly cookie, same exposure as browser history; documented in ADR 002 |
| R7 | "Already signed up" lets someone test whether an email is registered | M | L | Neutral answer + email in phase 1 |
| R8 | Unknown private links return HTTP 200 (loading skeleton streams first) | H | L | Page shows "Not found" and is `noindex`; fix in phase 1 |

---

## 14. Service levels and acceptance criteria

### 14.1. Targets

These are design targets for a single small instance and one Postgres, not measured production numbers.

| Metric | Target |
| --- | --- |
| Sign-up / cancel action, server time | P95 < 300 ms at normal load |
| Lock wait on one event | hard cap 5 s (`lock_timeout`), then a clear error |
| Promotion lag after a cancel commits | 0 (same transaction) |
| Promotion email dispatch | attempted right after the response; gives up after at most 20 s of SMTP timeouts |
| Oversold seats | 0, always |
| Availability (`/api/health` 200) | 99.5 % monthly |

### 14.2. Acceptance criteria (automated unless noted)

| # | Scenario | Expected |
| --- | --- | --- |
| A1 | 30 parallel sign-ups, 5 seats | 5 confirmed, waitlist positions 1–25 |
| A2 | 3 parallel cancels of confirmed spots, 3+ waiting | First three waiting promoted, once each |
| A3 | Cancels and new sign-ups at the same moment | Freed seats go to people already waiting |
| A4 | 5 parallel sign-ups with one email | One spot, four "already signed up", no 500 |
| A5 | Double-clicked cancel | One seat freed |
| A6 | Waitlisted person leaves | Nobody promoted; people behind move up one |
| A7 | Sign-up or cancel after the start time | Refused as "closed" |
| A8 | Promotion triggered from the Vietnamese UI for an English sign-up | Email in English (manual check in Mailpit + `resolveLocale` test) |
| A9 | Device that signed up opens the event page | "Your spot" card instead of the form (manual + cookie tests) |
| A10 | Forged `X-Forwarded-For` | Rate limit still applies to the real client |

---

## 15. Evolution

Each phase is additive and can ship on its own. None changes the locking model. Every phase includes a way to back out.

| Phase | Name | Output | Risk | Rollback |
| --- | --- | --- | --- | --- |
| 1 | Trust and polish | Resend-my-link flow with a neutral answer (closes R7); HTTP 404 for unknown links (R8); Playwright end-to-end tests in both languages | L | Feature flag on the resend form; the 404 change is a route-level revert |
| 2 | Reliable notifications | `outbox` table written in the same transaction as the seat change; a worker sends with retries and backoff; email verification before a spot counts (R2, R5) | M | Flag switches the action back to `after()` sending; the outbox table is additive |
| 3 | Organizer controls | Organizer link (hashed token, like attendee links) to edit, close sign-ups, remove people, change capacity; capacity changes run under the same event lock and reuse `fillFreeSeats` | M | Organizer pages behind a flag; no change to attendee flows |
| 4 | Scale and real time | Time-limited acceptance of promoted seats (`confirmed_at` already exists); live position updates (SSE); a per-event queue in front of very hot events; read replica for public pages | H | Each piece behind its own flag; the lock-based path stays as the fallback |

```sql
-- Phase 2 sketch: transactional outbox, written in the same transaction as the seat change.
CREATE TABLE IF NOT EXISTS outbox (
  id            bigserial   PRIMARY KEY,
  kind          text        NOT NULL,            -- 'sign_up_email' | 'promoted_email'
  payload       jsonb       NOT NULL,            -- registration id, locale; never the raw token
  created_at    timestamptz NOT NULL DEFAULT now(),
  attempts      int         NOT NULL DEFAULT 0,
  next_try_at   timestamptz NOT NULL DEFAULT now(),
  sent_at       timestamptz
);
CREATE INDEX IF NOT EXISTS outbox_pending ON outbox (next_try_at) WHERE sent_at IS NULL;
-- Worker: SELECT … WHERE sent_at IS NULL AND next_try_at <= now()
--         ORDER BY id LIMIT 20 FOR UPDATE SKIP LOCKED
```

The sign-up email carries the private link, which the outbox must not store in plain text. Phase 2 therefore either sends that email inline after commit as today (it is shown on screen anyway) or stores the token encrypted with a key outside the database. That choice gets its own ADR when phase 2 starts.
