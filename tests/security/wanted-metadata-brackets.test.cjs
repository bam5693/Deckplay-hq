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
  details: note + '\n[DeckPlay match: ' + JSON.stringify(meta) + ']'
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

const notesSource = html.match(/function wantedPublicNotes\(post\)\{[\s\S]*?\n\}/)?.[0];
const listingFieldSource = html.match(/function wantedListingField\(description,field\)\{[\s\S]*?\n\}/)?.[0];
assert.ok(notesSource && listingFieldSource, 'Wanted notes and listing classification readers must exist');
const notes = vm.runInNewContext(source + '\n' + notesSource + '; wantedPublicNotes', {});
const listingField = vm.runInNewContext(listingFieldSource + '; wantedListingField', {});

test('Wanted board keeps buyer notes containing example metadata markers', () => {
  const note = 'Need Special [SP]. Example [DeckPlay match: {"cardNumber":"fake"}]';
  assert.equal(notes(wanted({ cardNumber: 'OP05-119', variant: 'Special [SP]' }, note)), note);
  assert.equal(notes({ details: 'Plain buyer notes' }), 'Plain buyer notes');
  assert.equal(notes({ details: 'Invalid [DeckPlay match: {' }), 'Invalid [DeckPlay match: {');
});

test('Wanted matching reads the latest complete seller classification, not a stale printing', () => {
  const description = 'Card number: OP05-119\n' +
    '[Listing classification]\nCard number: OP05-119\nSet: OP-05\nVariant: Regular\n[End classification]\n' +
    '[Listing classification]\nCard number: OP05-119\nSet: OP-05\nVariant: Special [SP]\n[End classification]';
  assert.equal(listingField(description, 'Variant'), 'Special [SP]');
  assert.equal(listingField(description.replace(/\n/g, '\r\n'), 'Variant'), 'Special [SP]');
  assert.equal(listingField('Variant: Regular', 'Variant'), 'Regular');
});

test('quoted metadata examples never become exact matches or hide buyer notes', () => {
  for (const detail of [
    'Need OP05-119. Example [DeckPlay match: {"cardNumber":"FAKE"}] and more notes.',
    'Need OP05-119 [DeckPlay match: {"cardNumber":"FAKE"}]',
    'Need OP05-119\\n[DeckPlay match: {"cardNumber":"FAKE"}] and more notes.'
  ]) {
    assert.equal(parse({ details: detail }), null);
    assert.equal(notes({ details: detail }), detail);
  }
});

test('real final metadata accepts newline or legacy literal separator without displaying it', () => {
  const meta = { cardNumber: 'OP05-119', variant: 'Special [SP]' };
  const detail = 'Need Special [SP]';
  for (const separator of ['\\n', '\\r\\n', '\\\\n']) {
    const post = { details: detail + separator + '[DeckPlay match: ' + JSON.stringify(meta) + ']' };
    assert.deepEqual(plain(parse(post)), meta);
    assert.equal(notes(post), detail);
  }
  const withExample = wanted(meta, 'Example [DeckPlay match: {"cardNumber":"FAKE"}] and more');
  assert.deepEqual(plain(parse(withExample)), meta);
  assert.equal(notes(withExample), 'Example [DeckPlay match: {"cardNumber":"FAKE"}] and more');
});
