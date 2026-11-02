'use strict';
// Focused T1.3 buyer readback regression. Local source contract, not deployed
// authenticated staging, an independent visual review or physical Android.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const html = fs.readFileSync(path.join(__dirname, '../../index.html'), 'utf8');
const source = html.match(/function listingBuyerSpecifics\(item\)\{[\s\S]*?\n\}/)?.[0];
assert.ok(source, 'buyer details helper exists in committed source');
const escapeHtml = value => String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const buyer = vm.runInNewContext('(' + source + ')', { escapeHtml });
const detail = (rawCategory, game, description) => buyer({ rawCategory, game, description });
const classified = lines => '[Listing classification]\n' + lines.join('\n') + '\n[End classification]';

test('Jayden: buyer sees exact Pokémon era but never legacy unknown set or variant as a release', () => {
  const result = detail('trading_cards', 'pokemon', classified([
    'Era: Scarlet & Violet', 'Set: Other / unknown', 'Variant: Other', 'Card number: 199/165',
  ]));
  assert.match(result, /Era:<\/dt>.*Scarlet &amp; Violet/);
  assert.match(result, /Card number:<\/dt>.*199\/165/);
  assert.doesNotMatch(result, /Set:<\/dt>|Variant:<\/dt>|Other/);
});

test('Tanner: vintage hockey placeholder brand is not displayed as an exact manufacturer', () => {
  const result = detail('trading_cards', 'sports_cards', classified([
    'Sport: Hockey', 'Sports brand: Other / Unknown', 'Year: 1984', 'Player: Wayne Gretzky',
  ]));
  assert.doesNotMatch(result, /Brand:<\/dt>|Other/);
  assert.match(result, /Hockey/);
  assert.match(result, /Wayne Gretzky/);
});

test('Tanner: genuine vintage custom O-Pee-Chee and modern brand are retained', () => {
  for (const brand of ['O-Pee-Chee', 'Parkhurst', 'Leaf', 'Upper Deck']) {
    const result = detail('trading_cards', 'sports_cards', classified(['Sports brand: ' + brand]));
    assert.ok(result.includes(brand), 'buyer must see ' + brand);
  }
});

test('Jayden: genuine set/variant survive and seller-supplied markup is escaped', () => {
  const result = detail('trading_cards', 'pokemon', classified([
    'Era: Scarlet & Violet', 'Set: 151', 'Variant: Special Illustration Rare',
    'Card number: 199/165', 'Edition / printing: <script>alert(1)</script>',
  ]));
  for (const exact of ['Scarlet &amp; Violet', '151', 'Special Illustration Rare', '199/165'])
    assert.ok(result.includes(exact), exact);
  assert.ok(!result.includes('<script>'));
  assert.ok(result.includes('&lt;script&gt;'));
});

test('older legacy rows with no edited classification do not assert unknown set or brand', () => {
  assert.doesNotMatch(detail('trading_cards', 'pokemon', 'Set: Other\nVariant: Other / unknown'), /<dt[^>]*>Set:|<dt[^>]*>Variant:/);
  assert.doesNotMatch(detail('trading_cards', 'sports_cards', 'Brand: Other / Unknown\nYear: 1984'), /<dt[^>]*>Brand:/);
});

test('eight listing types: no TCG-only metadata on game, console, figure or other', () => {
  const cases = [
    ['single', 'trading_cards', 'pokemon'],
    ['deck', 'trading_cards', 'one_piece'],
    ['lot', 'trading_cards', 'sports_cards'],
    ['sealed', 'trading_cards', 'pokemon'],
    ['game', 'video_games', ''],
    ['console', 'consoles', ''],
    ['figure', 'collectibles', ''],
    ['other', 'other', ''],
  ];
  for (const [type, category, game] of cases) {
    const result = detail(category, game, classified([
      'Era: Scarlet & Violet', 'Set: Other', 'Variant: Other', 'Platform: Nintendo Switch 2',
    ]));
    if (category !== 'trading_cards') assert.doesNotMatch(result, /<dt[^>]*>(Era|Set|Variant):/, type);
    if (category === 'video_games') assert.match(result, /Nintendo Switch 2/, type);
    if (category === 'trading_cards') assert.doesNotMatch(result, /<dt[^>]*>(Set|Variant):/, type);
  }
});
