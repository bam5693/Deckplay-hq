'use strict';
// Focused Trunk 1 collector alias regression; source-level only, not staging acceptance.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const html = fs.readFileSync(path.join(__dirname, '../../index.html'), 'utf8');
const sourceFunction = (name) => {
  const match = html.match(new RegExp('function '+name+'\\([^\\n]*?\\)\\{[^\\n]*\\}'));
  assert.ok(match, name + ' exists in seller/buyer source');
  return vm.runInNewContext('(' + match[0] + ')', { marketplaceSearchText: normalizer, sportsListingDetail: sportsDetail });
};
const normSource = html.match(/function marketplaceSearchText\(value\)\{[^\n]*\}/)?.[0];
assert.ok(normSource, 'marketplace normalizer exists');
const normalizer = vm.runInNewContext('(' + normSource + ')');
const sportsSource = html.match(/function sportsListingDetail\(item,key\)\{[\s\S]*?\n\}/)?.[0];
assert.ok(sportsSource, 'sports classification helper exists');
const sportsDetail = vm.runInNewContext('(' + sportsSource + ')');
const brandMatches = sourceFunction('marketplaceSportsBrandMatches');
const currentSearchSource = html.match(/function marketplaceCurrentSearchDescription\(value\)\{[\s\S]*?\n\}/)?.[0];
assert.ok(currentSearchSource);
const currentSearch = vm.runInNewContext('(' + currentSearchSource + ')');
const oldHockey = '[Sports Cards]\nSport: Hockey\nBrand: O-Pee-Chee\nYear: 1984\nPlayer: Wayne Gretzky';
const editedHockey = '[Sports Cards]\nSport: Hockey\nBrand: Upper Deck\nYear: 2023\n\n[Listing classification]\nSport: Hockey\nSports brand: O-Pee-Chee\nYear: 1984\nPlayer: Wayne Gretzky\n[End classification]';
const matchesSearch = (description, query) => {
  const corpus = normalizer(currentSearch(description));
  return normalizer(query).trim().split(/\s+/).every(term => corpus.includes(term));
};
test('Tanner: OPC, O Pee Chee and hyphenated brand all find the vintage hockey listing', () => {
  for (const alias of ['OPC', 'opc', 'O Pee Chee', 'O-Pee-Chee']) {
    assert.ok(matchesSearch(oldHockey, alias), 'free search '+alias);
    assert.ok(brandMatches({description: oldHockey}, alias), 'brand filter '+alias);
  }
});
test('Tanner: changed brand uses latest edited identity, never superseded Upper Deck', () => {
  const item = {description: editedHockey};
  assert.ok(matchesSearch(editedHockey, 'OPC'));
  assert.ok(brandMatches(item, 'OPC'));
  assert.equal(brandMatches(item, 'Upper Deck'), false);
  assert.equal(matchesSearch(editedHockey, 'Upper Deck'), false);
});
test('Jayden: unrelated Leaf, Parkhurst and Panini are not OPC matches', () => {
  for (const brand of ['Leaf', 'Parkhurst', 'Panini']) {
    const item = {description: '[Sports Cards]\nSport: Hockey\nBrand: '+brand};
    assert.equal(brandMatches(item, 'OPC'), false);
    assert.equal(matchesSearch(item.description, 'OPC'), false);
  }
});
test('Existing One Piece and console shorthand aliases remain intact', () => {
  assert.equal(normalizer('OP-17'), normalizer('OP17'));
  assert.equal(normalizer('EB-05'), normalizer('EB05'));
  assert.equal(normalizer('SNES'), normalizer('Super Nintendo'));
  assert.equal(normalizer('PS5'), normalizer('PlayStation 5'));
});
test('Marketplace buyer render wires alias-aware search and brand filter', () => {
  assert.match(html, /const terms=marketplaceSearchText\(query\)/);
  assert.match(html, /marketplaceCurrentSearchDescription\(item.description\)/);
  assert.match(html, /if\(brand\)list=list.filter\(item=>marketplaceSportsBrandMatches\(item,brand\)\)/);
});

test('Jayden: One Piece card ID OP07-002 and ST31-001 are found with spaced collector input', () => {
  assert.equal(normalizer('OP07-002'), normalizer('OP07 002'));
  assert.equal(normalizer('OP-07-002'), normalizer('OP07-002'));
  assert.equal(normalizer('ST31-001'), normalizer('ST31 001'));
  assert.ok(matchesSearch('Card number: OP07-002', 'OP07 002'));
  assert.ok(matchesSearch('Card number: ST31-001', 'ST31 001'));
  assert.equal(matchesSearch('Card number: OP07-002', 'OP07 003'), false);
  assert.equal(normalizer('OP17'), normalizer('OP-17'));
});
