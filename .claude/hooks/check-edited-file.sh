#!/usr/bin/env bash
# PostToolUse hook (Edit|Write). Formats the edited file and lints it right away, so the agent
# sees problems while the change is fresh instead of at the end. Exit 2 feeds stderr back.
set -uo pipefail

file=$(jq -r '.tool_input.file_path // empty')
[ -z "$file" ] || [ ! -f "$file" ] && exit 0
cd "$CLAUDE_PROJECT_DIR" || exit 0

case "$file" in
  *.ts|*.tsx|*.mjs)
    npx --no-install prettier --write --log-level warn "$file" >/dev/null 2>&1 || true
    if ! out=$(npx --no-install eslint --max-warnings 0 "$file" 2>&1); then
      echo "ESLint found problems in ${file#"$CLAUDE_PROJECT_DIR"/}. Fix them before moving on:" >&2
      echo "$out" >&2
      exit 2
    fi ;;
  *.css|*.md|*.json|*.yml)
    npx --no-install prettier --write --log-level warn "$file" >/dev/null 2>&1 || true ;;
esac

# Reminder for the rules that a linter cannot check.
case "$file" in
  */src/lib/seats.ts)
    echo "Seat logic changed: keep the event-row lock first (ADR 001), add or update a test in tests/seats.test.ts, and run the concurrency-auditor agent." >&2
    exit 2 ;;
  */db/schema.sql)
    echo "Schema changed: every statement must be idempotent (IF NOT EXISTS). Run npm test to apply it to the test database." >&2
    exit 2 ;;
esac

exit 0
