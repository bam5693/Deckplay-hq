# DeckPlay HQ — private production recovery package

**This is a local, owner-run backup workflow, not permission to deploy V1.** Supabase DB archives contain Storage metadata but not actual file bytes. No real production data was downloaded, migrated or changed while implementing this workflow. See [Supabase database backup documentation](https://supabase.com/docs/guides/platform/backups) and [Storage downloads](https://supabase.com/docs/guides/storage/management/download-objects).

## Use on a trusted, encrypted local machine only

1. Install Node 22+, PostgreSQL clients `pg_dump`, `pg_restore`, `psql`, and `sha256sum`. Keep credentials in secure local environment variables; never put credentials, manifests, archives, or photos in GitHub, ChatGPT, CI or shared drives.
2. **Actually stop production writes during the snapshot** (listings, files, auth, transactions, etc.). The `DECKPLAY_WRITES_FROZEN=YES` flag is only an operator attestation; setting it does not pause the live site.
3. Get a secure production database connection and production Storage read-capable service-role key from Supabase on the operator machine. Pin the production project to `yffruutknztvdyioovmp`. The repository does not contain any service-role key.
4. Run the combined wrapper:

```bash
# DATABASE_URL and SUPABASE_SERVICE_ROLE_KEY must already be available securely
# as environment variables on this trusted machine; NEVER paste their values here.
export DECKPLAY_WRITES_FROZEN=YES
mkdir -p ~/private-backups && chmod 700 ~/private-backups
bash scripts/backup-production-complete-private.sh ~/private-backups
unset DECKPLAY_WRITES_FROZEN
```

This invokes the pre-existing reviewed database dump and Storage-byte exporter, which checks API object inventory against the database count and hashes downloaded files. The wrapper places both in a new private `deckplay-recovery-...` directory, checks the archive and Storage manifest hashes, and writes `recovery-needs-restore.txt` **only when the package integrity checks finish**. An incomplete directory must not be used as a release approval. The Storage exporter currently refuses objects larger than 50 MB; a larger file will fail the backup rather than be silently skipped. Do not omit those files.

## Required isolated restoration and verification

Run the existing `scripts/restore-production-private-local.sh` with an **empty, compatible, localhost-only** PostgreSQL recovery database; never point `RECOVERY_DATABASE_URL` at Supabase production or staging. It will not rewrite a populated recovery target.

The Storage exporter creates a `storage-bytes-...` directory inside the package. Verify and rehearse all its object bytes with:

```bash
node scripts/backup-production-storage-private.cjs verify ~/private-backups/RECOVERY-DIR/storage-bytes-EXACT
node scripts/backup-production-storage-private.cjs rehearse ~/private-backups/RECOVERY-DIR/storage-bytes-EXACT ~/private-backups/RECOVERY-DIR/rehearsed-storage
```

After restoring PostgreSQL locally, use `RECOVERY_DATABASE_URL` **only** for the disposable localhost recovery database:

```bash
node scripts/verify-production-recovery-local.cjs ~/private-backups/RECOVERY-DIR/storage-bytes-EXACT
```

The local verifier compares every recovered `storage.objects` bucket/path to the backed-up metadata and verifies image hashes, and confirms restored Auth and Listings tables are queryable without printing customer rows.

**Still required before V1 live release:** a separate safe trial of uploading/retrieving the actual Storage bytes into an isolated disposable Supabase-compatible service (metadata and object import ordering must avoid conflict), authorization tests for public/private files, login/RLS checks, independent collector UX evidence, encrypted backup custody, and a tested Worker rollback. Database and Storage metadata should never be modified directly to fake file restoration. No production data should ever be copied into shared staging. Keep private evidence out of PR comments.

**Stop condition:** If storage listings, the schema, downloads, file checksums, real write freeze, or any step fails, keep the release blocked. Successful synthetic CI or an offline byte copy is **not** proof of complete disaster recovery.
