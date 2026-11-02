# DeckPlay HQ — hourly Trunk 8 handoff (2026-11-02)

**Lane:** `dev/hourly-trunk8` → draft [PR #38](https://github.com/bam5693/Deckplay-hq/pull/38) into `test/staging-reporting`. PR #36 beta guide and PR #37 research are separate. No merges, staging/production deployments, or real-account writes.

**DONE — T8.2 unattended private report expiry:** [Code 4171364](https://github.com/bam5693/Deckplay-hq/commit/41713643872904954774bf682aa8f4585ba27744) now removes private report cards, review drafts and action controls five minutes after a verified queue snapshot, even if staff leave the tab visible and never click an action. Expiration invalidates incident handoffs; refresh requires fresh staff access. A pending decision retains its bounded outcome handling before idle cleanup. [Focused test b4850a3](https://github.com/bam5693/Deckplay-hq/commit/b4850a3148f5a657a888e8f484b2e8658d41c0b0), [single-scenario workflow e5aff6c](https://github.com/bam5693/Deckplay-hq/commit/e5aff6c11e6d55c41a3ee537e7c3b97274cd13f0): **PASS** cheap JS/HTML/SQL preflight and desktop/mobile-emulated Playwright in [run 41544916455](https://github.com/bam5693/Deckplay-hq/actions/runs/41544916455). Synthetic moderator RPCs only; no live MFA/staging proof.

**PRESERVED:** Prior T8.2 authorized queue/health/count-expiry safeguards, T8.4 review/audit conflict recovery, T8.5 decision and incident-handoff safety, and previously accepted V1 evidence. No full V1 suite was requested.

**CANDIDATE / BLOCKED:** T8.1–T8.6 remain unchecked at staging acceptance. Independent mobile light/dark security/UX review, protected staging integration and exact asset parity, actual AAL2 staff support/report/appeal acceptance, recovery proof and explicit owner production approval remain outstanding.

**NEXT:** Integration lead independently reviews PR #38's five-minute idle privacy behavior and prior T8 changes, then coordinates private staging parity and real AAL2 staff acceptance. No merge/deploy from this lane.
