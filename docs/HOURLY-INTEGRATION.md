# DeckPlay HQ — hourly integration checkpoint
Updated 2026-11-01 22:13 CST. **UX CANDIDATE / BLOCKED for release.** Branch `dev/hourly-integration` → [draft PR #39](https://github.com/bam5693/Deckplay-hq/pull/39) → `test/staging-reporting`.

## DONE
- Preserved PR #32 mobile Sell consolidation: one Type choice (Category for Other), hardware category readback/draft restore, contextual card/deck/lot/sealed/game/hardware guidance, light/dark form styling, matching Cancel/Post, whole-listing price and bundle units. Trunk 9 research PR #37 untouched.
- **New sealed-product repair:** [a2634d1](https://github.com/bam5693/Deckplay-hq/commit/a2634d12095940d7817473724667fb201aeb374f) makes `sealed` TCG listings use `cardCondition=sealed` instead of the misleading default Near Mint, hides the irrelevant single-card condition/grading control, and restores editable Near Mint when switching back to a single. Saved stale sealed drafts are normalized on restore. [385e9a1](https://github.com/bam5693/Deckplay-hq/commit/385e9a1701fbd0b118bd3193a88e34ec45b1b26c) updates the eight-type expectation and adds one targeted draft/reentry Playwright regression.
- **Executed on exact updated source:** 5/5 real `syncGradedCondition` V8 mocked-DOM cases PASS (sealed, single, graded single, graded→sealed, non-card); 5/5 inline JS scripts parse; focused Playwright spec parses. **NOT executed:** Playwright browser, screenshot/light-dark independent review, signed seller→buyer readback, Android, staging deploy/asset parity. No CI requested.

## IN PROGRESS / REVIEW BLOCKERS
- PR #39 is staging-derived and remains draft; latest staging `35895d3`, integration source before this increment `05d32e5`. T1 PR #25 (`dev/hourly-trunk1`) has separate classification/edit/catalog work; do not auto-merge its large diff or overwrite worker branch. Reconcile one source slice with current T1 when ready. T4 PR #10 and T8 support ownership remain isolated.
- Jayden buyer critique: sealed packs/boxes should be discoverable as sealed, not Near Mint singles; buyer readback unverified. Tanner seller critique: sealed packaging flaws belong in description, not a single-card condition picker; verify seller draft reentry and physical phone contrast. These are **developer scenarios, not independent reviews**.
- **Disposition: UX BLOCKED** until a separate reviewer inspects mobile light/dark and authenticated staging parity; no release acceptance from source mocks.

## NEXT
Run the single focused mobile Sell Playwright spec and inspect screenshots; then review exact T1 classification overlap and hand off to manual G lead for protected staging integration. No merges, deployments, DB writes or production changes.
