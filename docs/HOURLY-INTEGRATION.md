# DeckPlay HQ — hourly integration checkpoint
Updated 2026-11-02 01:28 CST. **UX BLOCKED**. Isolated `dev/hourly-integration` → [draft PR #39](https://github.com/bam5693/Deckplay-hq/pull/39) → `test/staging-reporting`.

## DONE
- **Code + regression [ac4ba8ec](https://github.com/bam5693/Deckplay-hq/commit/ac4ba8ec6f32f8ff5ec7d3ba73c7a55e65eb226e):** legacy card listings using Windows CRLF in `[Card Condition]` lost condition on buyer details, although LF listings worked. Reproduced missing `Lightly Played` before fix; buyer condition now parses CRLF or LF, and latest seller-edited classification still wins over legacy condition. Added one focused regression covering Pokémon, O-Pee-Chee hockey, and a newer edit.
- **Evidence:** 7/7 committed buyer-readback test callbacks passed using V8 with Node-module shims and fetched current source; all 5 inline scripts parsed. **Not a native Node test or browser run.** Previously accepted V1 suites untouched. Trunk 9 PR #37 preserved.

## IN PROGRESS / BLOCKERS
- Preflight heads: staging `35895d325919`, T1 `7d1e1cbd47ab`, T4 `726b64a3a30a`, T8 `5bced2d937b7`. PR #39 is draft/mergeable; PR #25's broader editor/catalog overlap still needs selective integration, no blanket merge. Actions after the code commit: 13 running, 1 queued (unrelated broad CI fanout); no additional runs requested.
- **UX BLOCKED:** Jayden Pokémon buyer and Tanner hockey collector are *developer-modeled* journeys, not external reviews. No inspected mobile light/dark screenshots, native Node/browser execution, separate reviewer, authenticated staging seller→buyer readback, deployed parity, physical Android or owner acceptance. No worker branches, staging, database, production, or secrets changed.

## NEXT
Run `node --test tests/security/hourly-integration-buyer-readback.test.cjs` once in an isolated checkout, then obtain distinct mobile visual reviewer and manual G staging lead acceptance. Do not merge or deploy automatically.
