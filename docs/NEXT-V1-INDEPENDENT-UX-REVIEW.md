# Next V1 release — independent collector UX acceptance

**Status: BLOCKED (independent review not completed).** This plan does not authorize deployment or count scripted browser testing as independent human UX sign-off.

## Before the review
- Use the protected staging website: `https://deckplay-hq-staging.cstivers56.workers.dev`, never live customer accounts or production data.
- Confirm the **deployed staging assets match the exact source commit under review** using the existing private parity workflow. If the staging branch changed during review, record the new SHA and rerun material journeys.
- Arrange one independent human reviewer. Use synthetic listings/photos and dedicated test accounts; do **not** share customer private messages, email addresses, passwords, or production backup materials.
- Review on an actual mobile device if available (Android portrait required), in both light and dark mode. Browser emulation is additional evidence, not a replacement for physical-device review.
- Record only redacted screenshots/notes in an appropriate private review location; avoid exposing tokens, private reports or account details.

## Jayden — TCG player, deckbuilder, gamer and collector
1. Sign in, find Pokémon and One Piece cards by game/set/card number/variant. Confirm exact set choices are obvious rather than duplicated Brand/Set controls.
2. Create an actual single-card seller listing with photo, condition, era/set and card number. Save, reopen and change set/variant; confirm it looks correct to an independent buyer.
3. Browse the marketplace and Wanted Board; locate another person's wanted post, create/edit/delete a disposable wanted post and confirm status reflects correctly.
4. Send a buyer-to-seller message, recover from a failed send, review Inbox after reopening and verify no duplicate send appears.
5. Make, counter or withdraw a safe **synthetic** offer/trade and verify prices, item quantities and statuses are clear without real payments or shipping.

## Tanner — sports collector
1. Find a sports card by sport, brand, product line, year and player. Confirm manufacturers and brands aren't mislabeled as sets.
2. Search with filters/sorting and check condition, photos and actual item identity on listing details.
3. Save an item to Favorites and navigate back to its listing from a relevant alert or saved collection.
4. Verify the seller profile, collection links and ownership/privacy cues are understandable.
5. Try reporting a clearly synthetic problem, reviewing Help/Support and returning to the original screen. Do not use privileged moderation features without real staff authorization.

## Mobile accessibility and security — both personas
- Check main nav, account menus, back-button behavior, modals, form cancel/close styling, responsive buttons, composer text/status contrast and keyboard focus.
- Run the same flows in light and dark modes: all text, labels and modals must remain legible with no invisible action text.
- Open/close a photo viewer, rotate if possible, and use Android system Back. No unexpected lost drafts or stuck overlays.
- Confirm ordinary users cannot see private ticket/moderation data, another account's drafts or privileged controls.

## Release evidence form (only fill with actual results)

- **Candidate:** exact Git commit and asset-tree checksum
- **Reviewer:** independently named person (not an AI bot or the developer)
- **Devices:** make/model, OS, browser and whether physical
- **Light/dark:** screenshot or private redacted recording evidence for each
- **Jayden/Tanner:** completed steps and issues with severity and repro paths
- **Findings:** must-fix blocker count, owner, fix PR and retest result
- **UX status:** BLOCKED until personally reviewed and accepted
- **Evidence link:** private, authorized link not containing customer secrets

**Automatic signed buyer/seller staging acceptance already passed:** https://github.com/bam5693/Deckplay-hq/actions/runs/41776739821 — this is functional acceptance, not the independent human UX review above.

**Release remains blocked** until independent UX evidence, source parity, separate hosted Auth/Storage service recovery or a new owner-authorized scope-specific waiver, and full-bundle owner approval are recorded. Production stays unchanged.
