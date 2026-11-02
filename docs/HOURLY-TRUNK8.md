# DeckPlay HQ — hourly Trunk 8 handoff (2026-11-02 Central)

**Lane:** `dev/hourly-trunk8` → draft [PR #38](https://github.com/bam5693/Deckplay-hq/pull/38) into `test/staging-reporting` (baseline `35895d3`). PR #36 beta guide and PR #37 research remain independent. No merge, deployment, shared staging action, staff action or production change.

**DONE — isolated code candidates, not live acceptance:**
- **T8.2:** Private Command Center has MFA/role-gated report snapshots, bounded report queue, safe loading/error/timeout/account-switch behavior; earlier modeled [run 41402993128](https://github.com/bam5693/Deckplay-hq/actions/runs/41402993128).
- **T8.4:** Conflict-aware reasoned decisions, read-only review history (SQL candidate unapplied), oldest-first 20-appeal triage, uncertain-write/timeout safeguards and five-minute evidence freshness; latest modeled [run 41442167580](https://github.com/bam5693/Deckplay-hq/actions/runs/41442167580).
- **T8.5:** Sanitized local incident handoff distinguishes report and appeal health; modeled [run 41434160201](https://github.com/bam5693/Deckplay-hq/actions/runs/41434160201).
- **T8.2 NEW:** Command Center now shows live **RLS-scoped exact unresolved support and safety counts**, independent of moderation/appeal availability, only after current staff AAL2/role verification. No ticket body, subject, owner ID or fabricated analytics. Explicit loading/unavailable/timeout, stale-response and sign-out clearing, desktop/mobile dark-mode styling. Source [2536895](https://github.com/bam5693/Deckplay-hq/commit/2536895ab836493d6c3b6746f819416acbd7074e), UI [183ba17](https://github.com/bam5693/Deckplay-hq/commit/183ba17d921996f6ccc831fd6e31bc051d24399b), focused mocked regression [984c706](https://github.com/bam5693/Deckplay-hq/commit/984c706ee925707b81b931488aa52edd8f65c7b7). Local JS parse and required-control preflight **passed**. [Focused CI 41444410787](https://github.com/bam5693/Deckplay-hq/actions/runs/41444410787) **PASSED** cheap preflight plus one focused Playwright scenario in desktop and mobile emulation (mocked counts, error and sign-out race); no real staff or staging proof.

**BLOCKED / IN PROGRESS:** Independent UX/security review, PR #38 integration, protected staging parity, real AAL2 staff support/report/appeal/reply acceptance, operational recovery proof. T8.1–T8.6 remain unchecked; PR #36 separately owns beta invitation guidance.

**NEXT:** Request independent review of PR #38 for private staging integration. Actual staff MFA and owner approval are separate gates; do not repeat accepted suites.
