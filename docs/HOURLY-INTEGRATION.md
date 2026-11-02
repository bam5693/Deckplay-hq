# DeckPlay HQ — hourly integration checkpoint
2026-11-02 16:15 CST · **UX BLOCKED** · `dev/hourly-integration` → draft [PR #39](https://github.com/bam5693/Deckplay-hq/pull/39) → `test/staging-reporting`.

## DONE
- **Seller edit classification cleanup** integrated from current T1 source, without writing `dev/hourly-trunk1`: [code 7f1b9c8](https://github.com/bam5693/Deckplay-hq/commit/7f1b9c8cd219160e9888d07e13c718553c2dd3ae). Reopening repeatedly edited listings no longer exposes stale generated classification in seller prose; editing notes keeps only the newest public classification and quantity disclosure, while preserving intentional seller notes.
- **Regression** [6fc0b73](https://github.com/bam5693/Deckplay-hq/commit/6fc0b73ff5af9c387d3d84fb57d4e750a483f57b): `tests/security/hourly-integration-metadata-cleanup.test.cjs`. Five actual-helper V8 source scenarios PASS, full classification script syntax PASS; old one-block strip reproduced leaked stale classification. **Native Node / browser NOT run**.
- Existing PR #39 mobile Sell, hardware, sports/TCG, sealed and OPC work retained. Trunk 9 research and PR #37 untouched. Staging head `35895d32591903e3bc35717f86ce362847aecd13`; T1 `c1b0cc5a9e61d61fe1c2792b2427da3b60b5189a`, T4 `ab6f3080cbc5dba5b1ebbb3bf0731cb6eea7ae2c`, T8 `b6561bea72ecb53d2c902c07d07111a540ee16fa`. Preflight Actions 0/0; after source commits 18 running / 9 queued (unrelated CI fanout; no shared staging action requested).

## IN PROGRESS / BLOCKERS
- **UX BLOCKED:** Tanner seller critique: repeated edits must not display conflicting set/sports data or discard deliberate prose. Jayden buyer critique: latest set/printing must win; buyer readback still unverified. These are source-based persona reviews, **not independent humans/bots**.
- Still required: focused native Node execution, independent mobile light/dark + keyboard/Cancel/reentry, actual authenticated seller edit→buyer readback, empty/offline/timeout/account isolation, served staging parity, separate reviewer and physical Android.
- PR #39 stays draft for manual G; no merges, staging/production deployment, shared DB/Auth/secret/Cloudflare changes, worker writes, invites or spending.

## NEXT
Run `node --test tests/security/hourly-integration-metadata-cleanup.test.cjs` on an exact PR #39 checkout, then independently inspect mobile seller edit→buyer latest-classification readback before manual staging integration.
