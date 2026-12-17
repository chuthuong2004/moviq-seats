#!/usr/bin/env bash
# Runs on the VPS as the forced command of the CI deploy key (docs/deployment.md):
#
#   restrict,command="/opt/moviq-seats/remote-deploy.sh" ssh-ed25519 AAAA… moviq-seats-ci
#
# So the key can do exactly one thing. CI connects with:
#   ssh root@vps "deploy <40-char commit sha>"
# and sends on stdin: line 1 = the job's short-lived GITHUB_TOKEN (to pull the private image),
# then the contents of deploy/docker-compose.prod.yml.
#
# Steps: validate input → pull the image with a throwaway docker config → switch IMAGE_TAG →
# `docker compose up --wait` (healthchecks must pass) → on failure, roll back to the last good tag.
set -euo pipefail
umask 077

APP_DIR=/opt/moviq-seats
IMAGE=ghcr.io/chuthuong2004/moviq-seats
KEEP_IMAGES=3

log() { printf '[deploy] %s\n' "$*" >&2; }

read -r cmd sha extra <<<"${SSH_ORIGINAL_COMMAND:-}" || true
if [[ "${cmd:-}" != "deploy" || ! "${sha:-}" =~ ^[0-9a-f]{40}$ || -n "${extra:-}" ]]; then
  log "usage: deploy <40-char commit sha>"
  exit 64
fi

IFS= read -r token || true
# GitHub token formats change (ghs_…, JWT-like with dots and dashes); the token only ever goes to
# stdin of `docker login`, so a permissive charset with a length cap is enough.
if [[ ! "$token" =~ ^[A-Za-z0-9._-]{20,4096}$ ]]; then
  log "missing or malformed registry token on stdin"
  exit 65
fi

cd "$APP_DIR"
exec 9>"$APP_DIR/.deploy.lock"
flock -n 9 || { log "another deploy is running"; exit 75; }

# New compose file from stdin; must be valid before anything changes.
cat >docker-compose.yml.new
IMAGE_TAG="$sha" docker compose -f docker-compose.yml.new config --quiet

# Pull with a throwaway docker config so the token never lands in /root/.docker.
tmp_config=$(mktemp -d)
trap 'rm -rf "$tmp_config"' EXIT
printf '%s' "$token" | DOCKER_CONFIG="$tmp_config" docker login ghcr.io -u ci --password-stdin >/dev/null
DOCKER_CONFIG="$tmp_config" docker pull --quiet "$IMAGE:$sha" >/dev/null
log "pulled $IMAGE:$sha"

set_tag() {
  if grep -q '^IMAGE_TAG=' .env; then
    sed -i "s/^IMAGE_TAG=.*/IMAGE_TAG=$1/" .env
  else
    printf 'IMAGE_TAG=%s\n' "$1" >>.env
  fi
}

previous=$(sed -n 's/^IMAGE_TAG=//p' .env)
[[ -f docker-compose.yml ]] && cp docker-compose.yml docker-compose.yml.prev
mv docker-compose.yml.new docker-compose.yml
set_tag "$sha"

if docker compose up -d --remove-orphans --wait --wait-timeout 180; then
  log "healthy on $sha (was ${previous:-none})"
else
  log "new version failed its healthcheck; recent app logs:"
  docker compose logs --tail 60 seats-app >&2 || true
  if [[ -n "$previous" ]]; then
    log "rolling back to $previous"
    [[ -f docker-compose.yml.prev ]] && mv docker-compose.yml.prev docker-compose.yml
    set_tag "$previous"
    docker compose up -d --remove-orphans --wait --wait-timeout 180 || log "rollback also failed: check by hand"
  fi
  exit 1
fi

# Keep the current image and the newest few others for a quick manual rollback. Best effort:
# with nothing to prune, grep exits 1, which must not fail a deploy that already succeeded.
prune_old_images() {
  docker image ls "$IMAGE" --format '{{.CreatedAt}}\t{{.Tag}}' | sort -r | cut -f2 |
    grep -vx -e "$sha" -e latest | tail -n +"$KEEP_IMAGES" | while read -r old; do
      docker image rm "$IMAGE:$old" >/dev/null 2>&1 || true
    done
}
prune_old_images || true
log "done"
