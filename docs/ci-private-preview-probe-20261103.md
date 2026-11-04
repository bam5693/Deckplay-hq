# DeckPlay HQ private preview pipeline probe

This branch is created from the shared staging integration baseline after merging PR #74. Its only change is this harmless text file. It verifies that Cloudflare automatically creates a private Worker Preview using the shared preview build settings, without any per-branch configuration or manual build trigger. This does not change production or shared staging.
