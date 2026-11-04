# DeckPlay HQ — Real Production Backup and Recovery Gate

**Status: BLOCKED until an operator proves a real restore.** A synthetic PostgreSQL rehearsal is not a backup of real login records or image files.

## Required components

1. Fresh **real-production PostgreSQL archive** including auth, public, storage and all app schemas, grants and extensions. The staging branch's current database backup script is narrower than the version on main; it is not certified for production. Reconcile schemas with main before collecting the real database archive.
2. **Actual Storage file bytes** from all production buckets, public and private. The PostgreSQL storage.objects table holds metadata, not file contents.
3. **Isolated recovery:** verify auth accounts and identities, policies, SQL functions, storage buckets, byte hashes, and a restored sample listing's photo. Use a safe restore target, not production.
4. **Rollback record:** live Cloudflare deployment, release commit SHA, migrations, backup hashes, counts, and recovery approver.

## Local Storage backup (read-only production access)

Prerequisites: Node.js 22+, psql, trusted local computer, production database URL and privileged Storage read API key available only in that local machine's environment. NEVER paste these credentials into chat, GitHub, hosted browser tools, or CI.

Set DATABASE_URL and SUPABASE_SERVICE_ROLE_KEY privately in a trusted shell or operating-system secret store; avoid recording them in shell history. These are used for read-only inventory and Storage API downloads, not remote writes.

Production project: yffruutknztvdyioovmp.

Run on trusted local computer:

    node scripts/backup-production-storage-private.cjs backup ./private-backups

Then use the actual generated archive path:

    node scripts/backup-production-storage-private.cjs verify ./private-backups/storage-bytes-<generated>
    node scripts/backup-production-storage-private.cjs rehearse ./private-backups/storage-bytes-<generated> ./private-backups/restored-offline

The archive includes every enumerated bucket and object's bytes, per-file SHA-256, private manifest and DB metadata object count comparison. Failures delete incomplete archives. The script refuses nonproduction project URLs and never invokes Storage write endpoints. Rehearse uses a **new empty local folder** and rechecks all file checksums.

**Limit:** Offline copy-and-verify does not prove that Supabase Auth, RLS, Storage bucket policies and object metadata have been restored to a working isolated Supabase installation. That independently verified restore is still required.

**Consistency:** For ongoing customer writes, coordinate a short write-pause or metadata reconciliation to make sure the database archive and Storage byte archive represent a consistent point in time.

## Release gate

Do not approve or deploy live V1 until real production DB/Auth archive, complete real Storage bytes, isolated database + Storage restoration, Auth/RLS and listing image verification, rollback readiness and independent collector UX acceptance are documented.

No actual customer backup is created by merging this PR or passing its synthetic tests.
