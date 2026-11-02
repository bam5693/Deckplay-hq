# DeckPlay HQ — Trunk 8 hourly handoff (2026-11-02)

**Lane:** `dev/hourly-trunk8` → draft PR #38 into `test/staging-reporting`. PR #36 beta guide and PR #37 research remain separate. No merge/deploy/live staff action.

**DONE — code candidates only:** T8.2 MFA/role-gated private moderation, appeals and exact RLS-scoped support counts, with bounded/timeout/empty/error/account-switch states. T8.4 conflict-aware reasoned review, 20 oldest active appeals, uncertain-write protection, five-minute evidence freshness and read-only audit SQL candidate (unapplied). T8.5 sanitized local incident handoff with independently reported queue/appeal/support health. Earlier synthetic evidence: [T8.2](https://github.com/bam5693/Deckplay-hq/actions/runs/41444410787), [T8.4](https://github.com/bam5693/Deckplay-hq/actions/runs/41442167580), [T8.5](https://github.com/bam5693/Deckplay-hq/actions/runs/41455411632).

**NEW T8.2 — staff permission revocation during support health count:** Previously a Supabase count query's `42501` error was wrapped as generic unavailable, leaving previously displayed private report evidence on screen. The support count reader now propagates server authorization failures to the existing fail-closed handler, scrubbing all moderator panels and data. Ordinary count/network failures remain retryable without fabricated zeros. One focused desktop/mobile synthetic regression and cheap syntax preflight **PASSED** in [run 41467564208](https://github.com/bam5693/Deckplay-hq/actions/runs/41467564208), source [63e16fa](https://github.com/bam5693/Deckplay-hq/commit/63e16fa1ae89aa02459be41981f5ef4df6e6410d). No actual staff account used.

**BLOCKED / IN PROGRESS:** Independent UX/security review, protected staging integration/source parity, actual MFA AAL2 staff report/support/appeal/reply acceptance, operational recovery proof, owner release approval. All T8 scoreboard items remain unchecked. PR #36 independently owns invitation guide.

**NEXT:** Independent PR #38 review, then authorized protected staging integration and real MFA staff acceptance. Do not rerun previously accepted full suites or deploy from this branch.
