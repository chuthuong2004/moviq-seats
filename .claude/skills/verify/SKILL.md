---
name: verify
description: Use before saying a change is done or committing. Runs the full check, the right auditor agents and a browser pass, and reports results honestly.
---

# Verify a change

1. `npm run check` (lint, typecheck, tests against Postgres, production build). The database must be up: `docker compose up -d db`. If anything fails, fix it or report it; never say "done" with a red check.
2. Run the agents that match the diff, as subagents, and act on what they find:
   - always: `reviewer`
   - `src/lib/seats.ts`, `db/schema.sql`, transactions: `concurrency-auditor`
   - tokens, emails, headers, actions, anything user input touches: `security-auditor`
   - `src/app/**`, `src/components/**`, `messages/*`, `DESIGN.md`: `ui-reviewer`
3. If the change is visible, check it in a browser (Playwright) in EN and VI. For email changes, read the message in Mailpit (http://localhost:8025).
4. Report: what you ran, what passed, what failed, what you did not check. Paste the failing output instead of summarising it.
5. Add the `CHANGELOG.md` entry (`changelog` skill).
