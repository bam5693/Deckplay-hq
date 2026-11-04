#!/usr/bin/env bash
# Locally held PostgreSQL + Supabase Storage bytes. Never run in CI.
set -euo pipefail
umask 077
: "${DATABASE_URL:?Set DATABASE_URL in a trusted local shell}"
: "${SUPABASE_SERVICE_ROLE_KEY:?Set production Storage service key in trusted local shell}"
if [[ "${DECKPLAY_WRITES_FROZEN:-}" != "YES" ]]; then echo "Production writes must be paused for a consistent backup (DECKPLAY_WRITES_FROZEN=YES)." >&2; exit 1; fi
[[ -z "${CI:-}" && -z "${GITHUB_ACTIONS:-}" ]] || { echo "Refusing production credentials in CI" >&2; exit 1; }
for cmd in bash node psql pg_dump pg_restore sha256sum mktemp; do command -v "$cmd" >/dev/null || { echo "Missing $cmd" >&2; exit 1; }; done
root="${1:?Usage: bash scripts/backup-production-complete-private.sh /absolute/private/backup-root}"
mkdir -p -m 700 -- "$root"
chmod 700 -- "$root"
dir="$(mktemp -d "$root/deckplay-recovery-$(date -u +%Y%m%dT%H%M%SZ)-XXXXXX")"
echo "Preparing private recovery package on trusted local machine."
# On failure, no ready marker is written. Do not mistake partial package for recovery.
bash scripts/backup-production-private.sh "$dir"
node scripts/backup-production-storage-private.cjs backup "$dir"
node scripts/backup-production-storage-private.cjs verify "$dir"
(
  cd "$dir"
  shopt -s nullglob
  dumps=(deckplay-production-*.dump)
  [[ "${#dumps[@]}" == 1 ]] || { echo "Expected exactly one DB archive" >&2; exit 1; }
  sha256sum "${dumps[0]}" "${dumps[0]}.prerequisites.sql" "${dumps[0]}.restore-list" storage-manifest.json > recovery-package.sha256
  sha256sum -c recovery-package.sha256 >/dev/null
  printf '%s\n' \
   "LOCAL RECOVERY PACKAGE INTEGRITY VERIFIED — NOT A VERIFIED RESTORE" \
   "Source: Supabase production project yffruutknztvdyioovmp" \
   "Contents: DB auth/public/private/storage metadata plus separate Storage object bytes" \
   "Next: restore into isolated destination, verify RLS/auth and image retrieval, record release approval." \
   > recovery-needs-restore.txt
  chmod 600 recovery-package.sha256 recovery-needs-restore.txt
)
echo "Local production recovery package completed: $dir"
echo "Release still BLOCKED until independently verified restore."
