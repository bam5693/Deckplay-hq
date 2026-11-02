# DeckPlay HQ — acceptance-first integration checkpoint
2026-11-02 17:32 CST · **T1.4 CANDIDATE / UX BLOCKED** · draft PR #45 → `test/staging-reporting`.

## DONE
- Reconciled current staging `652157009d1d9a5458c4949f846e9583926a00e1` against merged PR #39 and seller decklist safety correction PR #40: `listing-editor-classification.js` and its 7-case regression are **byte-identical** on staging and the old integration branch. No re-merge needed. T1.1/T1.2 remain accepted.
- Independent Jayden buyer review reproduced a **real source defect**: metadata-only seller edits removed a previously published decklist from buyer search/details, despite seller-side PR #40 preserving it. Reused isolated source repair `47dbd7d23bd8123fd21de2bf705aa0bc28663ff6` (preserve legacy list unless latest classification explicitly replaces it).
- `56f929d6597e77450689fd3b79689a32004e9c60` renders preserved `[Complete Deck]` as readable **Complete deck** on buyer details. `74ff3259b1bd4890ad721e3cfefad7267f8a3b23` and `dfd6cc3837fe76ef3a92bfb295255d763aba9b30` lock preservation/replacement and display in the existing buyer regression.
- **Executed:** actual-source V8 reproduction before fix (decklist missing); V8 after-fix checks (old cards retained on metadata-only edit; explicit new list replaces old; seller notes retained; heading readable; buyer details wiring); test file syntax parsed. **Native Node confirmed:** [PR #45 automatic preflight 41546038675](https://github.com/bam5693/Deckplay-hq/actions/runs/41546038675) passed 161/161 security tests (0 failed), including new buyer cases #36/#37; browser job skipped because PR remains draft.

## IN PROGRESS / BLOCKERS
- Draft [PR #45](https://github.com/bam5693/Deckplay-hq/pull/45) is review only. T1.4 remains **[ ]**: current private deployed asset parity, authenticated seller edit → distinct buyer readback, mobile light/dark, keyboard/Cancel/reentry, account isolation, independent visual reviewer and physical Android not observed. Persona critique is source-based, not independent humans.
- PR #43 separately proposes T1.3 signed staging acceptance; do not duplicate it or change credential-bearing workflows. T1/T4/T8 worker branches untouched. PR #37 and Trunk 9 research preserved.

## NEXT
Automatic security preflight passed at exact code head; **do not request broad reruns**. Manual G should review the two buyer decklist scenarios and coordinate protected staging deploy/parity + one authorized signed seller→buyer readback before marking T1.4 accepted. No worker merge/deploy.
