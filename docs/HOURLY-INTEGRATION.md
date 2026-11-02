# DeckPlay HQ — hourly integration checkpoint
Updated 2026-11-02 02:24 CST. **UX BLOCKED**. Isolated `dev/hourly-integration` → [draft PR #39](https://github.com/bam5693/Deckplay-hq/pull/39) → `test/staging-reporting`.

## DONE
- **Code [ef15397c](https://github.com/bam5693/Deckplay-hq/commit/ef15397c88cedbed407b8704129bd488eec8e639)**: Buyer descriptions/search previously leaked superseded app-generated headings `[Sports Cards]`, `[Graded Card]`, `[Video Game]`, `[Hardware: Controller]` after sellers updated classification. Strip only these known legacy headings when a later classification exists; keep latest metadata, original seller notes, and unedited legacy descriptions.
- **Regression [ef15397c](https://github.com/bam5693/Deckplay-hq/commit/ef15397c88cedbed407b8704129bd488eec8e639), fixture correction [cf61f21f](https://github.com/bam5693/Deckplay-hq/commit/cf61f21f03d1ee127055fcf248a806ae6ab86301)**: reproduced legacy CRLF hockey marker leak before fix; after fix one focused V8 test passed (hockey CRLF, game LF, hardware, unchanged unedited fallback); all five inline scripts parsed. **Not native Node, browser, authenticated staging, or external UX review.** Earlier accepted V1 suites not repeated. Trunk 9 PR #37 preserved unchanged.

## IN PROGRESS / BLOCKERS
- Heads at preflight: staging `35895d325919`, T1 `ae044d6eebfc`, T4 `ac8ad8776181`, T8 `3950b1d84999`; PR #39 head `cf61f21f03d1`, draft/mergeable. PR #25's broader seller editor/catalog changes still require selective review; no blanket merge. Following index changes: 15 Actions running, 2 queued, mostly unrelated CI fanout; no runs manually requested.
- **UX BLOCKED:** Jayden game buyer and Tanner hockey collector scenarios are developer-modeled only. Mobile light/dark screenshots, independent reviewer, native Node/Playwright, signed seller→buyer staging, deployment parity and physical Android remain unverified. No shared staging, worker branch, production, database, auth or secret writes.

## NEXT
Run `node --test tests/security/hourly-integration-buyer-readback.test.cjs` once in a genuine isolated checkout of PR #39; then obtain distinct mobile visual reviewer and manual G staging-lead acceptance. Do not merge or deploy automatically.
