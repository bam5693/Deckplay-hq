# DeckPlay HQ — hourly integration checkpoint
Updated 2026-11-02 06:15 CST. **UX BLOCKED**. `dev/hourly-integration` → [draft PR #39](https://github.com/bam5693/Deckplay-hq/pull/39) → `test/staging-reporting`.

## DONE
- **One Piece release-code buyer discovery** [47aaba1190e31cb26ceb5986e9d1855565fefb33](https://github.com/bam5693/Deckplay-hq/commit/47aaba1190e31cb26ceb5986e9d1855565fefb33): selectively reconciled T1 PR #25's OP/EB/ST/PRB release aliases with PR #39's OPC/O-Pee-Chee hockey alias in the *same* marketplace search normalizer. Search OP17 / OP-17, OP17-093 / OP-17-093, EB05 / EB-05, ST31 / ST-31 and PRB02 / PRB-02 now agrees; OPC and OP17 remain distinct. Superseded edited set metadata remains excluded from buyer search.
- **Regression** [ee78cdd63deb2ccb7684ecaeecb9e309a864e2a6](https://github.com/bam5693/Deckplay-hq/commit/ee78cdd63deb2ccb7684ecaeecb9e309a864e2a6): expanded `tests/security/hourly-integration-opc-alias.test.cjs`. Actual committed-source V8 **14/14 PASS** including latest edited description, old-set exclusion, OPC noncollision and buyer wiring. Native Node **2/2 PASS** for isolated exact helper copied from source blob `74a90f2186da`; **full committed Node test against repository NOT run** (checkout unavailable). No browser/DB operations.
- Prior PR #32 mobile Sell work, PR #25 buyer metadata readback, PR #30 hockey brand options retained. Trunk 9 research and PR #37 preserved; T1/T4/T8 branches untouched.

## IN PROGRESS / BLOCKERS
- Preflight staging `35895d325919`, T1 PR #25 `b7cb95a88941`, T4 PR #10 `88a6cb202523`; Actions queued/in-progress **0/0** at preflight. PR #39 draft and mergeable; staging deployment parity **NOT VERIFIED**.
- **UX BLOCKED** — Jayden TCG buyer: alias search source checks pass, but mobile light/dark, keyboard, empty/offline, authenticated different-account readback and exact seller edit→buyer result are not browser-proven. Tanner sports seller: OPC alias source checks pass, but mobile picker/Cancel/reentry and independent visual review are absent. Persona critique is internal, **not independent review**. Screenshot atlas is descriptive context, image bytes not inspected.
- T1 custom-brand/product-line editing and draft catalog restoration remain separate; T4 conflicts and T8 support work excluded. No staging/main/production writes, merges, deploys, Auth/DB/secrets, invites or spending.

## NEXT
In an authorized isolated PR #39 checkout, run `node --test tests/security/hourly-integration-opc-alias.test.cjs` once against the **whole committed index.html**. Then a distinct reviewer inspects mobile Sell + buyer OPC/OP17 search in both themes; manual G decides staging integration and signed seller→buyer/deployment-parity acceptance.
