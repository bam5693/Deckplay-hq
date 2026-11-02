# DeckPlay HQ — hourly Trunk 8 handoff (2026-11-02)

**Lane:** `dev/hourly-trunk8` → draft PR #38 into `test/staging-reporting`. PR #36 beta-guide and PR #37 research remain separate. No shared branch, staging, production or real-account changes.

**DONE — T8.2 stale support counts:** [Code 092f4a1](https://github.com/bam5693/Deckplay-hq/commit/092f4a15aa45fe67d447e5b7ccb606d30ed22a0d) now hides unresolved and safety queue counts five minutes after the last successful read, marks the snapshot stale and invalidates any previously prepared incident handoff. Account switch, refresh and tab hiding cancel the timer. **Focused local V8 synthetic PASS:** JS syntax preflight; simulated verified staff loaded RLS-shaped 5/2 counts, then simulated expiry cleared both and disabled an existing handoff. No Playwright, deployed staging, real staff or MFA acceptance claimed.

**PRESERVED:** Earlier T8.2 reports/appeals/support queue authorization and error handling, T8.4 moderation evidence/audit safety, T8.5 safe incident handoff with per-copy MFA/role recheck ([prior local focused CI 41516343124](https://github.com/bam5693/Deckplay-hq/actions/runs/41516343124)). Do not rerun unaffected suites.

**CANDIDATE, NOT ACCEPTED:** T8.1–T8.6 remain unchecked on staging. **BLOCKED:** independent mobile/light-dark and security review, reviewed protected staging integration/asset parity, actual AAL2-authorized staff moderation/support/appeal acceptance, operational restore proof and explicit owner production release approval.

**NEXT:** Independent reviewer checks T8.2 five-minute expiry/copy behavior in mobile light/dark; integration lead decides PR #38 protected staging acceptance and real authorized AAL2 proof. Do not merge/deploy from this lane.
