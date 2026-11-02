# DeckPlay HQ — hourly Trunk 8 handoff (2026-11-02 Central)

**Lane:** `dev/hourly-trunk8` → draft [PR #38](https://github.com/bam5693/Deckplay-hq/pull/38) against `test/staging-reporting` (inspected baseline `35895d3`). PR #36 beta guidance remains independent; PR #37 research untouched. No merges, deployments, staff actions or production changes.

**DONE — source candidates, NOT staging acceptance:**
- **T8.2:** MFA/role-gated private report snapshot, bounded counts, safe refresh/timeout/error/account-switch behavior; [focused local modeled run 41402993128](https://github.com/bam5693/Deckplay-hq/actions/runs/41402993128).
- **T8.4:** Conflict-aware, reasoned moderation actions, read-only 20-event audit history (SQL candidate **unapplied**), oldest-first bounded appeal triage, stalled-request and uncertain-write safety; [focused local run 41420276843](https://github.com/bam5693/Deckplay-hq/actions/runs/41420276843).
- **T8.5:** Sanitized local incident handoff now independently reports verified report/appeal queue availability and invalidates stale drafts; [focused run 41434160201](https://github.com/bam5693/Deckplay-hq/actions/runs/41434160201) **PASSED** modeled desktop/mobile on previous source.
- **T8.4 NEW:** Five-minute evidence freshness guard prevents a moderator decision based on a long-open report snapshot, even after a slow confirmation or MFA check. Expiration clears stale report details/unsent reasons, disables decisions, and requires an authorized refresh. [Implementation ef46a47](https://github.com/bam5693/Deckplay-hq/commit/ef46a47f445db62ab18b4c96196749941026ff19); [focused regression 528b004](https://github.com/bam5693/Deckplay-hq/commit/528b0041a4b6fd9f1135b63240d565cc3f253e3f); [single-test workflow e3607b9](https://github.com/bam5693/Deckplay-hq/commit/e3607b94d9f00feb3f4b51723b64ec82be443193). Local V8 parse checks **PASSED** for both JS files; [focused CI run 41442167580](https://github.com/bam5693/Deckplay-hq/actions/runs/41442167580) **PASSED** syntax/source checks plus the one changed-journey Playwright scenario on desktop/mobile mocks. No live staff proof.

**BLOCKED / IN PROGRESS:** Independent security/mobile light/dark UX review, PR #38 integration, private staging parity, actual AAL2-authorized staff report/appeal/ticket/reply acceptance, and verified operational recovery. T8.1–T8.6 remain unchecked; PR #36 owns T8.6 guidance.

**NEXT:** Hand PR #38 to independent reviewer for private staging integration. Staff MFA acceptance requires a separately authorized real operator. Do not repeat previously passed suites.
