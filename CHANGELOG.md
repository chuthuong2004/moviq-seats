# Changelog

What changed for people using or running Seats, and why. Newest first. Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## Unreleased

### Added
- **Date picker on "Create event"**: a calendar (past days disabled) and a time list in 15-minute steps, both in the event's time zone, replace the browser's date-time box. Organizers outside GMT+7 now type the time attendees will see.
- **Production at https://seats.tangokit.cloud with CI/CD.** Every push to `main` runs the checks, builds the image into GHCR and deploys it to the VPS over an SSH key restricted to one deploy script, with healthcheck-based rollback and a smoke test (ADR 005, `docs/deployment.md`).
- **Architecture document** (`docs/architecture.md`): context and container diagrams, data model and invariants, registration state machine, sequence diagrams for the critical flows, concurrency model, trade-offs, risk register, service-level targets and an evolution plan.
- **"Your spot" on the event page.** After signing up, or opening your private link, on a device, the event page shows "You have a seat" or "You are #2 on the waitlist" with a link to your private page, instead of offering the form again. Uses an httpOnly cookie (ADR 002 update, AC15).
- **New event visuals:** a calendar tile for every event, a seat map drawn as seats with a legend and a numbered waiting line, attendee avatars, and the private page as a ticket. On phones the sign-up card comes right after the seat map.
- **Vietnamese and English.** Every screen, validation message and email is in both languages, with an EN / VI switch in the header. The first visit follows the browser's language. URLs are the same in both languages so a shared link works for everyone. (ADR 004, spec A11, AC13)
- **Emails in the recipient's language.** The language someone signs up in is stored on their registration, so the "a seat opened up" email reaches them in their language even when someone using the other language cancelled. (AC14)
- **Rate limits** on sign-up (10 per 10 minutes per IP) and event creation (10 per hour per IP), stored in Postgres so they hold across app instances. (spec A12)
- **Health check** at `/api/health` (checks the database) for Docker and load balancers.
- **Security headers** on every response (nosniff, frame-ancestors none, Referrer-Policy, Permissions-Policy), plus `no-referrer`, `noindex` and `no-store` on private links.
- Error page and a loading skeleton for every route, including the private page.
- Docker healthcheck for the app container (calls `/api/health`).
- Tests for races between cancels and new sign-ups, and for parallel sign-ups with the same email (both fail without the event lock).
- Agent harness for AI-assisted work: `CLAUDE.md` rules, skills (`seat-rule-change`, `new-screen`, `add-copy`, `verify`, `changelog`), review agents (reviewer, concurrency, security, UI), and edit hooks that block risky files and run Prettier and ESLint. See `docs/ai-workflow.md`.
- CI on GitHub Actions: lint, typecheck, tests against Postgres, build, and Docker image build.

### Changed
- **New interface** built on shadcn/ui and a written design system (`DESIGN.md`): a seat map that shows taken seats, free seats and the waiting line at a glance, a sticky sign-up card, status badges with icon and words, toasts that repeat the button's verb, and a confirm dialog before cancelling.
- **Font: Be Vietnam Pro** (self-hosted, 400–700), one family for the whole app. It is drawn for Vietnamese, so stacked diacritics do not collide, and it reads well in English.
- Emails are sent after the response with Next.js `after()`, with 5–10 second SMTP timeouts, so a slow mail server never delays the redirect to the private link. (ADR 003)

### Security
- Names and event titles must be one plain line: line breaks, control characters and bidirectional overrides are rejected. Before, someone could sign up any email address with a "name" that wrote its own paragraphs (with a fake link) into the email Seats sends. Found by the security review agent.
- The rate limit takes the client address from the right of `X-Forwarded-For` (`TRUSTED_PROXY_HOPS`, default 1), so a client cannot dodge it by sending a forged header. Found by the review agent.
- The cancel Server Action validates its token argument instead of passing anything the client sends to the database.
- Mail errors are logged as codes only: nodemailer messages can contain the recipient's address.
- The app port is published on 127.0.0.1 only, like Postgres and Mailpit, so the demo private links cannot be used from the local network.

### Fixed
- Buttons, the language switch and other clickable controls show a pointer cursor.
- The seats field accepts digits only: letters, signs and decimals can no longer be typed or pasted.
- Vietnamese weekdays read "T5" everywhere; server and browser no longer disagree ("Th 5" / "Thứ 5").
- Inputs no longer show an outline or ring on focus; the border turning seat blue is the indicator.
- A full event's bar on the home page is amber, not a "complete" blue bar.
- An organizer outside GMT+7 could store the wrong time without noticing: the date field now shows a live preview of what attendees will see ("Attendees will see: Mon 28 Dec 2026, 19:00 (GMT+7)").
- The event page and the private page each read in one database snapshot, so a promotion committing mid-request can no longer show "5 going" next to four names or "waitlisted, #0".
- A very busy event can no longer use up the database pool: lock waits time out after 5 s and pool checkout after 5 s, and a connection whose rollback failed is discarded instead of reused.
- Accessibility: hints and errors are linked to their inputs (`aria-describedby`), a clear 2px focus ring on buttons, inputs and links, 44px touch targets for the language switch and back links, display text never below 1.15 line height (Vietnamese marks), toast region labelled in the current language.
- Copy: the button and its toast share a verb in English; Vietnamese uses "hàng chờ" and "link" consistently, and the cancel dialog's "keep" button no longer reuses the "take a seat" verb.
- Creating an event now confirms with a toast, like every other action.
- The promotion email was sent in the language of the person who cancelled, not the person promoted: the request config ignored the explicit locale passed by the mailer. Found by checking Mailpit by hand during the Docker run; covered by `tests/i18n.test.ts`.
- `SMTP_URL` in `.env.example` uses `127.0.0.1`: with `localhost`, Node can resolve to `::1` while Mailpit listens on IPv4 only, and every email silently failed (logged, sign-up unaffected).
- A NUL character in a name or title caused a 500 from Postgres; it is now a field error.
- Migration retries create a fresh database client for each attempt (a pg client that failed to connect cannot be reused).
- Postgres health check uses TCP, so it does not report "ready" during the init-script restart.
- An idle database client error no longer crashes the process.

### Dependencies
- `react-day-picker` and `date-fns`, through shadcn's `Calendar`: an accessible, keyboard-navigable calendar with Vietnamese and English locales. Writing one by hand would be more code to get keyboard and screen-reader support right.
- `next-intl`: translations for Server Components, Client Components, Server Actions and emails, with ICU plurals. The smallest option that covers server-rendered errors and emails.
- `@fontsource/be-vietnam-pro`: self-hosted font, no request to Google Fonts at runtime or build time.
- The shadcn/ui stack, as installed by the shadcn CLI: components copied into `src/components/ui`, `radix-ui`, `lucide-react`, `sonner` (toasts), `class-variance-authority`, `cn` (shadcn's class merger, replaces clsx + tailwind-merge), `tw-animate-css`, and `shadcn` itself for its Tailwind base styles. `next-themes` comes with the sonner component; the app is light-only.
- `prettier` (dev): one format, applied by the edit hook.

## 0.1.0

First working version for the take-home brief: create an event, sign up, waitlist with positions, cancel with automatic promotion, private links instead of accounts, email with the private link, Docker Compose start with demo data, tests against real Postgres.
