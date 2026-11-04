'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const html = readFileSync(join(__dirname, '../../index.html'), 'utf8');
const offerHandler = html.split('\n').find(line =>
  line.includes('document.getElementById("detailContent").addEventListener("click",e=>{const b=e.target.closest("[data-price-offer-id]")')
);

function openOffer(disclosedQuantity) {
  assert.ok(offerHandler, 'the real listing-detail offer handler must be present');
  let onClick;
  const opened = [];
  const nodes = {
    priceOfferContext: { textContent: '' },
    priceOfferAmount: { value: '', addEventListener: () => {} },
    priceOfferStatus: { textContent: '' },
    detailContent: { addEventListener: (_event, handler) => { onClick = handler; } },
  };
  const items = [{
    databaseId: 'fixture-lot',
    sellerId: 'seller-id',
    n: '1983-84 O-Pee-Chee four-card lot',
    p: 45.5,
    description: '[Listing contents]\nQuantity included: 4\nUnit: cards\n[End listing contents]',
  }];
  const setup = new Function(
    'document', 'currentUser', 'items', 'listingDisclosedQuantity', 'openModal',
    'let priceOfferListingId=null,priceOfferContextVersion=0;' + offerHandler
  );
  setup(
    { getElementById: id => nodes[id] },
    { id: 'buyer-id' },
    items,
    () => disclosedQuantity,
    id => opened.push(id)
  );
  onClick({ target: { closest: () => ({ dataset: { priceOfferId: 'fixture-lot' } }) } });
  return { opened, context: nodes.priceOfferContext.textContent, amount: nodes.priceOfferAmount.value };
}

test('buyer offer dialog labels the amount as the full listing price', () => {
  assert.match(html, /<label for="priceOfferAmount">Your offer for the full listing \(USD\)<\/label>/);
  assert.match(html, /id="priceOfferScopeHelp"[^>]*>Offers cover everything included, not each item\./);
  assert.match(html, /Shipping, taxes and fees are not calculated\. DeckPlay HQ does not collect payment\./);
  assert.match(html, /id="priceOfferAmount"[^>]*aria-describedby="priceOfferScopeHelp"/);
});

test('buyer offer context includes the disclosed lot quantity and full listing price', () => {
  const lot = openOffer({ amount: 4, unit: 'cards' });
  assert.equal(lot.opened[0], 'priceOfferModal');
  assert.equal(lot.context, '1983-84 O-Pee-Chee four-card lot · Full listing · Asking $45.50 · 4 cards included');
  assert.equal(lot.amount, '45.50');
});

test('legacy offer context stays clear without inventing a quantity', () => {
  const legacy = openOffer(null);
  assert.equal(legacy.context, '1983-84 O-Pee-Chee four-card lot · Full listing · Asking $45.50');
  assert.doesNotMatch(legacy.context, /included/);
});
