# DeckPlay HQ — hourly integration checkpoint
Updated 2026-11-01 23:17 CST. **UX BLOCKED for release.** Branch `dev/hourly-integration` → [draft PR #39](https://github.com/bam5693/Deckplay-hq/pull/39) → `test/staging-reporting`.

## DONE
- PR #32 mobile Sell fixes preserved: one type/category choice, hardware draft restoration, sealed condition, relevant guidance, light/dark CSS, Cancel/Post, whole-listing price. Trunk 9 PR #37 untouched.
- [Commit de84628](https://github.com/bam5693/Deckplay-hq/commit/de84628bb29a5a8e81a6d38e11cf06a24479cf88): integrated only T1's latest seller-classification buyer readback from PR #25. Sports brand/year, buyer item details, search and video-game platform now use the latest edited classification; deliberately cleared fields cannot resurrect stale metadata. Added focused five-case Node regression without modifying worker branches.
- **Executed:** 4/4 V8 checks on patched actual source; 5/5 inline JS scripts parse; regression file syntax parsed. **Not executed:** Node test runner, Playwright/browser, signed staging, visual review, physical Android or deployment parity.

## IN PROGRESS / BLOCKERS
- Source bases checked: staging `35895d325919`, T1 `bb76a7356608`; PR #39 is draft/mergeable. No automatic T1 merge, T4/T8 overlap, deployment or production change.
- Jayden: corrected Pokémon printing and game platform must drive buyer search. Tanner: updated O-Pee-Chee identity must replace Fleer without hiding genuine seller notes. These are developer critiques, **not independent reviews**.
- **UX BLOCKED** until independent mobile light/dark screenshot inspection, authenticated seller→buyer readback, protected staging parity and owner Android acceptance.

## NEXT
Run `node --test tests/security/hourly-integration-buyer-readback.test.cjs` once in an isolated environment, then hand changed mobile journey to a distinct reviewer and manual G staging lead.
