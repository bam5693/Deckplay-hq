'use strict';
// Trunk 1 collector-first hockey brand regression. Source-only, not deployed acceptance.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const html = fs.readFileSync(path.join(__dirname, '../../index.html'), 'utf8');
const editor = fs.readFileSync(path.join(__dirname, '../../listing-editor-classification.js'), 'utf8');
const fixture = JSON.parse(fs.readFileSync(path.join(__dirname, '../fixtures/category-catalog.json'), 'utf8'));
function helper(source, pattern, name, globals = {}) {
  const found = source.match(pattern)?.[0];
  assert.ok(found, name + ' must exist');
  return vm.runInNewContext('(' + found + ')', globals);
}
const brandValue = helper(html, /function listingSportsBrandValue\(selected,custom\)\{[^\n]*\}/, 'seller brand');
const restore = helper(editor, /function listingEditorRestoreSportsBrand\(options,saved\)\{[\s\S]*?\n\}/, 'editor brand restore');
const buyerBrand = helper(html, /function sportsListingDetail\(item,key\)\{[\s\S]*?\n\}/, 'buyer sports filter');
const buyerSpecifics = helper(html, /function listingBuyerSpecifics\(item\)\{[\s\S]*?\n\}/, 'buyer details', {escapeHtml: value => String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;')});
const currentSearch = helper(html, /function marketplaceCurrentSearchDescription\(value\)\{[\s\S]*?\n\}/, 'buyer current search');
const select = html.match(/<select id="sportsBrand">([\s\S]*?)<\/select>/)?.[1];
assert.ok(select, 'seller brand selector');
const options = [...select.matchAll(/<option(?: value="([^"]*)")?>([^<]*)<\/option>/g)].map(match => ({value: match[1] ?? match[2]}));

test('Tanner: major hockey brands are directly selectable and match the one seller catalog fixture', () => {
  const actual = options.map(option => option.value).filter(Boolean);
  assert.deepEqual(actual, fixture.controls.sportsBrand.map(option => option.value));
  for (const brand of ['O-Pee-Chee', 'Parkhurst', 'Leaf', 'Upper Deck']) {
    assert.equal(actual.filter(value => value === brand).length, 1, brand + ' should be selectable exactly once');
    assert.equal(brandValue(brand, 'old custom'), brand);
  }
  assert.equal(actual.filter(value => value === 'Other / Unknown').length, 1);
});

test('Tanner: vintage O-Pee-Chee stays O-Pee-Chee, not modern Upper Deck, on editor reopening', () => {
  for (const brand of ['O-Pee-Chee', 'Parkhurst', 'Leaf']) {
    const restored = restore(options, brand);
    assert.deepEqual(JSON.parse(JSON.stringify(restored)), {selected: brand, custom: ''});
    assert.equal(brandValue(restored.selected, restored.custom), brand);
  }
  assert.deepEqual(JSON.parse(JSON.stringify(restore(options, 'Wild Card'))), {selected:'Other / Unknown', custom:'Wild Card'});
});

test('Jayden: buyer search and details show exact vintage brand/year and preserve product-line distinction', () => {
  const description = '[Sports Cards]\nSport: Hockey\nBrand: O-Pee-Chee\nYear: 1984\nPlayer: Wayne Gretzky\nProduct line: Base';
  const item = {description, rawCategory:'trading_cards', game:'sports_cards'};
  assert.equal(buyerBrand(item, 'Brand'), 'o-pee-chee');
  const details = buyerSpecifics(item);
  assert.match(details, /O-Pee-Chee/);
  assert.match(details, /1984/);
  assert.match(details, /Base/);
  assert.doesNotMatch(details, /Upper Deck/);
});

test('Tanner and Jayden: edited Parkhurst replaces old Upper Deck in buyer search/filter/detail', () => {
  const description = '[Sports Cards]\nSport: Hockey\nBrand: Upper Deck\nYear: 2023\nPlayer: Test player\n\n[Listing classification]\nSport: Hockey\nSports brand: Parkhurst\nProduct line: Champions\nYear: 2024\nPlayer: Test player\n[End classification]';
  const item = {description, rawCategory:'trading_cards', game:'sports_cards'};
  assert.equal(buyerBrand(item, 'Brand'), 'parkhurst');
  assert.match(currentSearch(description), /Sports brand: Parkhurst/);
  assert.doesNotMatch(currentSearch(description), /Brand: Upper Deck/);
  const details = buyerSpecifics(item);
  assert.match(details, /Parkhurst/);
  assert.match(details, /Champions/);
  assert.doesNotMatch(details, /Upper Deck/);
});

test('Eight-type listing UX guard is present, but is not a rendered mobile or signed journey', () => {
  for (const type of ['single','deck','lot','sealed','game','console','figure','other']) {
    assert.match(html, new RegExp('<option value="'+type+'">'));
  }
  assert.match(html, /id="listingCategoryChoice" hidden/);
  assert.match(html, /type!=="other"/);
  assert.match(html, /effectiveCategory==="video_games"/);
});
