@AGENTS.md

# Seats: rules for AI coding agents

Read this file first. It says where things are, which rules are not negotiable, and how to check your work. When something is unclear, ask; do not guess requirements and do not invent APIs.

## Read before you change anything

| If you are working on | Read first |
| --- | --- |
| Anything | `docs/spec.md` (requirements, assumptions, acceptance criteria) |
| How the pieces fit, invariants, flows | `docs/architecture.md` |
| Docker, CI/CD, the production server | `docs/deployment.md`, `docs/decisions/005-deploy-to-a-vps-with-github-actions.md` |
| Seats, sign-up, cancel, waitlist | `docs/decisions/001-lock-the-event-row.md`, then `src/lib/seats.ts` |
| Private links, anything with a token | `docs/decisions/002-private-links-instead-of-accounts.md` |
| Email | `docs/decisions/003-email-after-commit.md` |
| Any screen or component | `DESIGN.md`, then the `new-screen` skill |
| Any user-visible text, error or email | `DESIGN.md` "Languages" and "Writing", then the `add-copy` skill |
| Language handling | `docs/decisions/004-two-languages-without-locale-urls.md` |
| Next.js APIs | `node_modules/next/dist/docs/` (this is Next.js 16; your memory of older versions is wrong in places) |

## Where things are

- `src/lib/seats.ts`: **all** seat rules. Pages and actions never write SQL for registrations.
- `src/lib/validation.ts`: Zod schemas for every form. Validate in the Server Action, never trust the client.
- `src/app/actions.ts`: Server Actions. Thin: validate, call `seats.ts`, revalidate, redirect.
- `src/components/ui`: shadcn components (generated; change only through the shadcn CLI or for a token).
- `src/components`: app components (`SeatMap`, `StatusBadge`, …).
- `messages/en.json`, `messages/vi.json`: every user-visible string (next-intl). `src/i18n/`: how the language is chosen.
- `db/schema.sql`: the schema, idempotent, applied on every start by `scripts/migrate.mjs`.
- `tests/`: Vitest against a real Postgres (`seats_test` database).

## Rules that are not negotiable

1. **Every change to who holds a seat starts with `SELECT … FROM events WHERE id = $1 FOR UPDATE`** in the same transaction. Lock order is always event row, then registration row. No exceptions, no "it's only a read".
2. **Never send email, or call anything outside the database, inside a transaction.** Do it after the commit, and make failures non-fatal.
3. **Never store or log a private-link token.** Store `hashToken(token)` only. Never put an email address on a public page.
4. **All SQL is parameterized.** No string building with user input, ever.
5. **Validate every form input with Zod in `validation.ts`.** Field errors go back to the form with the typed values (`FormState.values`).
6. **UI follows `DESIGN.md`.** Use tokens, not hex values. Use shadcn components before custom ones. Every screen handles the states listed in `DESIGN.md`.
7. **Do not add dependencies** without saying why in the pull request and in `CHANGELOG.md`.
8. **No hard-coded user-visible text.** Every string, validation message and email is in both `messages/en.json` and `messages/vi.json`. Emails use the recipient's stored language, never the current visitor's.

## Definition of done

A change is done when all of these pass locally and in CI:

```bash
npm run check   # lint, typecheck, tests (needs the db container), build
```

And:
- New seat logic has a test in `tests/seats.test.ts`. Concurrency-sensitive logic has a test that runs requests in parallel.
- `CHANGELOG.md` has an entry under "Unreleased" that says what changed for users and why.
- If you made a decision someone could reasonably question, add or update an ADR in `docs/decisions/`.
- Run the `reviewer` agent (`.claude/agents/reviewer.md`) on the diff and fix what it finds, or write down why not.

## Skills and agents

| When | Use |
| --- | --- |
| Changing seat, waitlist or cancel behaviour | skill `seat-rule-change` (test first, mutation check), agent `concurrency-auditor` |
| Building or changing a screen | skill `new-screen`, agent `ui-reviewer` |
| Adding or changing text | skill `add-copy` |
| Before saying "done" | skill `verify` (runs `npm run check` and the matching agents), skill `changelog` |
| Tokens, headers, input handling | agent `security-auditor` |

Hooks in `.claude/settings.json` run on every edit: `guard-files.sh` blocks edits to `.env*`, generated shadcn files, the lockfile and destructive SQL in the schema; `check-edited-file.sh` runs Prettier and ESLint on the edited file and reminds you of the rules for `seats.ts` and `schema.sql`.

## Local setup

```bash
docker compose up -d db mail   # Postgres on 127.0.0.1:55432, Mailpit on :8025
cp .env.example .env.local
npm run db:migrate -- --seed
npm run dev   # http://localhost:3000; demo private links /r/demo-alice, /r/demo-dung
```
