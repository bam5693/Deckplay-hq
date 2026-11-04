# DeckPlay HQ — one-step approved promotion

Status: activation requires independent review and merge of PR #107 to main.

A single GitHub Actions dispatch named **One-step approved release promotion** carries an already reviewed and green PR through its approved target deployment and verification. It does **not** create features or replace the independent reviewer.

1. Review the PR and its exact latest commit. Require a distinct GitHub APPROVED review recorded on that commit and the PR's UX ACCEPTANCE evidence where appropriate. All relevant CI checks must complete successfully; no skipped or failed jobs can be silently treated as passing.
2. On GitHub Actions, open **One-step approved release promotion**, select **Run workflow** on main, enter lane (staging or hotfix), PR number and the full current reviewed head SHA. This is the one owner-authorized launch.
3. **staging**: PR must target test/staging-reporting, exclude sensitive deployment/credential/migration changes, and have independently passed checks. The workflow merges the reviewed SHA, dispatches existing separate staging deployment, waits for success and then runs existing deployed-asset parity verification. Staging is not production.
4. **hotfix**: PR must target main and contain only narrow static homepage/CSS and the candidate's explicit release/gates.json approval pin. The workflow validates the candidate's production asset tree, previous rollback/compatibility safeguards, independent review, and all CI, then merges exact head, dispatches existing pinned-SHA deploy.yml, waits for success and compares live homepage bytes to the reviewed release build. It cannot approve its own changes, reset databases or introduce scripts.
5. On failure, stop; preserve GitHub evidence and investigate. Never label a failed release as deployed. If merge succeeded but deployment failed, examine the prior Worker version and follow the established rollback plan. No automatic rollback of database state is implied.

**Serial-18 rule:** This launcher does not authorize parallel issue development. Only the owner-authorized active item can be promoted by the staging lane while the 18-entry queue is frozen. Its reviewer and existing owner instructions remain authoritative.

**Production hotfix #106:** Currently blocked by missing independent UX acceptance and failing Favorites wiring regression; release/gates.json also has not pinned its new homepage asset. Do not dispatch this hotfix until all three issues are genuinely resolved.

The launcher intentionally does not fire on every green pull request: that could deploy unintended code. The exact-SHA dispatch is the sole explicit owner release command, and the remaining merge/deploy/verify sequence is automated.
