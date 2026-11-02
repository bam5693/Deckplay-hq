# DeckPlay HQ — hourly integration checkpoint
2026-11-02 10:xx CST · **UX BLOCKED** · `dev/hourly-integration` → [draft PR #39](https://github.com/bam5693/Deckplay-hq/pull/39) → `test/staging-reporting`.

## DONE
- **Sports seller-edit exact identity** [0d5db21e2ed84db9288731451f6d3c30e77e093b](https://github.com/bam5693/Deckplay-hq/commit/0d5db21e2ed84db9288731451f6d3c30e77e093b): integrated one T1 edit-form slice into existing PR #39 without touching T1. Editor restores latest seller-edited sports brand (including exact custom manufacturers such as Wild Card), product line and card condition, normalizes CRLF, and saves exact brand/line for buyer details. Brand change clears prior product line; sport change clears obsolete brand/line/year/player/grading and warns seller. Hides duplicate category picker for non-Other listing types in edit classification.
- **Focused regression** [38f64bac13c3198542f92170cfa5627ccc95ad0f](https://github.com/bam5693/Deckplay-hq/commit/38f64bac13c3198542f92170cfa5627ccc95ad0f): committed `tests/security/hourly-integration-edit-sports.test.cjs` (native Node **NOT run**). V8 actual-source synthetic control execution PASS for exact custom brand/line restore, edit serialization, brand change, sport change and stale identity exclusion; changed JS + test parsed. Earlier PR #39 search, mobile Sell and sports creation integrations retained; accepted T1.1/T1.2 suites not rerun.
- Source heads at read: PR #39 `38f64bac13c3198542f92170cfa5627ccc95ad0f`; staging `35895d32591903e3bc35717f86ce362847aecd13`; T1 `98b8264db67804640fa2104280f24be6c0ed5ed1`; T4 `16fcc933b82dd50aff98ce34602f87d886d14d7c`; T8 PR #36 `e8791b62ca0583e5f3cd4b3042c502ac8fad270b`. Actions at check: 17 running, 9 queued; no shared staging writes initiated. Trunk 9 research and PR #37 preserved.

## IN PROGRESS / BLOCKERS
- **UX BLOCKED:** Tanner seller edit and Jayden buyer readback verified only with synthetic source controls; not a real database save. Native full-repo Node, independent reviewer, mobile light/dark contrast, keyboard, Cancel/reentry, authenticated separate-account staging, deployed parity and physical Android are **unverified**. Owner screenshot atlas not personally inspected as image bytes.
- T1's other edit-form protections (TCG set/era, quantity and stale prose) and PR #10 conflicts remain separate. No worker branch writes, merges, deployment, Auth/DB/secrets/Cloudflare changes, invites or spending.

## NEXT
Execute **only** `node --test tests/security/hourly-integration-edit-sports.test.cjs` in an approved checkout, then review latest edited sports metadata save→buyer details on mobile light/dark with a separate reviewer; manual G owns signed staging and integration approval.
