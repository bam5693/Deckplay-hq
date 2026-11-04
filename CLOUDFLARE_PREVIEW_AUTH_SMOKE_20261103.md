# Cloudflare preview authentication smoke check

This temporary non-production branch validates that Cloudflare Workers Builds receives GitHub push events and can create a branch preview using the refreshed build token. No application code, runtime secrets, database schema, or production branch is changed.

Target: deckplay-hq, non-production preview only. Delete this temporary branch after checking the resulting build.
