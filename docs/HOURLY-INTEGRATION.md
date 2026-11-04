# Hourly integration — 2026-11-04 07:18 CST

## DONE
- Current staging base `d0bd2a963bdf4a1784e50c1199c58ecc994a70d7`; isolated integration branch `dev/integration-favorite-timeout-20261104`.
- Ported only `favorite-actions.js` from Trunk 4 blob `dc2d08ff04f8537cc600a14b18b9faf02843ca96` in commit `e005cb90e728d1b06610e89e74b7001baaaf3f33`. Uncertain network writes require a scoped server status read before another mutation; offline and blocked-seller guards included. No T4 worker branch writes.
- Added focused Node regression `tests/security/integration-favorite-timeout.test.cjs` in commit `72f61886ebc687a95791018f30b214d4bc97083f`. Four cases: timeout readback, malformed verification, offline, account switch.
- One V8 mock execution of the actual Trunk 4 handler PASS: one timed-out write, one verification read, no duplicate write; **not native Node/CI/browser**.

## IN PROGRESS / BLOCKERS
- CANDIDATE / UX BLOCKED. Need native Node execution of four committed cases and independent review. Existing staged `loadSavedListings` does not use T4's `pendingDesired/reconcile` hooks; check whether an in-flight Saved refresh can repaint a stale heart before considering integration. Jayden buyer and Tanner seller source critique only, not independent reviewers.
- No signed staging buyer/seller evidence, physical Android, mobile light/dark screenshots, served parity or deployment. No DB/auth/production changes.

## NEXT
- Run `node --test tests/security/integration-favorite-timeout.test.cjs` at candidate head, then inspect saved-refresh race before manual G considers staging merge. Do not merge worker PR #10 wholesale. Preserve Trunk 9 PR #37 and immutable hold refs.
