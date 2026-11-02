const { test, expect, devices } = require('@playwright/test');
const { signIn, seedListing, cleanup, marker } = require('../helpers/staging.cjs');

// Staging-only signed transaction: one disposable seller and one separate buyer.
// Only the exact TEST ONLY BOT marker is created/cleaned. No production access.
test('T1.3 signed seller metadata edit reaches a separate buyer without stale values', async ({ page, browser }) => {
  test.setTimeout(110000);
  await signIn(page, 'SELLER');
  const title = marker();
  let listingId = null, buyerContext = null;
  try {
    const safety = await page.evaluate(() => ({
      origin: location.origin, project: SUPABASE_URL, account: currentUser?.email
    }));
    expect(safety).toEqual({
      origin: 'https://deckplay-hq-staging.cstivers56.workers.dev',
      project: 'https://prrrzeelltmyugssqnzk.supabase.co',
      account: 'deckplay-seller@deckplay.test'
    });
    const original = 'TEST ONLY collector notes: carefully sleeved.\n\n'
      + '[Listing classification]\nSet: Base Set\nCard number: 4/102\n'
      + 'Card condition: Lightly Played (LP)\n[End classification]';
    listingId = await seedListing(page, title, {
      category: 'trading_cards', product_type: 'single', tcg_game: 'pokemon',
      description: original, condition: 'used'
    });

    await page.evaluate(id => listingEditor.open(id), listingId);
    await expect(page.locator('#editListingTitle')).toHaveValue(title);
    await page.locator('#editListingClassification summary').click();
    await page.locator('#editClassificationEnabled').check();
    // The newly selected set supersedes the stale number and printing.
    await page.locator('#editAttribute_tcgCustomSet').fill('151');
    await page.locator('#editAttribute_tcgCardNumber').fill('199/165');
    await page.locator('#editAttribute_tcgCustomVariant').fill('Special Illustration Rare');
    await page.locator('#editAttribute_tcgRarity').fill('Special Illustration Rare');
    await page.locator('#editAttribute_tcgEdition').fill('English release');
    await page.locator('#editAttribute_cardCondition').selectOption('near_mint');
    await page.locator('#editListingDescription').fill('TEST ONLY collector notes: carefully sleeved. Tiny corner nick shown in photos.');
    await page.locator('#saveListingEdits').click();
    await expect(page.locator('#editListingModal')).not.toHaveClass(/open/, { timeout: 20000 });

    const saved = await page.evaluate(async id => {
      const { data, error } = await supabaseClient.from('listings')
        .select('id,title,description,tcg_game,category,condition,seller_id')
        .eq('id', id).single();
      if (error) throw Error(error.message);
      return data;
    }, listingId);
    expect(saved.title).toBe(title);
    expect(saved.tcg_game).toBe('pokemon');
    expect(saved.seller_id).toBe(await page.evaluate(() => currentUser.id));
    for (const value of ['Set: 151', 'Card number: 199/165', 'Special Illustration Rare',
      'Card condition: Near Mint', 'Tiny corner nick']) {
      expect(saved.description, value).toContain(value);
    }
    expect(saved.description).not.toContain('Base Set');
    expect(saved.description).not.toContain('4/102');

    // Exercise a real mobile viewport/touch-enabled buyer rather than a desktop-sized tab.
    buyerContext = await browser.newContext({
      ...devices['Pixel 7'],
      baseURL: process.env.DECKPLAY_STAGING_URL,
      httpCredentials: { username: 'deckplay', password: process.env.DECKPLAY_STAGING_ACCESS_PASSWORD },
      ignoreHTTPSErrors: !!process.env.CODEX_NETWORK_PROXY_ACTIVE
    });
    const buyer = await buyerContext.newPage();
    await signIn(buyer, 'BUYER');
    expect(await buyer.evaluate(() => currentUser?.email)).toBe('deckplay-buyer@deckplay.test');
    await buyer.evaluate(async () => { showMainMarketplace(); await loadListings(); });
    await buyer.locator('#search').fill(title);
    const card = buyer.locator('#grid .card').filter({ has: buyer.locator('[data-view="' + listingId + '"]') });
    await expect(card).toHaveCount(1, { timeout: 16000 });
    await card.locator('[data-view]').click();
    await expect(buyer.locator('#detailTitle')).toHaveText(title);
    const details = buyer.locator('#detailContent');
    for (const expected of ['151', '199/165', 'Special Illustration Rare',
      'Near Mint', 'Tiny corner nick']) {
      await expect(details).toContainText(expected);
    }
    await expect(details).not.toContainText('Base Set');
    await expect(details).not.toContainText('4/102');
    // Buyer cannot change the seller's asking price, even when signed in.
    const attempted = await buyer.evaluate(async id => {
      const { data, error } = await supabaseClient.from('listings')
        .update({ price: 0.01 }).eq('id', id).select('id');
      return { updated: data?.length || 0, denied: !!error };
    }, listingId);
    expect(attempted.updated).toBe(0);
    const actual = await page.evaluate(async id => {
      const { data, error } = await supabaseClient.from('listings')
        .select('price').eq('id', id).single();
      if (error) throw Error(error.message);
      return Number(data.price);
    }, listingId);
    expect(actual).toBe(25);
  } finally {
    if (buyerContext) await buyerContext.close();
    if (listingId) {
      await page.evaluate(() => listingEditor.reset());
      await cleanup(page, title);
      const leftovers = await page.evaluate(async title => {
        const { data, error } = await supabaseClient.from('listings')
          .select('id').eq('title', title).eq('seller_id', currentUser.id);
        if (error) throw Error(error.message);
        return data?.length || 0;
      }, title);
      expect(leftovers, 'synthetic listing must be cleaned').toBe(0);
    }
  }
});
