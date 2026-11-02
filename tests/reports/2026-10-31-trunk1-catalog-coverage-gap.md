# Trunk 1 collector-first catalog coverage and search — 2026-10-31

## 2026-11-02 11:40 CST — released Pokémon Mega Evolution expansion coverage (T1.3 branch candidate)

| Priority / impact | Official source | Owner / exact check | Status |
| --- | --- | --- | --- |
| P1 — **Ascended Heroes** omitted from named seller set choices | [Pokémon product release, Jan 30 2026](https://press.pokemon.com/en/Pokemon-TCG-Mega-EvolutionAscended-Heroes) | T1 / `trunk1-pokemon-2026-set-parity.test.cjs` | **FIXED on T1 branch; V8 4/4; staging UNKNOWN** |
| P1 — **Perfect Order** omitted | [Pokémon product, Mar 27 2026](https://www.pokemon.com/us/pokemon-tcg/product-gallery/mega-evolution-perfect-order-booster-bundle) | T1 / same test | **FIXED on T1 branch; staging UNKNOWN** |
| P1 — **Chaos Rising** omitted | [Pokémon product, May 22 2026](https://www.pokemon.com/us/pokemon-tcg/product-gallery/mega-evolution-chaos-rising-booster-bundle) | T1 / same test | **FIXED on T1 branch; staging UNKNOWN** |
| P1 — **Pitch Black** omitted | [Pokémon product, Jul 17 2026](https://www.pokemon.com/us/pokemon-tcg/product-gallery/mega-evolution-pitch-black-elite-trainer-box) | T1 / same test | **FIXED on T1 branch; staging UNKNOWN** |
| P0 — original Type/Category redundancy and dark deck contrast | Owner atlas 33656/33662; prior branch source fixes | T1 + independent UX reviewer / prior [4/4 emulated matrix](https://github.com/bam5693/Deckplay-hq/actions/runs/41273761045) | **Prior source candidate; UX BLOCKED** |

**Source defect:** `deckplaySets.pokemon['Mega Evolution']` and `tests/fixtures/category-catalog.json` listed only Mega Evolution and Phantasmal Flames. Four released, officially documented 2026 expansions forced misleading `Other / unknown` or custom text. **Fix:** index.html commit `c45697b`, canonical fixture `df3f757`. The four are **sets** under the existing Mega Evolution **era**, not manufacturers, brands, rarity or listing types. Existing Base Set, Phantasmal Flames and optional custom fallback retained; unreleased Nov 6 Delta Reign deliberately not added.

**Focused evidence:** test `0d9b0ff`, escaping correction `098bd69`; committed test executed with V8 Node-compatible shims **4/4 PASS**, all five inline JS scripts syntax **5/5 PASS**. Checks seller/fixture exact parity, buyer seller-provided set/era synthetic detail, latest edit overriding old set in buyer search, and independent One Piece/Magic taxonomy. No native CI run URL, Playwright browser, signed publish/edit/buyer discovery, or deployed parity. **Not accepted.**

**SCREENSHOT REGRESSION / UX ACCEPTANCE: BLOCKED.** Owner `33666.jpg` (Pokémon set chooser) is the relevant reported screen; the original JPG bytes were **not inspected**. Jayden developer-authored cold mission: select Ascended Heroes, enter exact card number/variant, save/edit and search as a different buyer; source/fixture/buyer render synthetic PASS, full customer flow **NOT VERIFIED**. Tanner skeptical negative: a vintage O-Pee-Chee listing or One Piece OP-17 must not inherit Pokémon set options; source check PASS for One Piece, sports picker unchanged. No new Type/Category/Cancel/quantity controls; prior eight-type emulated light/dark source candidate reused rather than rerun. No independent reviewer, actual 360px light/dark screenshots, long Android native select, wrong account, no-photo, offline, physical Android or signed staging readback. **VISUAL REVIEW BLOCKED.**

**NEXT:** Manual G integrates draft PR #25 conflict-aware into protected staging, checks exact asset parity and performs one signed Pokémon Ascended Heroes seller publish/edit → separate buyer search/detail journey; independent reviewer examines actual light/dark mobile views and skipped-set/Cancel/reentry. T1.1/T1.2 accepted status preserved, T1.3–T1.6 open. No production/shared staging/database writes by this worker.


## 2026-11-02 08:39 CST — current hockey coverage update (branch-only)

| Priority | Gap | Official source | Owner | Exact check | Status |
|---|---|---|---|---|---|
| P0 | O-Pee-Chee, Parkhurst, Leaf absent from seller brand menu | [Upper Deck O-Pee-Chee](https://upperdeck.com/2025-26-o-pee-chee-hockey/), [Upper Deck Parkhurst](https://upperdeck.com/product/2025-26-parkhurst-hockey-trading-cards-blaster/), [Leaf](https://www.leaftradingcards.com/products/2025-26-leaf-nll) | T1 / integration | `trunk1-hockey-mainstream-brands.test.cjs` 5/5 source PASS; signed 1984 vintage buyer readback pending | **T1 BRANCH FIX; STAGING UNKNOWN**; overlaps unmerged PR #30 |
| P0 | Duplicate type/category and noncard help | Owner atlas 33656.jpg | T1 / independent UX | Eight-type rendered 360px light/dark + cold game/console publish | **SOURCE CANDIDATE; UX BLOCKED** |
| P1 | Other sport/TCG catalog breadth | Collector challenge PR #31 | T1 | Official source per product and exact seller→buyer search/readback | **PARTIAL / UNKNOWN** |
| P1 | Long native picker / contrast / Cancel | Owner atlas 33652, 33660, 33662 | Independent UX | Android-sized light/dark screenshot inspection and real device | **VISUAL REVIEW BLOCKED** |

This update supersedes the older row saying these three hockey brands remain missing on the **T1 branch**; it does not claim the shared staging site or PR #30 is updated. Product brand and manufacturer are not automatically interchangeable, and O-Pee-Chee Platinum is a product line, not a separate default manufacturer. Source-only V8 checks are not signed acceptance.


**Scope / truth:** Source audit of `dev/hourly-trunk1` only, with a small buyer search + seller set-option fix. No deployed staging, signed accounts, buyer/seller publication, screenshot pixels, independent reviewer, physical Android, or production verification. **Disposition: UX BLOCKED / FUNCTIONAL ACCEPTANCE PENDING.** Existing T1.1 and T1.2 scoreboard acceptance is not reopened; new functionality has separate acceptance gates.

## DONE — one narrow catalog slice, not the entire catalog
- `af922412`: Seller Magic set picker now offers officially named **Bloomburrow**, **Magic: The Gathering Foundations**, and **Magic: The Gathering—FINAL FANTASY** (the last under Universes Beyond, not a publisher/manufacturer). Preserves optional `Other / unknown` and custom set input. Source: [Wizards Bloomburrow](https://magic.wizards.com/en/products/bloomburrow), [Foundations](https://magic.wizards.com/en/products/foundations), [FINAL FANTASY](https://magic.wizards.com/en/products/final-fantasy). These are selected **sets**, not product types; the seller's existing set disclosure is buyer-searchable, but actual publication/readback is **NOT VERIFIED**.
- Same code: Buyer marketplace text search now matches One Piece `OP17` with `OP-17` and similarly `EB05/EB-05`, `ST31/ST-31`, `PRB02/PRB-02`, including card numbers such as `OP17-093` versus `OP-17-093`. Unrelated `PS-5` stays unchanged. This is a search alias, **not** a claim that a new set is released or that the listing is live.
- `91bd1d17`: 3 focused offline Node assertions for seller catalog and buyer search; `bea0f5e9`: dedicated cheap workflow. [Run 41265673725](https://github.com/bam5693/Deckplay-hq/actions/runs/41265673725) **PASS**. This is source-level evidence, not a browser journey.
- [Draft PR #25](https://github.com/bam5693/Deckplay-hq/pull/25) remains **unmerged**; integration owner must reconcile divergent `index.html` with staging and verify actual signed seller→buyer path.

## Prioritized gaps — static evidence, not exhaustive coverage

| Priority | Collector scenario / domain | Source observation and customer harm | Owner / focused next check | Status |
|---|---|---|---|---|
| P0 | All 8 types: single, deck, lot, sealed, game, console, figure, other | Form asks **What are you listing?** then **Category** again; type handler silently auto-selects category but leaves second selector. Owner screenshot **33656.jpg** reported duplicate game selection. A novice can choose conflicting values. | T1 owner: one canonical classification control per journey; test eight type-to-category paths and edit/buyer readback in mobile light/dark. | **OPEN — UX BLOCKED** |
| P0 | Video games / hardware / noncards | Description help always says missing card/set/variant and foil; game and hardware customers see irrelevant card instructions. Owner screenshot 33656.jpg. Hardware type is also selected after the broad console/controller/accessory type. | T1 owner: category-conditional help and no redundant type choice; test game, console, controller and accessory save/edit/buyer. | **OPEN — UX BLOCKED** |
| P0 | Hockey O-Pee-Chee, O-Pee-Chee Platinum, Parkhurst; vintage attribution | Sports brand selector contains Topps, Panini, Upper Deck, Fleer, Donruss, Bowman, Score, Other. **O-Pee-Chee/Parkhurst are missing as selectable product brands**; Upper Deck is not a substitute for vintage O-Pee-Chee manufacturer attribution. [Upper Deck O-Pee-Chee](https://upperdeck.com/2025-26-o-pee-chee-hockey/), [Parkhurst](https://upperdeck.com/product/2024-25-parkhurst-champions-hockey/). | T1 owner; review [candidate PR #30](https://github.com/bam5693/Deckplay-hq/pull/30) **separate branch/not live**; test vintage hockey brand/year/number vs modern Upper Deck product line and buyer filters. | **OPEN — separate candidate, not integrated** |
| P1 | Other TCGs (Magic, Lorcana, Yu-Gi-Oh!, Digimon, Dragon Ball, Gundam, etc.) | Only Pokémon and One Piece had structured set/era menus; others had custom-set fallback but mainstream releases required free text. Magic's 3 verified releases now selectable, broader series remain missing. | T1 owner: add mainstream sets by verified official release, preserve free text; test one sealed/single and buyer discovery per game. | **PARTIAL FIX — Magic slice PASS source only** |
| P1 | One Piece OP/EB/ST/PRB and card numbers | Seller OP-17/EB-05/ST-31 group choices existed; buyer `OP17` did not text-match seller `OP-17` under old normalization. Starter decks remain grouped `ST-31 and later`, not precise individual decks. | T1 owner: targeted OP-17 parallel and ST-31 sealed cold seller/buyer journey; verify metadata, variant, title, search alias, edit. | **Alias source PASS; buyer/staging UNKNOWN** |
| P1 | Baseball / football / basketball / soccer / racing | One generic brand list shared across sports; no separate manufacturer/product-line/set-year model. Some brands are sport-specific, and forcing wrong brand or Other harms trust and buyer filtering. | T1 owner: sport-specific mainstream product audit using official manufacturers; exact sport/brand/year/player/parallel buyer round-trip. | **OPEN — not audited exhaustively** |
| P1 | Game platforms and hardware | Seller platform select includes generic `Sega` and `Atari` rather than model-specific Saturn/Genesis/Dreamcast/2600, while buyer platform filter uses the same coarse values. Model may be free text but platform filters cannot distinguish consoles. | T1 owner: exact platform model + seller/buyer shared choices; test Dreamcast disc, Switch 2 game, PS5 controller. | **OPEN** |
| P2 | Pokémon Base Set, 151, recent Mega Evolution | Structured seller era/set options include these examples; precise printing/condition/graded-vs-raw and sealed ETB product-type semantics require buyer round-trip. | T1 owner: Jayden Base Set Charizard 4/102, 151 ETB, printing and condition changes. | **PRESENT IN SOURCE; journey UNKNOWN** |
| P2 | Collectible figures and mixed lots | Collector subcategory exists; type/category duplication, quantity/contents help and photo requirements need realistic multi-item review. | T1 owner: figure and mixed-lot cold mobile journey, cancel/reenter and buyer details. | **PRESENT IN SOURCE; UX UNKNOWN** |

## Eight-type source-only matrix (not eight browser passes)

| Listing type | Current mapped category | Source-only collector objection |
|---|---|---|
| single | trading_cards | Type + Category repeated; a single noncard item is confusing |
| deck | trading_cards | Type + Category repeated; dark/light deck fieldset and quantity UX not visually inspected (33662.jpg) |
| lot | trading_cards | Type + Category repeated; mixed lots need precise contents |
| sealed | trading_cards | Type + Category repeated; sealed video game vs sealed TCG ambiguity |
| game | video_games | Duplicate choice, irrelevant card help (33656.jpg), contents quantity clutter (33658.jpg) |
| console | consoles | Broad hardware type plus separate Console/Controller/Accessory selection; mapping may not track actual hardware subtype |
| figure | collectibles | Type + Category repeated, then collectible subtype |
| other | other | Type + Category repeated but user may need an actual category choice |

## SCREENSHOT REGRESSION / UX ACCEPTANCE
- **Owner-reported issues:** 33656.jpg duplicated Type/Category and irrelevant card help; 33654.jpg long One Piece set chooser; 33666.jpg Pokémon set chooser; 33652.jpg sports brand chooser; 33662.jpg dark deck panel; 33660.jpg Cancel/footer; 33664.jpg variants; 33668.jpg sports variants; 33658.jpg quantity; 33648.jpg onboarding. Source: `docs/OWNER-SCREENSHOT-REGRESSION-ATLAS.md`. **Original image bytes not available to this worker; not visually inspected.** Historical screenshot observations are not automatically current staging defects.
- **Jayden desk critique (not an independent browser actor):** A buyer types `OP17-093` for a seller's `OP-17-093`; before this source fix exact substring matching failed. The alias is now source-tested, but buyer results and account state are **NOT VERIFIED**. A Magic player listing a FINAL FANTASY single now has a named set option; no signed publish/edit/readback proven.
- **Tanner desk critique (not an independent browser actor):** A 1980s O-Pee-Chee hockey card should not be forced to `Upper Deck`; current selector still lacks product-brand distinctions. Source audit FAIL; PR #30 is only a candidate. For a console seller, hardware subtype/category can disagree. No actual mobile screenshots examined.
- **Visual:** mobile light **NOT VERIFIED**, mobile dark **NOT VERIFIED**, long Android native menus **NOT VERIFIED**, Cancel/Post placement **NOT VERIFIED**; physical Android **NOT VERIFIED**. No independent reviewer assigned or model-browser navigation observed. Do not claim screenshot acceptance.
- **Functional:** 3 offline Node tests PASS at `bea0f5e9`; browser, authenticated seller publish/edit, buyer search/details, offline/wrong-account, private staging deployment parity **NOT VERIFIED**. No production changes.
- **Owner next:** T1 worker should first remove redundant type/category and irrelevant help as a focused UX fix, then improve sports product-brand/year and per-sport coverage without overwriting PR #30. Integration lead must secure independent reviewer and one Android-sized light/dark browser journey before release. Do not merge merely on these source tests.

## 22:30 CDT — P0 listing UX source fix update (branch only)
- Type/Category duplication: source candidate 061245e/540bc73 removes second category question for seven explicit types; Other alone has category selector; hardware subtype maps to consoles/controllers/accessories. Buyer readback not verified.
- Noncard guidance: source candidate aa763f7/540bc73 adds game/hardware/figure/card-specific description and quantity guidance; no foil/rarity prompt for game.
- Focused source check: eight types, hardware Controller and Other-to-video-game checks pass; all five inline scripts parse. Dedicated two-case mobile light/dark Playwright test and workflow added at 06361a3/3fb8a6b; browser run and actual screenshot inspection not confirmed.
- UX BLOCKED: Jayden and Tanner self-critiques are not independent reviewer acceptance. No physical Android, signed seller/buyer, exact served staging parity. 33656 and 33658 source-fixed candidates; 33660 Cancel browser check pending; 33662 dark deck panel unresolved. Original JPG bytes unavailable.
- P0 hockey O-Pee-Chee/Parkhurst still awaiting separate PR #30 reconciliation; no duplicate catalog edits attempted.

## 2026-11-01 focused catalog gap delta (T1.3)
| Priority | Source / impact | Owner | Exact focused check | Fix status |
|---|---|---|---|---|
| P0 | Game platform buyer filter read the **original** `Platform:` even after seller edited it; wrong buyer discovery for PS5 → Nintendo Switch 2. | Trunk 1 | Current edited classification vs legacy source mapper/search, [4/4 Node run 41289361779](https://github.com/bam5693/Deckplay-hq/actions/runs/41289361779); future signed seller edit and buyer PS5/Switch 2 filter/detail. | **Branch fixed** [635f6d5](https://github.com/bam5693/Deckplay-hq/commit/635f6d585f2425265e10c2eaa877ad66f764a69a); staging/UX **UNKNOWN**. |
| P1 | Seller and buyer share broad `Sega`/`Atari` choices; Genesis, Saturn, Dreamcast and Atari 2600/7800 cannot be precisely filtered. [Official SEGA history](https://www.sega.jp/history/companyTimeline/en/); [official Atari compatibility](https://atari.com/products/atari-2600-plus). | Trunk 1 | One cold Dreamcast and one Atari 7800 game seller→buyer search/filter/edit journey, both themes; ensure old generic listings still work. | **OPEN**; avoid blindly lengthening already-long Android native menu without usability review. |
| P0 | Every `index.html` change launches unrelated Inbox/browser Actions on T1 branch, consuming free CI. | Manual G integration/CI | One scoped branch change should start only matching workflow; retain staging security/parity gates. | [Issue #34](https://github.com/bam5693/Deckplay-hq/issues/34) filed; no unauthorized CI edits. |

**UX / screenshot gate:** Owner 33656.jpg is a relevant game classification regression seed, not visual proof of this filter issue. Jayden and Tanner source critiques only; no independent visual reviewer, owner JPG pixels, actual mobile light/dark screenshots, physical Android or signed staging seller→buyer proof. **UX BLOCKED; functional acceptance PENDING.** T1.1/T1.2 remain accepted, T1.3–T1.6 unchecked.


## 2026-11-01 incremental gap update — price scope and fee contrast (not catalog completion)

| Priority | Collector case | Evidence and impact | Owner / exact next check | Fix status |
|---|---|---|---|---|
| P1 | Tanner: four vintage O-Pee-Chee hockey cards sold as one lot for $45.50 | Seller price field and buyer offer field previously did not say whether $45.50 was the lot total or per card; a buyer could reasonably misinterpret an offer. | T1; signed seller creates four-card lot, buyer opens details and offers $40, confirms lot quantity and no invented charges, seller edits/reopens. | **Branch code 07ae4cf; V8 focused 5/5; staging UNKNOWN** |
| P1 | Jayden: buyer opens listing details in dark mobile theme | Fee disclosure had fixed inline `#657087` against dark dialog `#1b2636`, ~3.07:1 calculated contrast for 12px text. | T1; inspect actual light/dark mobile screenshots, buyer detail fee note and offer modal; independent reviewer required. | **Branch code 89a73ff; calculated contrast light 7.58:1/dark 10.27:1; visual/staging UNKNOWN** |

**Scope and source:** `docs/V1-ACCEPTANCE-SCOREBOARD.md` T1.6 and owner screenshot atlas 33658/33660 (related UX seeds, not direct screenshot proof). Test source [04e8452](https://github.com/bam5693/Deckplay-hq/commit/04e845269cbf95e5261b23e974f331129bab9e65), executed only in a V8 Node-style harness against the branch HTML; no GitHub Actions run. Existing catalog gaps above remain open. **UX BLOCKED / REAL CUSTOMER ACCEPTANCE NOT VERIFIED.**

## 2026-11-01 T1.3 repeated classification edit gap scorecard (new)
| Priority | Source/impact | Owner | Focused verification | Fix status |
|---|---|---|---|---|
| P0 | Multiple generated classification blocks: sports buyer filters and detail previously used **first** instead of current last; O-Pee-Chee hockey correction could display Fleer | Trunk 1 | `tests/security/trunk1-latest-classification.test.cjs`; Tanner old/new brand and year, blank brand | **Branch fix; V8 synthetic PASS; signed staging/UX UNKNOWN** |
| P0 | Pokémon corrected Base Set 4/102 → 151 199/165: buyer detail could show first old block | Trunk 1 | Same focused regression; Jayden exact number/set buyer detail | **Branch fix; V8 synthetic PASS; signed staging/UX UNKNOWN** |
| P1 | Editor reopening multiple historical classification blocks could rehydrate stale condition | Trunk 1 | Latest-block helper + fallback source guard; actual edit/reopen browser not run | **Branch fix; UI NOT VERIFIED** |

## 2026-11-01 05:30 CST — repeated seller edit metadata gap

| Priority | Collector mission / impact | Owner | Focused check | Status |
|---|---|---|---|---|
| P0 | Tanner edits 1981 Fleer to 1983–84 O-Pee-Chee twice: old generated classification remained visible in seller notes and could be republished. | T1 | `trunk1-editor-repeated-edits.test.cjs`: note stripping, latest classification, preserved quantity | **FIXED ON BRANCH** [316934b](https://github.com/bam5693/Deckplay-hq/commit/316934b8026b8523ca14adca0e906dadb56699b7), 5/5 V8 harness; signed buyer **UNKNOWN** |
| P0 | Jayden edits deck quantities twice: reopening used first historical decklist rather than latest. | T1 | Same focused test: latest 3x/1x, not old 4x | **FIXED ON BRANCH** [f82e5cf](https://github.com/bam5693/Deckplay-hq/commit/f82e5cf885be9dda04e8dc8a3e2877b72dff244c); rendered mobile **UNKNOWN** |

**SCREENSHOT REGRESSION / UX:** Owner atlas 33652/33666/33662 are related seeds only; original JPG pixels unavailable. Tanner and Jayden were developer-authored source challenges, not independent reviewers. Native Node, mobile light/dark screenshot inspection, real signed publish/edit/buyer readback, offline/wrong-account, physical Android and private staging parity **NOT VERIFIED**. **UX BLOCKED**; T1.3–T1.6 not accepted. PR #30's missing O-Pee-Chee catalog option remains a separate candidate, not live. [PR #25](https://github.com/bam5693/Deckplay-hq/pull/25) awaits manual G integration; production untouched.

**05:30 focused correction:** The original 5/5 V8 pass did not cover creation-generated `[Sports Cards]`/`[Video Game]` legacy blocks. A new cold source repro found stale Fleer/PS5 text still visible in the editor. [Fix 03f94d7](https://github.com/bam5693/Deckplay-hq/commit/03f94d779528225187795706e4942c7935c2356b) plus [two targeted regressions 47806a6](https://github.com/bam5693/Deckplay-hq/commit/47806a653b2b8b728113922fc83acc6a4719608c) now yields **7/7 V8 Node-compatible PASS**. This is still branch-only; legacy unmarked TCG lines and actual signed buyer readback remain **UNKNOWN**. Independent mobile UX and physical Android remain **BLOCKED**.


## 2026-11-01 T1.4 quantity integrity follow-up (scoped, not catalog completeness)

| Priority | Gap / source | Customer impact | Owner / exact focused check | Fix status |
|---|---|---|---|---|
| P0 | `index.html` deck publish guard checked `invalid||mismatch` but not `complete`; `deckQuantitySummary` flagged uncounted lines without rejecting submission. Owner atlas 33662.jpg is a UX seed, not direct proof. | Jayden could post a deck containing `Leader: Yamato` without a counted quantity, despite the declared total. | T1; `tests/security/trunk1-decklist-completeness.test.cjs` valid, uncounted, empty, mismatch, oversized cases. | **FIXED on branch** `051c42c`, 5/5 V8 harness PASS; browser/signed seller→buyer/Android UNKNOWN. |
| P0 | `listingDisclosedQuantity` reused `readListingContents` draft defaults for a malformed public contents block missing quantity or unit. | Tanner's malformed/legacy hockey lot could be presented to buyers as one card without any seller declaration. | T1; `tests/security/trunk1-buyer-quantity-truth.test.cjs` valid four-card lot, missing quantity/unit, zero/oversized/legacy. | **FIXED on branch** `fd626bb`, 4/4 V8 harness PASS; deployed buyer detail and mobile visuals UNKNOWN. |

**UX ACCEPTANCE / SCREENSHOT REGRESSION: BLOCKED.** Developer-authored Tanner/Jayden desk challenges only; no independent reviewer, inspected screenshot pixels, actual mobile light/dark render, physical Android, or authenticated seller→buyer journey. Reuse historical eight-type classification evidence only for unchanged choices; do not call the new deck publish guard accepted until the changed path is staged and checked. T1.1/T1.2 stay accepted; T1.3–T1.6 remain unchecked. PR #25 is unmerged.


## 2026-11-01 09:30 CST — exact One Piece ST-31–ST-36 catalog slice

| Priority | Source / collector impact | Owner | Exact focused check | Fix status |
|---|---|---|---|---|
| P1 | [Official ONE PIECE product announcement (2026-07-10)](https://one-piece.com/news/80780/index.html): six separate starter products ST-31 Luffy, ST-32 Zoro, ST-33 Kuzan, ST-34 Katakuri, ST-35 Sabo, ST-36 Kid. Seller catalog had only `ST-31 and later`, making common products imprecise. | T1 developer; independent acceptance by manual G | Existing `trunk1-catalog-search.test.cjs`: six exact catalog options, codes searchable with/without hyphen, edit restoration without stale custom override, legacy Other preserved; one later signed seller→buyer ST-35 edit→ST-31 readback. | **Branch fixed** `2141af4`, test `078e536`/fixture repair `eef156b`; final **6/6 V8 harness PASS**, staging **UNKNOWN**. |
| P1 | Legacy broad `ST-31 and later` option still exists for previously saved listings; cannot infer which of six it meant. | T1 developer | Edit a legacy grouped listing, require seller to choose a specific code rather than silently remapping historical data. | **PRESERVED**; not automatically upgraded; signed UX **UNKNOWN**. |
| P1 | Owner atlas `33654.jpg`: long Android native set selection; six more options may increase scroll cost. | Manual G independent UX reviewer | Android-sized mobile light/dark picker screenshot review, wrong selection, skip, Cancel/reentry, scroll and focus; physical Android owner check. | **VISUAL REVIEW BLOCKED**; original JPG bytes unavailable; no browser or physical device proof. |

This was a small catalog correction, **not** an all-TCG/sports audit or complete acceptance. Product code is a set/product identifier, not manufacturer, rarity, grade or printing. The seller and buyer share the existing `deckplaySets`/classification/search pipeline; **actual** publish/edit/buyer discovery remains unverified. No unrelated trunk, shared staging or production edits.

## 2026-11-01 — retro platform collector-first gap delta (T1.3, branch-only)

| Priority | Source / customer impact | Owner and exact check | Fix status |
|---|---|---|---|
| P1 | Broad Sega/Atari could not distinguish Genesis/Mega Drive, Saturn, Dreamcast, 2600 or 7800 games. [Official SEGA](https://www.sega.jp/history/hard/megadrive/index.html) and [Atari](https://atari.com/products/atari-2600-console-joystick-emea). | T1: seller selects Dreamcast, edits from PS5, buyer searches/filters exact platform; repeat 7800 vs legacy generic Atari. | **BRANCH FIXED** [397f5978](https://github.com/bam5693/Deckplay-hq/commit/397f5978ebf95265c144e9d91cc5234566a36e11); fixture 0795316c; V8 3/3 source PASS; staging/UX UNKNOWN. |
| P1 | Five additional native mobile platform choices could make Android select harder to navigate. Screenshot atlas 33656/33658 describes related game-form friction, not these new choices. | T1 + independent reviewer: actual Android-sized light/dark screenshots, scroll/focus/Cancel/reentry, physical phone separately. | **VISUAL REVIEW BLOCKED**; no actual screenshot inspection. |
| P0 | Hockey O-Pee-Chee/Parkhurst manufacturer-vs-product-brand distinction and sports catalog coverage. | T1 / manual integration PR #30; vintage 1983–84 versus modern Upper Deck buyer readback. | **SEPARATE UNMERGED CANDIDATE**; not resolved by platform work. |

**Shared taxonomy:** `gamePlatform` is the seller source; `marketPlatform` copies its options and the edit form clones the same select. Exact saved `Platform:` is used for buyer filters; no inferred 2600/7800 from generic Atari. Focused regression [trunk1-retro-platform-catalog.test.cjs](https://github.com/bam5693/Deckplay-hq/blob/dev/hourly-trunk1/tests/security/trunk1-retro-platform-catalog.test.cjs) 3/3 V8 Node-compatible source harness PASS after test-only corrections; native Node/CI, real browser, signed buyer/seller and deployment parity **NOT VERIFIED**. Static fixture now has 129 rows, not 129 accepted journeys. Jayden/Tanner developer-authored desk scenarios only; no independent second reviewer, original screenshot bytes, rendered light/dark mobile visuals or physical Android. **T1.3–T1.6 unchecked; UX BLOCKED.**


## 2026-11-01 11:30 CST — sports brand honest custom fallback

| Priority | Source / collector impact | Owner and exact focused check | Status |
|---|---|---|---|
| P1 | Existing seller brand menu had no exact input for mainstream historical Pro Set/Pacific; Other / Unknown mislabeled known products. Owner atlas 33652.jpg is a negative UX seed, not visual proof. | T1 developer: `trunk1-custom-sports-brand.test.cjs` seller create/editor restore, stale custom clearing, buyer sports filter/current description; manual G signed publish/edit/buyer readback. | **BRANCH FIX / V8 helper PASS / native Node, browser, staging, physical Android UNKNOWN**. |
| P0 | Vintage O-Pee-Chee, Parkhurst and Leaf exact dropdown options are in draft PR #30, not this branch. Vintage manufacturer attribution must not be invented. | Manual G integration owner: reconcile PR #30 and T1; one signed vintage hockey seller→buyer classification/readback. | **SEPARATE PR CANDIDATE / NOT DEPLOYED**. |

**UX gate:** Conditional custom input appears only for sports brand Other / Unknown; known brands do not get another question. Independent Tanner/Jayden, Android-sized light/dark screenshot review, original owner JPG bytes and signed buyer/seller acceptance are **BLOCKED/NOT VERIFIED**. T1.3 remains unchecked; T1.1/T1.2 accepted, T1.4–T1.6 unchecked.


## 2026-11-01 12:30 CST — mainstream historical sports-brand direct choices (T1.3)
| Priority | Collector case / independent source | Impact and exact focused test | Owner | Status |
|---|---|---|---|---|
| P1 | 1991 Pro Set Football ([PSA CardFacts](https://www.psacard.com/cardfacts/football-cards/1991-pro-set/707)) | Tanner should select **Pro Set** directly, edit/reopen, buyer filter/search reads latest brand, not original Topps; no Other detour. | T1 / manual G integration | **BRANCH FIX** [3b17c59](https://github.com/bam5693/Deckplay-hq/commit/3b17c5970652a395bda0668cdce4893582c499f7); V8 focused 6/6, signed staging UNKNOWN |
| P1 | 1997 Pacific Crown Royale hockey ([PSA certificate](https://www.psacard.com/cert/81568695/psa)) | **Pacific** is brand; Crown Royale product line; seller/editor/buyer preserve exact identity without treating modern Upper Deck as vintage manufacturer. | T1 / manual G integration | **BRANCH FIX**; V8 focused, signed staging UNKNOWN |
| P1 | 1997 Press Pass racing ([PSA Dale Earnhardt set registry](https://www.psacard.com/psasetregistry/misc-sports/modern-racing-1970-present/dale-earnhardt-sr-master-set-racing/composition/7451)) | **Press Pass** direct brand; VIP product line; buyer filters by Press Pass after edit. | T1 / manual G integration | **BRANCH FIX**; V8 focused, signed staging UNKNOWN |
| P0 | O-Pee-Chee, Parkhurst, Leaf hockey (owner atlas 33652) | PR #30 pending; avoid duplicate option/conflicting cherry-pick, check vintage attribution and actual buyer readback. | Manual G integration | **SEPARATE DRAFT CANDIDATE, NOT DEPLOYED** |
| P1 | Long Android sports brand selector (owner atlas 33652) | New three options increase native menu length; mobile light/dark screenshot, scroll, focus, Cancel/reentry and independent reviewer required. | T1 + independent reviewer | **VISUAL REVIEW BLOCKED** |

Focused [test source](https://github.com/bam5693/Deckplay-hq/blob/3b17c5970652a395bda0668cdce4893582c499f7/tests/security/trunk1-custom-sports-brand.test.cjs) ran **6/6** in V8 Node-compatible shim; **native CI, deployed signed buyer/seller and physical Android NOT RUN**. Seller source, editor clone and buyer brand helpers are shared; no additional form question, DB change or new paid tooling. **UX BLOCKED / T1.3–T1.6 unchecked**. Other catalog domains remain unaudited; do not call this catalog complete.

## 2026-11-01 13:30 CST — sports product-line identity (T1.3, branch only)

**Defect:** Seller could identify **Panini** or **Topps** but could not separately enter **Prizm** or **Chrome** as structured sports product-line metadata. Buyers therefore lacked an exact labeled product-line readback. This is a *brand/product-line* gap, not a claim that a new manufacturer, grade, card number or printing was validated.

| Priority | Official product evidence and customer impact | Owner / exact focused check | Fix status |
|---|---|---|---|
| P1 | [Panini 2024 NFL Prizm Football](https://blog.paniniamerica.net/panini-wins-top-selling-toy-by-super-category-for-nfl-2024-prizm-football-in-circanas-global-toy-performance-awards/): Panini is publisher/brand; **Prizm** is product line, not grading or parallel. | T1: seller Panini + Prizm; edit line to Select; buyer details and search show **Select**, never stale Prizm. | **FIXED ON BRANCH** [e6d3dfc](https://github.com/bam5693/Deckplay-hq/commit/e6d3dfc6e7811e99652e8660366c2ccef21d96ca) + [df97d43](https://github.com/bam5693/Deckplay-hq/commit/df97d43bd52310bc08611a5d4e88517e83c2f99d); V8 5/5 focused source/runtime PASS; deployed UNKNOWN. |
| P1 | [Official Topps Chrome Baseball](https://www.topps.com/products/2024-topps-chrome-baseball-hobby-box): Topps lists brand **Topps**, sub-brand **Chrome**; buyers need both, without forcing Other. | T1: Topps + Chrome + year; optional product-line text saves/reopens, buyer detail/search includes it; empty line is omitted. | **FIXED ON BRANCH** using same optional input; no giant select or extra required question; real signed journey UNKNOWN. |
| P0 | Vintage O-Pee-Chee / Parkhurst / Leaf hockey historical brand identity (owner atlas 33652). | Manual G integrate PR #30 carefully; vintage OPC must **not** inherit modern Upper Deck manufacturer. | **SEPARATE PR #30, NOT CLAIMED FIXED**. |
| P1 | Sports form long native Android brand select, field contrast, Cancel/Post (owner atlas 33652/33660/33656). | Independent reviewer: real Android-sized **light and dark screenshots**, scroll/focus, no photo, Cancel/reentry, physical phone separately. | **VISUAL REVIEW BLOCKED**. |

**Source flow and scope:** Seller sports-only optional `sportsProductLine` is stored as `Product line:` in the existing description classification, restored by the editor, shown as a distinct seller-provided buyer detail and included in buyer search. On edits, latest classification wins and old generated metadata is removed from buyer search and seller notes. No database schema, new category choice, buyer filter panel, other trunk, or production change. Buyer sports **brand** filter still filters brand; product-line discovery uses the ordinary text search, not a dedicated line filter. No automatic inference of historical manufacturer or printing.

**SCREENSHOT REGRESSION REPORT / UX ACCEPTANCE — UX BLOCKED:** Owner screenshot **33652.jpg** long sports-brand native menu, **33656.jpg** duplicate category and **33660.jpg** footer controls are negative seeds; original JPG bytes were **NOT inspected**. Tanner first-time mission (developer-authored, not browser-navigated): list a 2024 Panini Prizm football rookie, try blank product line, choose wrong brand then correct it, save, edit to Select, Cancel/reenter, then buyer searches current line and checks details. Jayden skeptical mission (developer-authored, not independent reviewer): search Topps Chrome baseball and confirm Topps brand is not confused with Chrome line; switch to a video game and ensure sports product line is hidden. **Five focused source/runtime checks passed in a V8 Node-compatible shim**, including an eight-type *source* guard (single/deck/lot/sealed/game/console/figure/other), plus 5/5 inline scripts and editor parse. These are **not** eight actual form journeys, not native Node/CI and not authenticated staging. A second independent reviewer, rendered mobile light/dark screenshots, real buyer/seller publish/edit/search, wrong-account/offline/no-photo, original owner image bytes, source/deployed parity and physical Android remain **NOT VERIFIED**. Do not mark T1.3 accepted.


### 2026-11-01 T1.3 generated metadata after repeated edits — scoped gap
| Priority | Collector item / source | Impact / exact check | Owner | Status |
|---|---|---|---|---|
| P1 | Pokémon 151 → Paldea Evolved, original app-generated TCG fields; owner atlas 33666.jpg | Editor previously showed old unmarked `Set: 151` beside latest set. Focused `trunk1-legacy-tcg-edit-cleanup.test.cjs` checks stripped stale notes and latest buyer search/detail. | T1 branch; manual G staging integration | **SOURCE FIX; V8 6/6 PASS; signed buyer UNKNOWN** |
| P1 | PSA 10 → BGS 9 graded card, original `[Graded Card]` block | Old grading block remained in editable prose. Focused same test checks no stale PSA 10 and current BGS 9. | T1 branch; manual G staging integration | **SOURCE FIX; signed buyer UNKNOWN** |
| P2 | Legacy single `Set:` line without enough generated context | Could be real seller prose; preserve rather than delete automatically. Require real editor review before treating as generated. | T1 / integration | **UNKNOWN — deliberate fail-safe** |

**UX ACCEPTANCE:** BLOCKED. Original owner JPGs, independent review, rendered mobile light/dark and physical Android not inspected; signed seller→buyer, storage and deployed parity pending. Existing T1.1/T1.2 acceptance retained. No PR #30/#31 code merged.


### 2026-11-01 15:30 CST — grouped deck metadata/quantity gap (T1.4)
| Priority | Collector scenario | Source and harm | Owner / exact check | Status |
|---|---|---|---|---|
| P1 | One Piece grouped 8-card deck edited after adding set/variant | Existing `listingEditorLatestDeckList` stopped at the first blank line; old editor put `Set:`/`Variant:` after the decklist. Reopening lost a group or introduced non-card rows. | T1; [focused 5-case test](https://github.com/bam5693/Deckplay-hq/blob/dev/hourly-trunk1/tests/security/trunk1-decklist-roundtrip.test.cjs), signed seller edit→buyer readback still required | **FIXED ON BRANCH** [7e9d88f](https://github.com/bam5693/Deckplay-hq/commit/7e9d88fc86adee653f1780fc632dd684b8075b32); 5/5 committed-source V8 PASS; **deployed/browser UNKNOWN** |
| P1 | Owner screenshot 33662 dark deck panel and 33660 Cancel | Original JPG bytes not accessible in repository; contrast, Android keyboard, footer and draft reentry cannot be inferred from source assertions. | Independent reviewer via manual G; mobile light/dark actual screenshots and physical Android owner check | **VISUAL REVIEW BLOCKED** |

**Tanner/Jayden review:** Both missions were authored by this developer, not independently navigated. Other seven listing types unchanged. No native CI, signed buyer/seller, storage, wrong-account, offline, deployed parity, actual Android screenshots or physical phone verified. T1.1/T1.2 retain acceptance; T1.3–T1.6 remain open. Draft PR #25 is not live.

## 2026-11-01 16:30 CST — Current decklist buyer discovery gap (T1.3/T1.4)
| Priority | Source / actual collector mission | Customer impact | Owner / exact focused check | Fix status |
|---|---|---|---|---|
| P1 | Published One Piece deck has original `[Complete Deck]` Yamato/Otama, later classification Zoro/Sanji; pre-fix `marketplaceCurrentSearchDescription` and seller `listingEditorVisibleDescription` both retained old cards | Buyer searches removed Yamato and sees a deck no longer containing it; seller editing notes risk stale republishing | T1 developer; [7-case regression](https://github.com/bam5693/Deckplay-hq/blob/dev/hourly-trunk1/tests/security/trunk1-current-deck-readback.test.cjs), source runtime plus signed seller edit → separate buyer search/detail pending | **BRANCH FIX** [ba9ec59](https://github.com/bam5693/Deckplay-hq/commit/ba9ec59d1e63c10633f8f311e24b592d5c81cefe) / [d40d684](https://github.com/bam5693/Deckplay-hq/commit/d40d68470c040dd57fd0ddc3698685b30c3dc0cb); 7/7 V8; browser/real staging UNKNOWN |
| P1 | Older decks without both app-generated markers | Removing arbitrary seller-authored text could destroy provenance | T1 developer; preserve unmarked seller notes and legacy decks | **CONSERVATIVE FALLBACK** retained; signed legacy audit pending |
| P0 | Hockey O-Pee-Chee/Parkhurst/Leaf and vintage attribution | Collector cannot reliably classify common brands | Integration owner reconcile independent [PR #30](https://github.com/bam5693/Deckplay-hq/pull/30) with T1 and test vintage card readback | **SEPARATE CANDIDATE, NOT DEPLOYED** |
| P1 | Owner `33662.jpg` dark deck panel / `33660.jpg` Cancel footer | Android readability and accidental draft loss risk | Independent Tanner/Jayden Android-sized light/dark reviewer and owner physical phone | **VISUAL REVIEW BLOCKED**; original screenshot bytes not available |

**UX acceptance:** Jayden/Tanner scenarios were developer-authored; no independent browser actor, signed publication/edit/buyer readback, mobile screenshots, physical Android or staging parity. This patch changes only the **deck** readback/edit journey; all eight listing types remain subject to existing mandatory matrix, but unchanged other types were not re-run. T1.1/T1.2 remain accepted, T1.3–T1.6 not accepted. Production/shared staging untouched.


## 2026-11-01 17:30 CST — Buyer platform alias gap (T1.3)
| Priority | Official source / collector item | Impact, owner, exact focused test | Status |
|---|---|---|---|
| P1 | [Nintendo Super Nintendo](https://www.nintendo.com/en-gb/Hardware/Nintendo-History/Super-Nintendo/Super-Nintendo-627040.html), SNES buyer query | Jayden searches `SNES` while seller correctly classified `Super Nintendo`; pre-fix false negative reproduced with committed search normalizer. T1 owner: `trunk1-console-search-alias.test.cjs`, buyer SNES→listing and reverse. | **BRANCH FIX** [8a94d76](https://github.com/bam5693/Deckplay-hq/commit/8a94d76174acdd791fd3ce8b80ce763d984abb85); V8 PASS; signed staging UNKNOWN |
| P1 | [Nintendo 64](https://www.nintendo.com/us/about/), N64 shorthand | Tanner/Jayden query `N64` for `Nintendo 64`; keep NES/SNES distinct. Same focused test. | **BRANCH FIX**; V8 PASS; buyer browser UNKNOWN |
| P1 | [PlayStation PS5 official](https://www.playstation.com/en-us/ps5/buy-now/), PS1–PS5 shorthand | `PS5` should match `PlayStation 5` but never `PlayStation 4`. Existing OP17/ST-31 aliases unaffected. Same focused test. | **BRANCH FIX**; V8 PASS; signed buyer UNKNOWN |
| P1 | Owner screenshot `33654.jpg` long platform menu, `33660.jpg` Cancel | Real Android-sized light/dark visual reviewer, first-time form → publish → buyer search, wrong platform and offline; no new seller dropdowns introduced by this fix. | **VISUAL REVIEW BLOCKED** — original JPG bytes unavailable, no independent reviewer or physical Android |

**Evidence limits:** [4-group committed Node test](https://github.com/bam5693/Deckplay-hq/blob/dev/hourly-trunk1/tests/security/trunk1-console-search-alias.test.cjs), 13 V8 assertions against fetched committed source **PASS**, but native Node CI, browser screenshots, signed publish/edit/buyer readback, account privacy and protected staging parity **NOT VERIFIED**. Existing T1.1/T1.2 acceptance stands; T1.3–T1.6 remain OPEN. PR #25 is unmerged; separate PR #30 hockey changes remain unintegrated. This is a search alias fix, not a complete platform taxonomy audit.


## 2026-11-01 23:30 CST — collector identity changes in EDIT (T1.3)

| Priority | Collector challenge / source | Impact, exact focused test and owner | Verified status |
|---|---|---|---|
| P1 | Tanner: vintage 1984 hockey O-Pee-Chee / Gretzky / PSA certificate → football; owner atlas 33652, 33656 | Previously retained wrong sport-specific brand, product line, year, player and certificate. T1 owns `trunk1-editor-catalog-restoration.test.cjs`; manual G owns signed seller edit→buyer readback. | **BRANCH FIX** [cf6ee9a](https://github.com/bam5693/Deckplay-hq/commit/cf6ee9aa913c04f7bfb741b6ac407730a3486041); V8 red/green PASS; staging UNKNOWN. |
| P1 | Jayden: Pokémon 151 4/102 First Edition / PSA slab → One Piece OP-17; owner atlas 33666 | Previously retained wrong card number, rarity, printing and slab identity. Same test/owners; check latest buyer search/detail and cert removal. | **BRANCH FIX**, V8 red/green PASS; signed buyer UNKNOWN. |
| P1 | Jayden: game or console editor shows card-number/decklist instructions; owner atlas 33656 | Irrelevant help makes non-card listing confusing. T1 neutral copy [0916e16](https://github.com/bam5693/Deckplay-hq/commit/0916e16436d995965711752b3b1c70816a53cc8b); focused eight-type source-DOM relevance matrix. | **BRANCH FIX**, 40 assertions PASS; actual mobile light/dark UNKNOWN. |
| P0 | O-Pee-Chee/Parkhurst/Leaf picker and vintage manufacturer versus modern Upper Deck | Major mainstream hockey coverage must not require misleading Other or misattribute vintage publisher. Integration owner to review separate PR #30 and exact vintage seller/edit/buyer check. | **NOT VERIFIED / PR #30 candidate**, not merged or deployed. |
| P1 | Native long Android selects, dark deck contrast, Cancel/Post; atlas 33652/33654/33660/33662 | Independent visual reviewer to inspect real Android-sized light/dark images and physical phone, not generated screenshot filenames alone. | **VISUAL REVIEW BLOCKED**. |

**Verification:** committed test [692eb7e](https://github.com/bam5693/Deckplay-hq/commit/692eb7e9ec43ce7284b857b3318eb19ed8cbf1f7), baseline 6/9 versus branch 9/9 in V8 Node-compatible harness; native Node/CI, signed buyer/seller, browser, mobile screenshots, physical Android and exact deployed parity NOT VERIFIED. T1.1/T1.2 remain accepted, T1.3–T1.6 open. Draft PR #25 is not live; no claim of full catalog completeness.


## 2026-11-02 01:47 CST — brand-specific product line invalidation

| Priority | Collector item / source | Impact, owner and exact check | Verified status |
| --- | --- | --- | --- |
| P1 | [Panini Prizm football](https://blog.paniniamerica.net/panini-wins-top-selling-toy-by-super-category-for-nfl-2024-prizm-football-in-circanas-global-toy-performance-awards/) vs [Topps Chrome baseball](https://www.topps.com/products/2024-topps-chrome-baseball-hobby-box) | A brand change previously kept the old product line, making buyer metadata inconsistent. T1 owner: `tests/security/trunk1-brand-product-line-switch.test.cjs` seller create/edit and buyer latest classification. | **FIXED BRANCH** [3919879](https://github.com/bam5693/Deckplay-hq/commit/3919879785e2e4844bb6c370508dc81b6568b04c), [3149898](https://github.com/bam5693/Deckplay-hq/commit/31498983d2b6c117178a74c9c225ad57f732396d); 4/4 V8 Node-compatible checks, signed staging **UNKNOWN**. |
| P1 | Pro Set/Pacific custom brand; prior vintage evidence in checkpoint | Changing a custom brand retained old brand-specific line. T1 owner: same focused custom-brand change assertion. | **FIXED BRANCH / V8 PASS**; no actual signed publish/edit/buyer readback. |
| P0 | O-Pee-Chee/Parkhurst/Leaf, vintage manufacturer attribution | Mainstream hockey brand options and modern vs vintage attribution still need integration review; T1 owner + manual G acceptance. | **SEPARATE PR #30 candidate**, not claimed deployed. |
| P1 | Owner atlas 33652 brand native select, 33656 category duplication, 33660 Cancel/Post | Independent reviewer must inspect real Android-sized light/dark screens and run cold seller→buyer path. | **UX BLOCKED**; screenshot bytes, browser, physical Android and signed buyer/seller not inspected. |

This fix adds no required question or new catalog entries. Eight-type guard is **source-only**, not eight browser journeys. T1.1/T1.2 accepted; T1.3–T1.6 OPEN. No shared staging or production changes.


## 2026-11-02 15:28 CST — T1.4 edit price scope / collector UX

| Priority | Collector challenge / source | Owner + exact focused check | Status |
| --- | --- | --- | --- |
| P1 | Tanner edits a 3-game lot; edit modal previously said only `Asking price ($)`, unlike seller creation; owner 33658/33660 quantity/footer concerns. | T1: `tests/security/trunk1-edit-whole-lot-price-scope.test.cjs` + signed lot edit → buyer detail/offer context. | **BRANCH FIX** [9d796ee](https://github.com/bam5693/Deckplay-hq/commit/9d796ee6170f502c856b97fa8945f4afed8b696d), V8 5/5, staging/independent UX **UNKNOWN**. |
| P0 | Historical duplicate Type/Category, dark deck panel, long native select and Cancel inconsistencies (33656/33662/33660). | T1 + independent reviewer: 8-type 360px mobile light/dark cold journeys. | Earlier branch candidates; **VISUAL REVIEW BLOCKED**. |
| P0 | Vintage O-Pee-Chee/Parkhurst/Leaf and PR #30 overlap. | T1 + integration: signed vintage publish/edit/buyer readback without modern manufacturer inference. | **PENDING integration / NOT VERIFIED**. |
| P1 | Remaining major Pokémon/One Piece/other TCG, sport and hardware taxonomy. | T1: verified official sources and single shared seller→buyer taxonomy; scoped signed checks. | **PARTIAL / UNKNOWN**. |

The changed editor price label applies to all eight types without adding required fields. Tanner/Jayden scenarios and 5/5 helper tests are **source-only**; no actual mobile light/dark screenshots, original owner JPG inspection, native Node/browser run, independent reviewer, physical Android, real signed seller/buyer or deployed asset parity. **T1.3–T1.6 not accepted; T1.1/T1.2 retained.**
