'use strict';
// Trunk 1 collector-first buyer search regression: local source check only.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '../../index.html'), 'utf8');
const source = html.match(/function marketplaceSearchText\(value\)\{[^\n]*\}/)?.[0];
assert.ok(source, 'buyer marketplace search normalizer is present');
const normalize = vm.runInNewContext('(' + source + ')');
const matches = (description, query) => normalize(query).trim().split(/\s+/)
  .every(term => normalize(description).includes(term));

test('Jayden: Base Set Charizard 4/102 is discoverable with normal spaced and padded collector numbers', () => {
  const description = 'Pokemon Base Set Charizard Card number: 004/102 Holo';
  for (const query of ['4/102', '004/102', '4 102', '004 102']) {
    assert.ok(matches(description, query), query);
  }
  assert.equal(matches(description, '5/102'), false);
});

test('Tanner: vintage sports seasons and years are not conflated with card fractions', () => {
  assert.notEqual(normalize('1984/85'), normalize('1984 85'));
  assert.notEqual(normalize('4/102'), normalize('5/102'));
});

test('Jayden and Tanner: previously supported One Piece, hockey and console aliases remain distinct', () => {
  assert.equal(normalize('OP07-002'), normalize('OP07 002'));
  assert.equal(normalize('OPC'), normalize('O Pee Chee'));
  assert.equal(normalize('PS5'), normalize('PlayStation 5'));
  assert.notEqual(normalize('OP07-002'), normalize('OP07-003'));
});
