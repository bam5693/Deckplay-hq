# DeckPlay HQ — hourly integration checkpoint
2026-11-02 · **UX BLOCKED** · `dev/hourly-integration` → [draft PR #39](https://github.com/bam5693/Deckplay-hq/pull/39) → `test/staging-reporting`.

## DONE
- **TCG release-switch seller-edit repair** [ed9645b6a2078eb9626b81a115b453a221fd7454](https://github.com/bam5693/Deckplay-hq/commit/ed9645b6a2078eb9626b81a115b453a221fd7454): integrate T1 set/era stale-identity safety on own branch only. Changing Pokémon set/era or a restored custom release now clears old card number, rarity, printing and PSA certification; deliberate known selection clears an old custom override. Same set retains identity, language remains unchanged; game-switch repair retained. Seller sees a recheck warning. T1 branch untouched.
- **Regression:** `tests/security/hourly-integration-tcg-set-switch.test.cjs` committed in same SHA. **8/8 source-backed V8 compatibility cases PASS** against committed source; source and test syntax PASS. **Native Node/Playwright NOT executed**; no signed or deployed claim.
- Earlier PR #39 mobile Sell, OPC/One Piece search, sports brand, hardware, Other type and TCG game-switch fixes preserved. Trunk 9 findings and PR #37 preserved. Staging base `35895d32591903e3bc35717f86ce362847aecd13`; T1/T4/T8 handoffs and changed T1 editor patch inspected. No active Actions at preflight.

## IN PROGRESS / BLOCKERS
- **UX BLOCKED:** Jayden source-checked buyer exact set/card identity; Tanner source-checked seller release changes, same-set reentry and warning. These are **persona critiques, not independent reviewers**. Real seller edit → buyer filter/details, mobile light/dark and keyboard/Cancel, offline/timeout, account isolation, authenticated staging, independent review, deployed asset parity and physical Android remain unverified.
- No staging/main merges, shared staging deploys/tests, worker-branch writes, DB/Auth/secrets/Cloudflare changes, invitations or spending.

## NEXT
Run **only** `node --test tests/security/hourly-integration-tcg-set-switch.test.cjs` on PR #39 checkout, then obtain independent mobile light/dark seller edit → buyer readback review. Manual G owns staging integration and owner approves production release.
