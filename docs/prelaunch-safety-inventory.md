# DeckPlay HQ prelaunch release rules — 2026-11-04

**Stage:** Private/very small beta with a handful of voluntary accounts. Public marketplace checkout/payment/shipping not enabled. These rules are TEMPORARY and must be revisited before onboarding unrelated buyers/sellers or handling real transactions.

## KEEP — real safety / real consequences
| Control | Where | Reason |
|---|---|---|
| Account/session isolation, user permission checks, database row-level security, no leaked messages/photos | app, database policies, security tests | Protect even a single beta tester's information |
| Authentication credentials, MFA, production/separate staging database and credentials | Supabase/Cloudflare and staging infrastructure | Never use live accounts as disposable test fixtures |
| Database migration and destructive-operation reviews, backup/restore and rollback planning | database/release tooling | A bad schema or deletion damages real state, regardless of user count |
| Payment/shipping disabled in public beta, no fabricated checkout | app beta limitations | Do not mislead testers into paying or sending private data |
| Exact production target and release commit, protected secret handling, production deploy verification | deploy.yml, scripts/release-preflight.cjs | Prevent accidental deployment of unrelated code |
| CI failure visibility for changed, customer-facing behavior | GitHub tests and relevant focused suites | Catch genuine regressions; do not relabel failures as passing |
| Staging access isolation from public Worker | private-staging.yml, deploy-staging.yml | Prevent staging activity from touching production |

## RELAX NOW — prelaunch-only process overhead
| Control | Old behavior | New behavior |
|---|---|---|
| Every customer-facing PR requires UX ACCEPTANCE fields, two named personas, screenshots and an independent sign-off | Blocks even cosmetic copy/button changes | **No blocking independent UX sign-off in prelaunch**. Keep lightweight inline JS validation under the existing check name |
| Every index.html change installs Playwright and launches mobile/desktop smoke for Favorites | Slow and unrelated for copy tweaks | Run inline syntax, isolated Favorites behavioral regressions and controller wiring checks; use focused browser tests for actual UX behavior changes |
| Repeating owner authorization for the same small hotfix | Multiple conversations and manual handoffs | Owner's explicit scope approval remains valid for the exact small change; no repeated permission ceremony |
| Big full-suite reruns for unrelated fixes | Large test cost and unrelated red results | Choose focused tests by touched functionality, preserve failures and schedule broader checks for releases |
| Serial-18 bureaucracy/parallel audit cycles | Repeated reports and work collisions | Keep single active item and tracker until cleanup; do not require fresh broad audits for already-proved items |

## SCOPE OF THIS CHANGE
This change modifies only the GitHub UX evidence and Favorites check workflows. It **does not** change live code, databases, production deployment authorization, secrets, branch protection rules, or storage. Because workflows operate on future PR events, old queued/failed runs are not rewritten into green results.

## HOTFIX PROCESS WHILE PRELAUNCH
1. Owner identifies a narrow UI copy/style issue and authorizes its exact scope.
2. Developer fixes on isolated branch, runs relevant cheap functional/syntax checks, and links diff. No persona or screenshot paperwork.
3. Merge approved narrow fix and deploy with existing exact-SHA production process.
4. Confirm live public homepage and relevant action; if deployment fails, stop and use existing rollback plan.

## RESTORE BEFORE PUBLIC TRANSACTIONS
Before enabling public buyer/seller access, real payment/checkout, shipping, or storing broader customer information: require independent mobile/user-journey acceptance for risky UI, end-to-end customer flows, incident/rollback evidence, privacy/security review and stronger production release checks. Preserve earlier strict validator in Git history as an available reference.

## Not inspected / NOT changed
GitHub repository branch protection/rulesets and Cloudflare dashboard-side approval settings are outside this source-code inventory. Their actual enforcement must be checked separately; this document does not claim they were disabled.
