#!/usr/bin/env bash
# Builds the last COMMIT in an empty folder with only the variables Render provides (placeholder values).
# Your local .env files, installed packages and uncommitted changes are NOT used, exactly like on Render.
# If this passes, the Render build passes. Run it before every push: npm run predeploy
set -euo pipefail
root="$(git rev-parse --show-toplevel)"
work="$(mktemp -d "${TMPDIR:-/tmp}/lyfe-predeploy.XXXXXX")"
cleanup() { case "$work" in /tmp/*|/var/folders/*|/private/tmp/*|/private/var/folders/*) rm -rf "$work" ;; esac; }
trap cleanup EXIT
echo "Cloning committed HEAD ($(git -C "$root" rev-parse --short HEAD)) into a clean folder…"
git clone -q --local "$root" "$work/app"
cd "$work/app"
env -i PATH="$PATH" HOME="$HOME" TMPDIR="${TMPDIR:-/tmp}" \
  DATABASE_URL="postgresql://user:pass@127.0.0.1:5432/predeploy" \
  ADMIN_PASSWORD_HASH="placeholder" SESSION_SECRET="placeholder-session-secret-000000" \
  CRON_SECRET="placeholder" OPENAI_API_KEY="placeholder" NEXT_TELEMETRY_DISABLED=1 \
  bash -c 'npm ci && npx prisma generate && npm run build'
echo "PREDEPLOY OK: this commit builds the way Render builds it."
