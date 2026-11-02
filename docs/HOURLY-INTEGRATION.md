# DeckPlay HQ — hourly integration checkpoint
2026-11-02 09:xx CST · **UX BLOCKED** · `dev/hourly-integration` → [draft PR #39](https://github.com/bam5693/Deckplay-hq/pull/39) → `test/staging-reporting`.

## DONE
- **Sport-change metadata integrity** [86db6e379a4b7aa2ce50a8cb2752c9c45421661f](https://github.com/bam5693/Deckplay-hq/commit/86db6e379a4b7aa2ce50a8cb2752c9c45421661f): selectively integrated PR #25's sports parent-change guard into PR #39's mobile Sell form. Switching Hockey → Football clears obsolete brand/custom brand/product line/year/player and grading company/score/cert; seller sees a warning. Same-sport changes preserve edits; account draft replay and reset preserve their proper state. No T1/T4/T8 branch writes.
- **Focused regression** [0d88da7c40156996163179a8a7c60a59ec6d2d1b](https://github.com/bam5693/Deckplay-hq/commit/0d88da7c40156996163179a8a7c60a59ec6d2d1b): committed `tests/security/hourly-integration-sports-switch.test.cjs` (native Node **not run**). Actual-source V8 execution PASS for eight cleared fields, warning, same-sport preservation, saved-draft replay, subsequent change, reset tracking; **5/5 inline scripts parse**. No broad previously accepted suite intentionally rerun.
- Prior PR #39 custom sports brand/product line, O-Pee-Chee/OPC and One Piece search integrations retained. Source at code/test head `0d88da7c40156996163179a8a7c60a59ec6d2d1b`; staging base `35895d32591903e3bc35717f86ce362847aecd13`; T1 `5054177889921d37da8ef2f5cef9fbc78c92ffa7`; T4 `16fcc933b82dd50aff98ce34602f87d886d14d7c`; T8 PR #36 `e8791b62ca0583e5f3cd4b3042c502ac8fad270b`. PR #39 remains draft/mergeable. Trunk 9 research and PR #37 preserved.

## IN PROGRESS / BLOCKERS
- **UX BLOCKED:** Jayden's buyer readback after sport switch and Tanner's seller create/edit remain synthetic source checks only. Native full-repo Node, mobile light/dark screenshot inspection, keyboard/Cancel/reentry, independent reviewer, authenticated separate-account staging, exact deployed parity and physical Android remain unverified. Owner screenshot atlas is context, not image bytes inspected.
- PR #25 **edit-form** custom brand/product line and sport-change reconciliation still separate; PR #10 T4 conflicts and PR #36/T8 overlap remain separate. Source-only success is not deployed acceptance. No merge/deploy, database/auth/secrets/Cloudflare writes, invitations or spending.

## NEXT
Review **one** T1 edit-form sport/brand/product-line save→buyer readback slice against the latest worker source, preserving current PR #39; execute the committed focused Node regression in an approved checkout when available, then obtain independent mobile + signed staging acceptance through manual G.
