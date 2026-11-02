# DeckPlay HQ — hourly integration checkpoint
Updated 2026-11-02 00:15 CST. **UX BLOCKED** for release. Branch `dev/hourly-integration` → [draft PR #39](https://github.com/bam5693/Deckplay-hq/pull/39) → `test/staging-reporting`.

## DONE
- Preserved PR #32 mobile Sell corrections and selective T1 seller-edit→buyer-readback integration `de84628`; T9 research PR #37 untouched.
- **New buyer detail fix:** [bef5d452](https://github.com/bam5693/Deckplay-hq/commit/bef5d452db511e32d9e835e5f7df172caf7ecedb) normalizes CRLF before formatting seller disclosures. A saved O-Pee-Chee listing no longer shows raw `[Listing contents]` / `[Listing classification]` labels to buyers when line endings are CRLF. No schema or worker changes.
- **Regression:** [9800e267](https://github.com/bam5693/Deckplay-hq/commit/9800e2672aeeede29dd9bd086a741a42159c587d) corrected test fixture escapes. Executed **6/6** committed Node-style test cases in V8 with Node modules mocked, against fetched integration source; 4/4 separate LF/CRLF/plain/edited-description source checks passed. Test/source syntax passed. **Native Node runner and browser NOT run.**

## IN PROGRESS / BLOCKERS
- Heads inspected: staging `35895d325919`, T1 `bc5736afebd7`, T4 `c0f40aec5087`, T8 `b3fd0b4470d9`. Actions queued/in-progress: **0/0 at preflight**. PR #39 remains draft; T1 PR #25 has broader divergent editor/catalog changes; no blanket merge or T8 support overlap.
- Jayden: latest Pokémon set and Switch 2 platform must be discoverable. Tanner: corrected O-Pee-Chee listing must retain notes and readable buyer details. These are developer-authored source critiques, **not independent browser reviewers**.
- **UX BLOCKED:** no inspected mobile light/dark screenshots, separate reviewer, authenticated seller→buyer staging readback, deployment parity, physical Android or owner acceptance. No merges/deployments/production changes.

## NEXT
Run `node --test tests/security/hourly-integration-buyer-readback.test.cjs` once in an isolated checkout, then request distinct mobile visual reviewer and manual G staging lead acceptance.
