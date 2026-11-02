# DeckPlay HQ — hourly integration checkpoint
Updated 2026-11-02 03:25 CST. **UX BLOCKED**. Isolated `dev/hourly-integration` → [draft PR #39](https://github.com/bam5693/Deckplay-hq/pull/39) → `test/staging-reporting`.

## DONE
- **Code [401c3001](https://github.com/bam5693/Deckplay-hq/commit/401c3001cb9430d3476b0f9317a355a7fb5c1964)**: selectively integrated PR #30's **O-Pee-Chee, Parkhurst, Leaf** seller sports-card brand choices, preserving existing brands and Other / Unknown. No DB/schema change or publisher-vs-line conflation. The existing buyer brand filter and latest edited buyer details read those exact values.
- Focused source preflight: 3 brands × legacy/edited buyer brand and updated detail = **9/9 V8 assertions**; committed Node regression parsed successfully. **Native Node and Playwright not run.** Previously accepted V1 tests were not repeated.
- Earlier PR #39 mobile Sell/category and buyer-readback fixes remain on this branch. Trunk 9 research/PR #37 and PR #30 remain unchanged.

## IN PROGRESS / BLOCKERS
- Preflight refs: staging `35895d325919`, T1 `da6bd0b7769a`, T4 `0da3c949ab7b`, T8 `a301ad6d67bd`; no queued/running Actions at preflight. PR #39 draft; **UX BLOCKED** pending independent review.
- PR #25's newer T1 catalog adds Pro Set/Pacific/Press Pass and custom brand/product-line editing. Manual integration must preserve **both** sets and review taxonomy, rather than blindly merging PR #25/#30/#39. **OPC alias search** is still a separate Trunk 9 recommendation, not implemented or claimed accepted.
- Jayden (TCG/game buyer) and Tanner (sports collector/seller) are developer-modeled only. Mobile light/dark screenshots, keyboard/cancel/reentry, real signed seller→buyer, account isolation, staging deployment parity, distinct reviewer and physical Android remain unverified. No staging, production, worker branch, Auth, database, or secret writes.

## NEXT
Execute `node --test tests/security/hourly-integration-buyer-readback.test.cjs` once in a genuine isolated PR #39 checkout; then obtain independent mobile light/dark review and manual G staging integration disposition. Do not merge/deploy automatically.
