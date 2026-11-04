#!/usr/bin/env bash
# One owner-held recovery package, using existing Staging-tested Storage exporter.
# IMPORTANT: only on trusted LOCAL computer, never CI or a production deploy.
set -euo pipefail
umask 077
: "${DATABASE_URL:?Trusted local PostgreSQL URL required}"
: "${SUPABASE_SERVICE_ROLE_KEY:?Privileged Storage read key required locally}"
[[ "${DECKPLAY_WRITES_FROZEN:-}" == "YES" ]] || { echo "Refusing non-frozen production snapshot. This flag is operator attestation, NOT a way to freeze writes." >&2; exit 1; }
[[ -z "${CI:-}" && -z "${GITHUB_ACTIONS:-}" ]] || { echo "Refusing production backup in CI" >&2; exit 1; }
for cmd in bash psql pg_dump pg_restore node sha256sum mktemp; do command -v "$cmd" >/dev/null || { echo "Missing local binary: $cmd" >&2; exit 1; }; done
root="${1:?Usage: bash scripts/backup-production-complete-private.sh /private/backup-root}"
mkdir -p -m 700 -- "$root"
chmod 700 -- "$root"
dir="$(mktemp -d "$root/deckplay-recovery-$(date -u +%Y%m%dT%H%M%SZ)-XXXXXX")"
# No release-ready marker until each operation succeeds. Retain partial output
# securely for diagnosis; never trust a folder with no recovery-needs-restore.txt.
bash scripts/backup-production-private.sh "$dir"
node scripts/backup-production-storage-private.cjs backup "$dir"
shopt -s nullglob
archives=("$dir"/storage-bytes-*)
dbarchives=("$dir"/deckplay-production-*.dump)
[[ "${#archives[@]}" == 1 && "${#dbarchives[@]}" == 1 ]] || { echo "Incomplete or ambiguous DB/Storage archive" >&2; exit 1; }
node scripts/backup-production-storage-private.cjs verify "${archives[0]}"
(
 cd "$dir"
 sha256sum "${dbarchives[0]##*/}" "${dbarchives[0]##*/}.prerequisites.sql" "${dbarchives[0]##*/}.restore-list" "${archives[0]##*/}/storage-manifest.json" > recovery-package.sha256
 sha256sum -c recovery-package.sha256 >/dev/null
 printf '%s\n' "Private local package integrity passed; LIVE RELEASE STILL BLOCKED until verified isolated restore, auth/RLS and image readback." > recovery-needs-restore.txt
 chmod 600 recovery-package.sha256 recovery-needs-restore.txt
)
echo "Owner-held recovery package: $dir"
echo "Next: independent empty-local DB restore and offline Storage rehearsal; DO NOT claim full hosted Storage recovery."
