# 005: Deploy to a shared VPS with GitHub Actions, images in GHCR

Status: accepted · Date: 2026-12-17

## Context

The app needs a public production URL that reviewers can test, deployed automatically from `main`. An existing VPS (Ubuntu 24.04, Docker, 3 CPU / 6 GB) already runs other production apps behind one shared Traefik that handles TLS. The deploy must not disturb those apps, and a leaked CI credential must not hand over the server.

## Decision

- **Build in CI, run on the VPS.** GitHub Actions builds the Docker image and pushes it to GHCR tagged with the commit SHA. The VPS only pulls and runs; it never builds, so a deploy does not take CPU from the other apps.
- **Deploy over SSH with a forced command.** The CI key is added to `authorized_keys` as `restrict,command="/opt/moviq-seats/remote-deploy.sh"`. That script accepts only `deploy <sha>`, pulls the image with the job's short-lived token, runs `docker compose up --wait` and rolls back to the previous tag if the healthcheck fails.
- **Plug into the existing Traefik with labels.** The app joins the external `edge` network; the database stays on a private network. Memory and CPU limits keep this stack from starving its neighbours.
- **Gate deploys on the full check.** `deploy` needs both `check` (lint, typecheck, tests on Postgres, build) and `image`. Deploys are serialized and never cancelled halfway.

## Alternatives considered

| Option | Why not |
| --- | --- |
| Vercel + managed Postgres | Simplest for Next.js, but the brief values one-command Docker and the row lock needs a real Postgres; this keeps production identical to `docker compose up`. Also the existing VPS costs nothing extra. |
| Build on the VPS (`git pull && docker compose build`) | Next.js builds take a few minutes of full CPU on a server shared with other production apps; also needs repo credentials on the server. |
| Plain SSH key with a shell for CI | A leaked secret would be root on a shared server. The forced command limits it to "deploy a commit from this repo's registry". |
| Watchtower / pull-based auto-update | No gate on tests, no healthcheck-based rollback, and the deploy is invisible in GitHub. |
| Kubernetes / Coolify / Dokku | Far more moving parts than one small app needs. |

## Consequences

- Every merge to `main` reaches production in a few minutes, visible as one workflow run with a smoke test at the end.
- No staging environment yet: acceptable for a demo, the first thing to add before real users.
- Database backups are manual (`docs/deployment.md`), to automate next.
- The CI key and host keys live in GitHub Actions secrets; rotating the key means replacing one line in `authorized_keys` and one secret.
