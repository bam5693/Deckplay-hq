# DeckPlay HQ — private production recovery package (operator runbook)

**Status: tooling and synthetic tests only. NOT permission to deploy V1.** Never run backup scripts inside GitHub Actions or post credentials, archives, object manifests, or customer images to GitHub, ChatGPT, or public storage.

Supabase Database backups contain **Storage metadata, not the actual image/object bytes**. A usable package needs both. See the official [database backup docs](https://supabase.com/docs/guides/platform/backups) and [Storage download docs](https://supabase.com/docs/guides/storage/management/download-objects).

## Before starting
1. On an owner-controlled, trusted machine, install PostgreSQL client 17 (`psql`, `pg_dump`, `pg_restore`), Node 22+, and `sha256sum`. Select an encrypted local or removable drive with enough free space. Never store your package in a synced/public folder or repository. Secure permission 0700 for the folder.
2. Make a maintenance window: stop new listing/photo uploads, profile or login changes, support updates, and other writes. **Setting the environment variable does not itself stop production writes.** Confirm a real write freeze at application/database level and record the start/end in your private log.
3. Obtain production PostgreSQL connection information (for project `yffruutknztvdyioovmp`) from the Supabase Dashboard **on the trusted machine**. Obtain a production Storage-capable service-role credential privately. Keep them in the local process environment; **never paste either into chat or commit them**. The script requires this key because the project may contain non-public files. Rotating a new key is not required merely to run this tool.
4. Use the actual source branch containing these scripts after code review. Test on a disposable local fixture first; no live data is fetched by CI.

## Create the package (trusted machine, maintenance freeze only)
```bash
# Set DATABASE_URL and SUPABASE_SERVICE_ROLE_KEY securely in your local shell;
# do not type their values into chat or store them in the repository.
export DECKPLAY_WRITES_FROZEN=YES
mkdir -p ~/private-backups
chmod 700 ~/private-backups
bash scripts/backup-production-complete-private.sh ~/private-backups
unset DECKPLAY_WRITES_FROZEN
```
The wrapper creates a new `deckplay-recovery-...` directory, invokes the existing private `pg_dump` script, inventories **all** `storage.objects` metadata (bucket + exact path), downloads **every file** from the pinned production Storage API, then writes a local manifest with SHA-256 and byte sizes. It refuses partial or existing Storage archives. It checks that its database archive and Storage manifest are present and that their checksums match before writing `recovery-needs-restore.txt`.

If anything fails, **the package is NOT approved**. Verify the actual source project ID, correct key permissions and metadata consistency; don't ignore failed objects or silently exclude private buckets. Rerun only after clearing the freeze issue into a new empty package. Release writes after successful snapshot, and retain an encrypted copy separate from the original machine.

## Verify offline (does not touch Supabase)
```bash
node scripts/backup-production-storage-private.cjs verify ~/private-backups/deckplay-recovery-EXACT-FOLDER
(cd ~/private-backups/deckplay-recovery-EXACT-FOLDER && sha256sum -c recovery-package.sha256)
```
This verifies downloaded object **bytes**, object count and names, and archive integrity. It is **not** proof that a user can sign in or that Storage is restorable to a running project.

## Required recovery rehearsal before V1 approval
- Restore the PostgreSQL archive using `scripts/restore-production-private-local.sh` into an **empty isolated local** PostgreSQL recovery database with compatible Supabase roles/extensions. Its `RECOVERY_DATABASE_URL` must target localhost, never production or staging.
- Run the read-only audit below after restoring to a local PostgreSQL database. It verifies recovered `storage.objects` names/buckets match the checksummed file manifest and that `auth.users` and `public.listings` can be queried, without printing actual customer records. It rejects production, staging and all non-local database hosts.

```bash
# Set RECOVERY_DATABASE_URL securely to your disposable localhost recovery DB.
node scripts/verify-production-recovery-local.cjs ~/private-backups/deckplay-recovery-EXACT-FOLDER
```

- Separately validate schema contracts, row-level security, roles, app access and test-user sign-in behavior **without changing real user credentials**. A metadata comparison alone is not a complete functional restore.
- Restore the actual Storage files to a **separate, empty recovery Storage service/project**, respecting original bucket IDs and object names in `storage-manifest.json`. Use the Storage/S3 API, **never write directly to `storage.objects`**. Supabase Storage API restores and database metadata need a deliberate import order to avoid duplicate metadata conflicts; rehearse that order in a disposable environment before applying it to a real disaster recovery target.
- Verify full object byte hashes and fetch images through their expected URL/authorization semantics. Test a representative seller listing and its image as a buyer; test private objects are denied to unauthorized callers. Capture redacted evidence.
- Record the timestamp, encrypted backup location, isolated restore outcome, owner sign-off, independent UX acceptance, exact candidate SHA, and Cloudflare rollback plan. **Do not record secrets or real customer content in PR comments or CI artifacts.**

## Explicit limitations
The tooling does not create a restore-ready hosted Supabase project or automatically freeze writes. The backup may be inconsistent if writes continue between database dump and Storage inventory/download. No real-production database or image files have been read by implementing or testing this PR. The scripts do not mark the V1 release gate green until an actual production snapshot and independent safe restore are verified. Existing PostgreSQL-only synthetic rehearsal remains separate evidence.
