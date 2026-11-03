# Hourly integration — 2026-11-03 08:17 CT

## DONE
- Base staging `8dbfa40ef703e017b49ba37a813ffac429a8265f`. Source `a0bd73b7bd85fc6005bcae6d1cc60a8d3efcdf35`; initial test `25f058001ea02e71e93be86bf23d045b2e916a43`; additional in-flight block regression `8dbcfbb3370775802a4645d47280916a4406140f`.
- Draft PR #52 only. Cold-cache authoritative blocked/error lookup fails closed; a block added while seller ratings load invalidates pending profile render. Four source-extracted Node scenarios committed, **not run** (GitHub DNS unavailable for checkout). Fixed missing `seller_follows` fixture at `28f7555785d2afdeee5e857fab835c2d7c62e697` so the rating-phase race scenario can reach its intended code path; this is a harness repair, not a test pass. No staging/main/production writes, worker branch writes, DB/Auth changes, invites or spending.
- PR #51 already integrated and deployed; no duplicate checks. Four hold refs and Trunk 9 PR #37 untouched.

## IN PROGRESS
- T1.5 **CANDIDATE / UX BLOCKED**. Jayden: blocked seller direct profile must not expose identity or links. Tanner: normal unblocked collector must remain reachable. Current tests cover blocked, failed lookup, cached block and mid-flight block, but **do not prove unblocked positive path or actual browser behavior**.
- Still missing native Node execution, independent signed blocked/unblocked account-switch journeys, mobile light/dark/keyboard, physical Android and protected staging parity. No whole-trunk acceptance.

## NEXT
- Run `node --test tests/security/integration-blocked-profile.test.cjs` at PR #52 head (including fixture correction `28f7555`), fix only demonstrated failures; manual G independently reviews signed blocked/unblocked direct profile before any staging merge.
