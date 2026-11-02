# DeckPlay HQ — hourly Trunk 8 handoff (2026-11-02)

**Lane:** `dev/hourly-trunk8` → draft PR #38 into `test/staging-reporting`. PR #36 beta guide and PR #37 research are independent. No shared staging, production, accounts, privileges or secrets touched.

**DONE (isolated candidates):** T8.2 moderator/AAL2-gated reports, appeals and RLS-scoped support health, timeout/retry and authorization-loss scrub; T8.4 decision/audit safety and freshness; T8.5 sanitized incident handoffs with expiry. Earlier synthetic checks: [T8.2](https://github.com/bam5693/Deckplay-hq/actions/runs/41467564208), [T8.4](https://github.com/bam5693/Deckplay-hq/actions/runs/41442167580), [T8.5](https://github.com/bam5693/Deckplay-hq/actions/runs/41471769822).

**NEW T8.2 — non-atomic support counts:** Separate RLS-scoped HEAD queries can disagree while tickets change; a safety count above the overall unresolved total would mislead staff. UI now suppresses both numbers, gives a retryable discrepancy message and never treats the result as verified health; on success it explicitly labels counts as independent point-in-time observations. New focused Playwright test models contradictory totals, recovery, handoff invalidation and sign-out scrub on desktop/mobile. **Source/static V8 syntax and focused local desktop/mobile Playwright PASSED** in [run 41481274689](https://github.com/bam5693/Deckplay-hq/actions/runs/41481274689) (2 emulated projects, synthetic data only; not a live staff session).

**BLOCKED:** Independent UX/security review, protected staging integration/asset parity, actual AAL2 staff ticket/appeal/decision acceptance, operational recovery proof and owner release approval. All T8.1–T8.6 remain unaccepted on staging scoreboard.

**NEXT:** Have a separate reviewer inspect PR #38 for operator clarity/authorization and the integration lead plan real MFA staff acceptance. Do not repeat previously passed suites. No deploy or merge from this lane.
