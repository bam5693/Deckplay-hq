# DeckPlay HQ — hourly Trunk 8 handoff (2026-11-02)

**Lane:** `dev/hourly-trunk8` → draft PR #38 into `test/staging-reporting`. PR #36 beta help and PR #37 research remain independent. No shared branch, staging, production or real-account changes.

**DONE — T8.5 handoff-copy authorization:** A previously prepared local incident handoff was copyable without rechecking staff MFA/role. [Code 9397c3b](https://github.com/bam5693/Deckplay-hq/commit/9397c3b8c09b00d5677018de1442bd3fece1ec96) now revalidates the same user, AAL2 and server moderator role immediately before clipboard access, with a 12-second deadline, post-check snapshot freshness check, safe denial/scrub and no clipboard fallback unless verification succeeded. [Focused regression 3f4353e](https://github.com/bam5693/Deckplay-hq/commit/3f4353eec19305e8ad1c746390f890e0b26d97b4) checks successful copy and role revocation after preparation without copying. [Local-only CI 41516343124](https://github.com/bam5693/Deckplay-hq/actions/runs/41516343124) **PASS**: JS/SQL/HTML preflight and one focused Playwright scenario on desktop/mobile emulation. **Synthetic staff only**.

**PRESERVED:** Earlier T8.2 RLS-scoped reports/appeals/support health, T8.4 moderation audit/freshness controls, T8.5 expiring sanitized incident handoffs and uncertain-write fail-closed behavior ([prior focused CI 41499901627](https://github.com/bam5693/Deckplay-hq/actions/runs/41499901627)). Do not repeat accepted unrelated suites.

**CANDIDATE, NOT ACCEPTED:** All T8.1–T8.6 remain unchecked in staging scoreboard. **BLOCKED:** independent security/mobile light-dark review, protected staging integration and asset parity, actual MFA-authorized staff moderation/support/appeal acceptance, operational restore proof, owner production release approval.

**NEXT:** Separate reviewer checks incident-copy UX and PR #38; integration lead plans protected staging plus real authorized AAL2 staff acceptance. No merge/deploy from this branch.
