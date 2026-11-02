# DeckPlay HQ — hourly integration checkpoint
2026-11-02 · **UX BLOCKED** · `dev/hourly-integration` → [draft PR #39](https://github.com/bam5693/Deckplay-hq/pull/39) → `test/staging-reporting`.

## DONE
- **TCG edit game-switch repair** [44c7b162caa9440838176635748e48d600c4c243](https://github.com/bam5693/Deckplay-hq/commit/44c7b162caa9440838176635748e48d600c4c243): reproduced Pokémon → One Piece retaining Pokémon card number, SIR printing and PSA certification; changing TCG game now clears prior card/set/sports/grade identity and warns seller. Same-game selection and reopening a saved row preserve its data. Adapted the relevant T1 candidate on the integration branch only.
- **Focused regression** [20712c4a827ebee2f59c29e34fd9e0030691ff7e](https://github.com/bam5693/Deckplay-hq/commit/20712c4a827ebee2f59c29e34fd9e0030691ff7e): **4/4 V8 source-backed synthetic assertions PASS** (cross-game identity, unchanged game, edit re-entry, sports → One Piece). Native Node/Playwright **not executed**; no browser, real buyer, or device acceptance claimed.
- Earlier PR #39 mobile Sell, OPC/One Piece search, sports-brand, hardware-category and Other-type edits retained (latest preceding checkpoint [4bc5a55](https://github.com/bam5693/Deckplay-hq/commit/4bc5a5583c7417b71c3c7fd1cbbadc27acd63a22)). T1.1/T1.2 accepted evidence not rerun. Trunk 9 findings and PR #37 preserved.
- Source preflight: staging `35895d32591903e3bc35717f86ce362847aecd13`; PR #39 head `20712c4a827ebee2f59c29e34fd9e0030691ff7e` before this checkpoint, 75 ahead / 0 behind staging, draft mergeable. T1/T4/T8 branch comparisons read; only own branch modified. At last Actions check 8 in progress / 5 queued, all shown on integration branch and unrelated Inbox workflows, no shared staging deployment.

## IN PROGRESS / BLOCKERS
- **UX BLOCKED:** Jayden's buyer card search/readback and Tanner's seller change/reopen are source-simulated, not independent reviewers. Need Android-size light/dark, keyboard, Cancel/reentry, offline/timeout, account isolation, authenticated seller save → buyer details, separate reviewer, exact staging asset parity and physical Android owner review.
- No staging/main merges, worker writes, deploys, DB/Auth/Cloudflare/secrets changes, invitations or spending.

## NEXT
Execute **only** `node --test tests/security/hourly-integration-tcg-game-switch.test.cjs` on a PR #39 checkout, then request independent mobile light/dark seller-edit → buyer-readback review. Manual G owns staging integration and owner production approval.
