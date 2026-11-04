# Hourly integration — Favorites timeout recovery (#94), 2026-11-04

## DONE
- Source base: staging `a9d74f3da159b3fff8ddd0b63a6e99f970d0da4d`; integration branch `dev/integration-favorite-timeout-20261104`.
- Prior Favorites handler `favorite-actions.js` blob `dc2d08ff04f8537cc600a14b18b9faf02843ca96` preserves uncertain-write read-before-next-write, offline/blocked seller guards and account scope. Prior exact-head native Node suite 254/254 PASS: run 41838676132 (not rerun).
- Fixed the concrete same-account Saved refresh race in `index.html`: after successful server snapshot and generation guard, overlay `pendingDesired()` for matching account+epoch before `render()`; no extra database mutation. Source commit `30e49ddce62ac5859a5741f111e4e18b78581da9`, blob `9e21bc5e87438759742e4e67f73a8f82ccd2f04f`.
- Added five focused native Node cases in `tests/security/integration-saved-refresh-race.test.cjs` (pending save, pending remove, account switch, failed refresh, invalidated pre-toggle response). Test fixture corrected at `a7eb5a6718a86079779196544503a9bf929f30bb`. One isolated V8 execution of the real remote loader passed pending-save overlay; NOT native Node or signed staging.

## IN PROGRESS / BLOCKERS
- CANDIDATE / REVIEW-EVIDENCE BLOCKED: new focused Node test execution and independent T4 reviewer mobile light/dark buyer Saved filter + heart, timeout and account switch; then manual G protected staging acceptance. Browser/deployment/physical Android and production not claimed.
- Branch diverges from current staging; manual G must extract only this reviewed Favorites slice, not merge divergent history.

## NEXT
- Check exact-head targeted CI for new race cases, correct demonstrated defects only, then request T4 independent review and hand off narrow extraction to manual G. No automated merge/deploy; preserve Trunk 9 #37 and immutable holds.
