# V1 production database contract gap — read-only verification

**Status: BLOCKED for features relying on the missing contracts.** Inspected live production and isolated staging PostgreSQL catalog metadata on 2026-11-04. No rows, customer messages or production data were retrieved or changed.

The latest coordinated **website candidate is a draft only**. Production currently lacks eight public API contracts that are available in staging.

| Feature | Missing in production | Present in staging | Release action |
| --- | --- | --- | --- |
| Support Center | Tables `public.support_tickets`, `public.support_ticket_replies`; RPCs `public.create_support_ticket`, `public.reply_support_ticket`, `public.set_support_ticket_status` | Yes | Block Support Center launch pending reviewed production migration, RLS and signed staff/customer tests |
| Accepted-deal progress | RPCs `public.ensure_deal_progress`, `public.set_deal_progress` | Yes | Block live progress actions until RPC/security migration reviewed and tested |
| Private message attachments | Table `public.message_photo_attachments` | Yes | Already intentionally **held** in production by `scripts/build-release.cjs`; keep disabled until separately approved |

**Clarification:** `public.deal_progress` **table exists** in production; only the two progress RPCs listed above are missing. Do not create a second table or reset existing deal progress.

Read-only `information_schema.columns` comparison on 2026-11-04 confirmed production and staging `deal_progress` both have the same nine columns (id, offer_type, offer_id, seller_id, buyer_id, status, updated_at, buyer_confirmed_at, seller_confirmed_at), with matching types and nullable flags. This narrows the likely work to reviewed RPC/index integration, but **does not** establish identical constraints, policies, privileges, or safe migration readiness.

### Exact candidate dependencies

- Staging-only Support Center migration: `supabase/migrations/20261030024500_staging_private_support_tickets.sql`. Its header explicitly prohibits treating it as an approved production migration. Review role grants, RLS ownership rules, definer function search paths, rate limits and idempotence.
- Staging-only deal-progress actions: `supabase/migrations/20261031113000_secure_deal_progress_rpcs.sql`. Confirm existing production `deal_progress` schema matches expected columns/indexes and that participants cannot access other users' deals.
- Message photos: `supabase/staging/private-message-photos.sql`; **do not apply or enable as part of this release** unless independently reviewed and approved.
- Existing `supabase/migrations` and production schema fixture must be reconciled into one reviewed, rollback-capable release plan. Passing synthetic DB schema rehearsal alone does not prove the hosted production contracts are present.

### Safe decision

**Option A:** prepare focused production-compatible migrations, rehearse on an isolated production-shaped database, verify staff/customer RLS and rollback, obtain explicit owner approval, then apply separately from the website release.

**Option B:** hold the affected Support Center and deal-progress UI paths in the production bundle until their server contracts are ready. Do not leave visible buttons that call absent RPCs.

### What is already verified

- Production encrypted archive, including **8 Auth users, 8 profiles and 4 Storage objects**, strictly restored in an isolated offline database with byte-for-byte Storage reconstruction: private backup run [41782792750](https://github.com/bam5693/deckplay-hq-private-backups/actions/runs/41782792750).
- Signed seller actual UI publish → edit → independent mobile buyer readback on staging: [41776739821](https://github.com/bam5693/Deckplay-hq/actions/runs/41776739821).
- Hosted Auth/Storage API recovery, independent physical-device light/dark UX review, production service migration validation, and a current full-bundle owner approval remain **unverified**.

Do not deploy from this draft PR until these conditions are resolved or explicitly held with appropriate safety approval.
