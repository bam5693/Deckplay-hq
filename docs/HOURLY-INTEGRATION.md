# DeckPlay HQ — hourly integration checkpoint
Updated 2026-11-02 05:18 CST. **UX BLOCKED**. `dev/hourly-integration` → [draft PR #39](https://github.com/bam5693/Deckplay-hq/pull/39) → `test/staging-reporting`.

## DONE
- **OPC buyer-discovery repair [43434294](https://github.com/bam5693/Deckplay-hq/commit/43434294cbff48f3810d5415276dc40bb392d24c):** global marketplace search and sports brand filter now treat `OPC`, `O-Pee-Chee`, and `O Pee Chee` as the same hockey brand. Uses current seller-edited classification, not superseded Fleer; OP17 and other brands remain distinct. No database changes.
- **Focused Node regression [8e620b9](https://github.com/bam5693/Deckplay-hq/commit/8e620b94a9545a96f9336ed28fdb92c916d44e51), corrected [7c37053](https://github.com/bam5693/Deckplay-hq/commit/7c37053e74ca44ec79d6207cf28e26a1724a33be):** three cases for buyer search, filter and noncollision. **12/12 actual-source V8 checks passed**, including syntax and real multiline fixture. **Native Node/Playwright NOT executed** (no local GitHub checkout); no customer/device acceptance claimed.
- Earlier PR #32 mobile Sell repairs, PR #25 latest-edited buyer readback, and six PR #25/#30 sports brand choices retained. Trunk 9 research and PR #37 preserved.

## IN PROGRESS / BLOCKERS
- Staging HEAD `35895d325919`, T1 `6ef76a786a77`, T4 `d4575b0956b6` at preflight; PR #39 draft, mergeable. 7 Actions in progress and 8 queued after `index.html` update; no manual runs requested, no conflicting shared staging writes initiated.
- **UX BLOCKED:** independent mobile light/dark/keyboard/cancel/reentry review, authenticated seller→buyer and wrong-account checks, deployed parity, physical Android and separate reviewer missing. Jayden/Tanner source walkthroughs are modeled, not independent reviewers. Screenshot atlas not personally inspected.
- T1 custom sports brand/product-line editing remains separate. T4 PR #10 conflicts; T8-owned support work untouched. No merge, deployment, Auth/DB/secret, paid or production operation.

## NEXT
In a genuine isolated PR #39 checkout run `node --test tests/security/hourly-integration-opc-alias.test.cjs` once; then hand mobile Sell + OPC buyer search to an independent reviewer and manual G integration lead. No auto-merge or deploy.
