// Focused T1.4 seller-editor price scope: no real payment, no DB writes.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../../listing-editor.js'), 'utf8');
const match = source.match(/ function updatePriceScope\(\)\{[\s\S]*?\n \}\n form\.addEventListener\('input'/);
assert.ok(match, 'seller editor must include a live whole-listing price scope helper');
const helper = match[0].replace(/\n form\.addEventListener\('input'$/, '');
assert.match(source, /Asking price for everything included \(\$\)/);
assert.match(source, /id="editListingPrice"[^>]*aria-describedby="editListingPriceScopeHelp"/);

function renderScope({saved = null, enabled = false, quantity = '1', unit = 'items', contents = ''} = {}) {
 const help = {textContent: ''};
 const fields = {
  editListingPriceScopeHelp: help,
  editClassificationEnabled: {checked: enabled},
  editAttribute_listingIncludedQuantity: {value: quantity},
  editAttribute_listingQuantityUnit: {value: unit},
  editAttribute_listingContentsList: {value: contents}
 };
 const document = {getElementById: id => fields[id]};
 const listingContentsValues = (q, u, c) => {
  if (!/^[1-9]\\d*$/.test(q) || !u || c === 'invalid') throw Error('invalid quantity');
  return {quantity: Number(q), unit: u};
 };
 const listingDisclosedQuantity = d => d === 'saved-lot' ? {amount: 3, unit: 'games'} : null;
 const fn = new Function('document', 'listingContentsValues', 'listingDisclosedQuantity', 'record', helper + '\nreturn updatePriceScope;')(
  document, listingContentsValues, listingDisclosedQuantity, saved ? {description: saved} : null
 );
 fn();
 return help.textContent;
}

test('existing three-game lot edit displays total-lot price, not unit price', () => {
 const note = renderScope({saved: 'saved-lot'});
 assert.match(note, /3 games included/);
 assert.match(note, /not per item/);
 assert.match(note, /Shipping, taxes and fees are not calculated/);
});
test('editing included quantity updates the seller-facing price scope', () => {
 const note = renderScope({saved: 'saved-lot', enabled: true, quantity: '5', unit: 'cards'});
 assert.match(note, /5 cards included/);
 assert.doesNotMatch(note, /3 games/);
});
test('invalid quantity never produces a confident lot count', () => {
 const note = renderScope({saved: 'saved-lot', enabled: true, quantity: 'several', unit: 'cards'});
 assert.match(note, /Review the included quantity/);
 assert.doesNotMatch(note, /3 games|several cards included/);
});
test('legacy listing without quantity stays honest and warns about unknown charges', () => {
 const note = renderScope({saved: 'legacy'});
 assert.match(note, /entire listing/);
 assert.match(note, /fees are not calculated/);
 assert.doesNotMatch(note, /\\d+ items included/);
});
test('single item still means one whole listing, not a unit-price offer', () => {
 const note = renderScope({enabled: true, quantity: '1', unit: 'deck'});
 assert.match(note, /entire listing/);
 assert.match(note, /not per item/);
});
