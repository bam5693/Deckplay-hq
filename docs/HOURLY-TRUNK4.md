# DeckPlay HQ — Trunk 4 checkpoint (2026-11-03)

## DONE
- Profile > Wanted Delete owner action introduced at `df0bff1027c06b2393f0cef09b9ed05bd4f35103`. Source review found an actual rendering blocker: the Wanted profile query omitted `user_id` while the new owner-only card filter required it. Fixed the query projection in `3bf134f7552014f4c3728ccdb15ad6791274a704`; owner cards can now pass the owner check and show the 44px Delete control. No public-profile destructive action added.
- T4.1 marketplace response guard already staged via PR #49; do not re-extract. Other PR #10 paths remain held.

## IN PROGRESS — UX BLOCKED
- One active Wanted profile deletion slice on PR #10. Source inspection and exact one-line projection repair performed; **no automated tests or browser journeys executed**. Physical Android owner screenshot bytes were not inspected. Not deployed, staged or accepted.

## NEXT
- Focused local mobile/profile regression: render own card; confirm delete success and failure, uncertain response/readback, account switch and other-account denial. Inspect Android-sized light/dark screenshots independently. Hand only relevant `index.html` hunks (profile Wanted query, card and handler) to manual G via issue #48; never merge the conflicted PR wholesale.
