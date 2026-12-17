# Deployment

> **Production:** https://seats.tangokit.cloud · deployed on every push to `main` by [.github/workflows/ci.yml](../.github/workflows/ci.yml) · decision record: [ADR 005](decisions/005-deploy-to-a-vps-with-github-actions.md)
>
> Related: [architecture](architecture.md) · [README: Deployment and operations](../README.md#deployment-and-operations)

## 1. Pipeline

```mermaid
flowchart LR
  push["push to main"] --> check["check<br/>lint · typecheck · tests on Postgres · build"]
  push --> image["image<br/>docker build → ghcr.io/…/moviq-seats:SHA"]
  check --> deploy
  image --> deploy["deploy<br/>ssh root@vps 'deploy SHA'<br/>(key restricted to remote-deploy.sh)"]
  deploy --> vps["VPS: pull image → compose up --wait<br/>healthcheck fails → roll back"]
  vps --> smoke["smoke test<br/>GET /api/health and / over HTTPS"]
```

- Pull requests run `check` and build the image without pushing; nothing is deployed.
- A failed lint, typecheck, test or build stops the pipeline before `deploy`.
- Deploys never overlap (`concurrency: deploy-production`), and a newer push waits instead of cancelling a deploy halfway.

## 2. What runs on the VPS

The VPS is shared with other apps. One Traefik (`/opt/edge`) owns ports 80 and 443, discovers containers on the external `edge` network by their labels, and gets Let's Encrypt certificates over the HTTP challenge.

```mermaid
flowchart LR
  internet(["Internet"]) -->|":443 seats.tangokit.cloud"| traefik["edge-traefik<br/>(shared, Let's Encrypt)"]
  subgraph stack["/opt/moviq-seats (compose project moviq-seats)"]
    app["seats-app<br/>ghcr image @ SHA<br/>512 MB, 1 CPU"]
    db[("seats-db<br/>postgres:17-alpine<br/>volume pgdata, 512 MB")]
  end
  traefik -->|"edge network :3000"| app
  app -->|"internal network"| db
```

| Path on the VPS | What |
| --- | --- |
| `/opt/moviq-seats/docker-compose.yml` | Written by each deploy from [deploy/docker-compose.prod.yml](../deploy/docker-compose.prod.yml) |
| `/opt/moviq-seats/.env` | `POSTGRES_PASSWORD` (generated on the server), `IMAGE_TAG` (set by deploys), optional `SMTP_URL`, `MAIL_FROM`, `SEED`. Mode 600, never committed |
| `/opt/moviq-seats/remote-deploy.sh` | Copy of [deploy/remote-deploy.sh](../deploy/remote-deploy.sh), the only thing the CI key may run. Installed by hand (`install -m 700`), on purpose: the CI key cannot change its own permissions |
| Docker volume `moviq-seats_pgdata` | The database |

The database is not published on any port and is not on the `edge` network; only the app container is.

## 3. How a deploy works

`deploy/remote-deploy.sh`, run by the CI key's forced command:

1. Accepts exactly `deploy <40-char sha>`; reads the job's short-lived `GITHUB_TOKEN` and the compose file from stdin. Anything else exits with an error.
2. Takes a lock so two deploys cannot interleave, and validates the compose file with `docker compose config`.
3. Pulls the image using a throwaway Docker config, so the registry token never lands in `/root/.docker`.
4. Writes the new `IMAGE_TAG` and runs `docker compose up -d --wait`: the app must pass its healthcheck (`/api/health`, which also checks the database) within 180 s.
5. On failure, prints the app's last log lines, restores the previous compose file and tag, and starts that again. The job then fails.
6. Keeps the three newest images for manual rollback and removes older ones.

The schema is applied by the container on every start (`scripts/migrate.mjs`, idempotent), so a deploy is also a migration.

## 4. Secrets

| Where | Name | What |
| --- | --- | --- |
| GitHub Actions secret | `DEPLOY_SSH_KEY` | Private half of the CI key (ed25519, used for nothing else) |
| GitHub Actions secret | `DEPLOY_KNOWN_HOSTS` | The VPS host keys, so CI refuses a server it does not recognise |
| GitHub Actions secret | `DEPLOY_HOST` | VPS address |
| VPS `/root/.ssh/authorized_keys` | `restrict,command="/opt/moviq-seats/remote-deploy.sh" ssh-ed25519 … moviq-seats-ci` | The CI key can only deploy: no shell, no forwarding, no other command |
| VPS `/opt/moviq-seats/.env` | `POSTGRES_PASSWORD`, `SMTP_URL` | Runtime secrets, mode 600 |

The image registry needs no stored secret: each run's `GITHUB_TOKEN` pushes (`packages: write`) and lets the VPS pull once (`packages: read`); it expires when the job ends.

## 5. Runbook

All commands on the VPS, in `/opt/moviq-seats`.

| Task | Command |
| --- | --- |
| Status | `docker compose ps` |
| Logs | `docker compose logs -f --tail 100 seats-app` |
| Redeploy the current commit | GitHub → Actions → CI/CD → Run workflow (or re-run the last run) |
| Roll back by hand | `docker image ls ghcr.io/chuthuong2004/moviq-seats` → `sed -i 's/^IMAGE_TAG=.*/IMAGE_TAG=<older sha>/' .env && docker compose up -d --wait` |
| Turn on email (off on the demo, see below) | Add `SMTP_URL=smtps://user:pass@host:465` (and `MAIL_FROM` for a verified sender) to `.env`, then `docker compose up -d --wait` |
| Back up the database | `docker compose exec -T seats-db pg_dump -U seats seats \| gzip > seats-$(date +%F).sql.gz` |
| Restore | `gunzip -c seats-YYYY-MM-DD.sql.gz \| docker compose exec -T seats-db psql -U seats seats` |
| Reset the demo data | `docker compose down && docker volume rm moviq-seats_pgdata && docker compose up -d --wait` (with `SEED=1` in `.env`) |

## 6. Email on the live demo

Email is **off on purpose** on https://seats.tangokit.cloud: `SMTP_URL` is not set, so the app logs each message instead of sending it (ADR 003 makes email best effort, so nothing else changes). Reasons: a public demo that emails any address typed into a form is an open relay for spam, and reviewers would need a real inbox to see anything. The private link is shown on screen after sign-up, and the full email flow, including the promotion email in the recipient's language, can be checked locally with Mailpit (`docker compose up`, then http://localhost:8025). Turning it on is one line in `.env` (runbook above).

## 7. Not done yet

- Automated off-site database backups (the `pg_dump` above is manual).
- Uptime alerting on `/api/health`.
- A staging environment; every merge to `main` goes straight to production, which is acceptable for a demo but not for a real launch.
