# How AI is used on this project

I build with Claude Code. The point of this file is to show the system around it: what the AI reads, what it is not allowed to do, what checks its work, and where a human decides. The goal is that a change made by an AI agent is held to the same bar as one made by a careful engineer, and that the bar is enforced by files in the repo, not by me remembering to ask.

## The loop

```
 spec / ADR  ──►  DESIGN.md  ──►  implement  ──►  hooks on every edit  ──►  check  ──►  review agents  ──►  changelog
 (human decides)  (human decides)  (agent, guided   (block + format + lint)  (tests,     (independent      (what changed
                                    by skills)                                 build)      subagents)        and why)
                                         ▲                                                     │
                                         └──────────────── fix what they find ◄────────────────┘
```

1. **Decide before generating.** Requirements, assumptions and acceptance criteria are in `docs/spec.md`; choices someone could question are ADRs in `docs/decisions/`. I wrote these (with the AI as a sounding board) before asking for code. The AI implements decisions; it does not make policy. `CLAUDE.md` tells it to ask when a rule is unclear.
2. **Design before screens.** `DESIGN.md` fixes tokens, type, layout, components, required states, writing and language rules. Screens are reviewed against it, so "looks fine to me" is not the standard.
3. **Implement with skills.** A skill is a checklist the agent loads for a kind of task (`.claude/skills/`):
   - `seat-rule-change`: spec first, failing concurrency test first, lock rules, **mutation check** (remove the lock, a test must fail).
   - `new-screen`: DESIGN.md, shadcn first, all states, both languages, browser check at 390px and 1280px.
   - `add-copy`: both message files, product voice in English and Vietnamese, ICU plurals.
   - `verify`: the full check plus the matching review agents, and an honest report.
   - `changelog`: what changed for users and why.
4. **Hooks on every edit** (`.claude/settings.json`), enforced by the harness rather than by the model's memory:
   - `guard-files.sh` (before an edit) blocks `.env*` files, generated shadcn components, the lockfile, and `DROP` / `TRUNCATE` in the schema, and tells the agent what to do instead.
   - `check-edited-file.sh` (after an edit) runs Prettier and ESLint on the file and sends errors back to the agent, then reminds it of the rules when it touched `seats.ts` or `schema.sql`.
   - Permissions allow the safe commands (`npm test`, `npm run check`, `git diff`) and deny reading secrets and `docker compose down -v`.
5. **Check.** `npm run check` = lint, typecheck, tests against a real Postgres, production build. CI runs the same plus a Docker build.
6. **Review with independent agents** (`.claude/agents/`). Each runs as a separate subagent that did not write the code and reads it against the repo's own rules:
   - `reviewer`: correctness, transactions, security, tests, UI, languages, docs.
   - `concurrency-auditor`: races and lock order in `seats.ts`, including the mutation check.
   - `security-auditor`: tokens, headers, input, logs, email.
   - `ui-reviewer`: DESIGN.md compliance, states, accessibility, copy in both languages.
7. **Record.** `CHANGELOG.md` for what changed and why; this file's corrections log for what the AI got wrong and how it was caught.

## Where I do not trust the AI

- **Anything that decides who gets a seat.** I chose the locking approach (ADR 001) and read every line of `seats.ts`. Tests have to prove they can fail (mutation check).
- **Library APIs.** Next.js 16, Zod 4 and next-intl 4 all changed recently. The agent is told to read the bundled Next.js docs (`AGENTS.md`) and I check other APIs against current docs, not the model's memory.
- **Anything a test cannot see.** Form behaviour, layout in Vietnamese, the email someone actually receives. I check these in a browser and in Mailpit.
- **Its own summary of its work.** "Done" means the check passed and I saw the result.

## Corrections log

Real moments in this project where AI output was wrong or risky, and what caught it.

| What the AI produced | What was wrong | Caught by | Fix |
| --- | --- | --- | --- |
| `z.email().trim()` for the sign-up email | Validates before trimming, so a pasted email with a trailing space (common on phones) was rejected | Reading the schema; then a test | Trim first, then validate; test added |
| Forms with uncontrolled inputs | React 19 resets a form after its action, so one wrong field wiped everything typed | Clicking through in a browser | Actions echo the typed values back; inputs use them as defaults |
| "Has the event started?" computed in the page with `Date.now()` and again in `seats.ts` | Two copies of one rule that could drift; the page copy was untestable | ESLint purity rule, then reading why | One rule in `seats.ts` with an injectable clock; pages read a flag |
| Zod 3 style `{ message }` options; Next's starter `cacheComponents: true` | Outdated API for Zod 4; a setting that needs Suspense everywhere for no benefit here | Checking current docs | Zod 4 `{ error }`; setting removed |
| Mail sent inline in the action, default nodemailer timeouts | A slow SMTP server could hang the redirect for up to 2 minutes; a mail error could surface as a failed sign-up | The review agent (independent subagent) | `after()`, best-effort wrapper, 5–10 s timeouts (ADR 003) |
| Migration retry loop reusing one `pg.Client` | A client that failed to connect cannot reconnect, so retries could never succeed | The review agent | New client per attempt |
| Request config for next-intl that always read the cookie | Promotion emails went out in the *canceller's* language: the explicit locale from the mailer was ignored. Unit tests passed because they checked the stored language, not the email | Reading the email in Mailpit during the Docker run | Honour the explicit locale; logic moved to a pure `resolveLocale` with tests |
| `SMTP_URL=smtp://localhost:1025` in the example env | Node resolved `localhost` to `::1`; Mailpit listens on IPv4; every email failed (logged, so nothing visible in the UI) | Seeing an empty Mailpit and reading the app log | `127.0.0.1` with a comment |
| An event page that only knew the event, not the visitor | Someone already on the waitlist was offered "Join the waitlist" again, and a second try only produced "already signed up" | Using the app as an attendee | Private links remembered on the device (httpOnly cookie); the page shows "You are #2 on the waitlist" instead (ADR 002 update) |
| Vietnamese weekday from `Intl` with `weekday: "short"` | Node printed "Th 2", Chrome "Thứ 2", so server and browser disagreed and the test passed on one only | Comparing the screenshot with the test | Weekday read in English and mapped to the calendar form (T2…CN); exact-value test |

## What the review agents found on the near-final code

Run as four independent subagents on the whole tree, each with its agent file as instructions. None found a seat-rule bug; the concurrency auditor repeated the mutation check (2 of 2 concurrency tests failed without the lock). Everything below was fixed unless marked.

| Agent | Finding | What I did |
| --- | --- | --- |
| security | A name with line breaks wrote its own paragraphs (with a fake link) into the email sent to any address | Names and titles must be one plain line; regression test |
| reviewer | Rate limit keyed on the first `X-Forwarded-For` entry, which the client controls | Take the entry N from the right (`TRUSTED_PROXY_HOPS`); test with a forged header |
| reviewer | An organizer outside GMT+7 could store the wrong time | Live preview of the time attendees will see |
| concurrency | Event page and private page read in two snapshots ("waitlisted, #0" possible) | One statement / one list per page |
| concurrency | A hot event's lock waiters can exhaust the pool; a failed rollback returns a broken client | `lock_timeout`, pool timeout, `release(err)` |
| concurrency | No test for cancels racing sign-ups, or for parallel same-email sign-ups | Both added; both fail without the lock (now 4 tests fail in the mutation check) |
| security | `cancelAction` did not validate its argument; mail errors could log addresses; port 3000 open to the LAN with public demo tokens | Zod check; log codes only; bind 127.0.0.1 |
| reviewer | Compose had no healthcheck for the app | Added (Node `fetch` to `/api/health`) |
| ui | No `aria-describedby`, faint focus ring, display line height below the spec, unlabeled toast region, small tap targets, hand-styled buttons, radii off the spec, inconsistent Vietnamese terms, no toast after creating an event | All fixed; DESIGN.md corrected where the spec itself was wrong (type scale, form width, component list) |
| reviewer, ui | Unknown event or private links return HTTP 200 with the not-found page, because `loading.tsx` starts streaming first | **Not fixed, written down:** users see "Not found" and the page is `noindex`. Fix later by checking existence before the streamed part. |
| security | `?new=1` on a forwarded private link shows the email | **Accepted:** only someone holding the link sees it, and they can already cancel |

