# DeckPlay HQ testing

Use [STAGING_SETUP.md](STAGING_SETUP.md) for strict environment isolation and the private staging credentials workflow.

**A green workflow is not proof that every named buyer/seller journey ran.**
Always inspect the individual job, tests executed, skipped counts, and the exact deployed staging commit before making a launch claim.

## Evidence levels

| Outcome | Meaning | Counts as signed staging acceptance? |
|---|---|---|
| LOCAL UI PASS | Playwright used mocked accounts or a local built page | **No** |
| STAGING VERIFIED | Protected staging origin, real dedicated buyer/seller auth, required assertions actually executed and passed, no unexpected skips | **Yes, for those specific cases only** |
| STAGING NOT VERIFIED | Credentials absent, challenge blocked, tests skipped, or workflow never reached signed checks | **No** |
| STAGING FAILED | Real signed assertion, stateful transaction, cleanup, asset-parity or security check failed | **No** |

Local account login tests can deliberately skip when dedicated credentials are not supplied or Turnstile does not complete; they must never say "staging verified". A staging run **fails** in those same conditions. This never disables or fakes Turnstile. No automation should treat a skipped test as a passing signed test.

Separate evidence layers:
- **Local mobile/desktop:** forms, controls, preview, navigation, browser privacy with synthetic/mock data.
- **Staging API integration:** dedicated authenticated accounts, actual state transitions and ownership/RLS permissions, with guarded cleanup.
- **Deployed staging browser:** separate real buyer/seller sessions through the protected staging Worker. Site asset parity and anonymous 401 are necessary but do not themselves prove signed-in acceptance.

For release acceptance collect the GitHub Actions URL, exact head SHA, environment, successful buyer and seller login assertions, test counts/skip reasons, trade/offer result and fixture cleanup. Keep checkout/payment/shipping disabled until authenticated transaction and recovery gates pass. Never use production for synthetic testing or print secrets in logs.
