'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// Exercise the actual inline Wanted metadata parser, not a duplicate test implementation.
const html = fs.readFileSync(path.join(__dirname, '../../index.html'), 'utf8');
const source = html.match(/function wantedMetadata\(post\)\{[\s\S]*?\n\}/)?.[0];
assert.ok(source, 'Wanted metadata parser must be present');
const parse = vm.runInNewContext(source + '; wantedMetadata', {});

const wanted = (meta, note = 'Looking for this printing') => ({
  details: note + '\\n[DeckPlay match: ' + JSON.stringify(meta) + ']'
});
const plain = value => JSON.parse(JSON.stringify(value));

test('exact Wanted metadata survives closing brackets inside set and variant names', () => {
  for (const meta of [
    { set: 'Scarlet & Violet [SV]', cardNumber: '123/198', variant: 'Regular' },
    { set: 'OP-05', cardNumber: 'OP05-119', variant: 'Special [SP]' },
    { set: 'My "Promo" [A]', cardNumber: 'X-001', variant: 'Parallel' }
  ]) {
    assert.deepEqual(plain(parse(wanted(meta))), meta);
  }
});

test('the generated final metadata wins over example markers in customer notes', () => {
  const meta = { cardNumber: 'OP05-119', variant: 'Manga Rare' };
  assert.deepEqual(plain(parse(wanted(meta, 'Example [DeckPlay match: {"cardNumber":"wrong"}]'))), meta);
});

test('malformed or non-object Wanted metadata cannot invent an exact match', () => {
  assert.equal(parse({ details: '[DeckPlay match: {"set":"SV [oops"}' }), null);
  assert.equal(parse({ details: '[DeckPlay match: 42]' }), null);
  assert.equal(parse({ details: 'Looking for a card without exact fields' }), null);
});
