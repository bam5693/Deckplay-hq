'use strict';
// Collector-first T1.3 source/fixture/buyer readback regression; no staging claims.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '../../index.html'), 'utf8');
const catalog = JSON.parse(fs.readFileSync(path.join(__dirname, '../fixtures/category-catalog.json'), 'utf8'));
const names = ['Ascended Heroes', 'Perfect Order', 'Chaos Rising', 'Pitch Black'];
function between(start, end) {
  const a = html.indexOf(start), b = html.indexOf(end, a + start.length);
  assert.ok(a >= 0 && b > a, 'source boundaries exist: ' + start);
  return html.slice(a, b);
}
const sets = vm.runInNewContext(between('const deckplaySets=', 'function deckplayFillOptions') + '\ndeckplaySets');
const pokemon = catalog.dependent.find(row => row.game === 'pokemon');
const mega = pokemon.sets.find(row => row.era === 'Mega Evolution').options.map(row => row.value);
const buyerSpecifics = vm.runInNewContext(
  between('function listingBuyerSpecifics(item){', 'function showDetails(item){') + '\nlistingBuyerSpecifics',
  {escapeHtml: s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;')}
);
const searchDescription = vm.runInNewContext(
  between('function marketplaceCurrentSearchDescription(value){', '// Keep active filters visible') +
  '\nmarketplaceCurrentSearchDescription'
);
const normalize = vm.runInNewContext(
  '(' + html.match(/function marketplaceSearchText\\(value\\)\\{[^\\n]*\\}/)?.[0] + ')'
);

test('seller and canonical catalog agree on the four released Mega Evolution expansions', () => {
  assert.deepEqual(Array.from(sets.pokemon['Mega Evolution']), mega);
  for (const name of names) {
    assert.equal(mega.filter(v => v === name).length, 1, name);
  }
  assert.equal(mega.at(-1), 'Other / unknown');
  assert.ok(mega.includes('Mega Evolution') && mega.includes('Phantasmal Flames'));
  assert.ok(!mega.includes('Delta Reign'), 'unreleased November 6 expansion not added prematurely');
});

test('seller set values survive synthetic published buyer detail without being mistaken for era or brand', () => {
  for (const name of names) {
    const listing = {rawCategory: 'trading_cards', game: 'pokemon',
      description: 'Era: Mega Evolution\\nSet: ' + name + '\\nCard number: 004/102\\nVariant: Holo'};
    const detail = buyerSpecifics(listing);
    assert.ok(detail.includes('Set:</dt><dd') && detail.includes(name), name);
    assert.ok(detail.includes('Era:</dt><dd') && detail.includes('Mega Evolution'), name);
    assert.ok(!detail.includes('Brand:</dt>'), 'no invented manufacturer');
    const haystack = normalize(listing.description);
    assert.ok(haystack.includes(normalize(name)), name + ' buyer search text');
  }
});

test('latest seller edit wins over stale original set for buyer search and details', () => {
  const description = 'Era: Mega Evolution\\nSet: Phantasmal Flames\\nSeller note: factory sealed' +
    '\\n[Listing classification]\\nEra: Mega Evolution\\nSet: Ascended Heroes\\nCard number: 001/217\\n[End classification]';
  const current = searchDescription(description);
  assert.ok(current.includes('Set: Ascended Heroes'));
  assert.ok(!current.includes('Set: Phantasmal Flames'));
  assert.ok(current.includes('Seller note: factory sealed'));
  const detail = buyerSpecifics({rawCategory: 'trading_cards', game: 'pokemon', description});
  assert.ok(detail.includes('Ascended Heroes') && !detail.includes('Phantasmal Flames'));
});

test('non-Pokémon catalog paths remain independent', () => {
  assert.ok(sets.one_piece['Main booster sets'].some(x => x.startsWith('OP-17')));
  assert.ok(sets.magic['Universes Beyond'].includes('Magic: The Gathering—FINAL FANTASY'));
  assert.ok(!sets.one_piece['Main booster sets'].includes('Ascended Heroes'));
});
