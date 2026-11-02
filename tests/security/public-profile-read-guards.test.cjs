const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.resolve(__dirname, '../../index.html'), 'utf8');
const lines = html.split('\n');
const lineWith = text => {
  const line = lines.find(value => value.includes(text));
  assert.ok(line, 'Expected current public-profile source: ' + text);
  return line;
};
const blockStart = html.indexOf('if(blockResult.error||blockResult.data===undefined');
const blockEnd = html.indexOf('\n if(pResult.error)', blockStart);
assert.ok(blockStart >= 0 && blockEnd > blockStart, 'Expected public profile block preflight');
const blockGuard = html.slice(blockStart, blockEnd);

function blockResult(data, error = null, existing = []) {
  const context = {
    blockResult: {data, error}, id: 'seller-a',
    blockedCollectorIds: new Set(existing), content: {textContent: ''}
  };
  const disposition = vm.runInNewContext('(function(){' + blockGuard + ';return "allowed"})()', context);
  return {disposition, message: context.content.textContent};
}

test('public collection links and storefront never open on incomplete block verification', () => {
  for (const data of [undefined, {}, {blocked_id: 'other-seller'}]) {
    const result = blockResult(data);
    assert.equal(result.disposition, 'retry');
    assert.match(result.message, /verify blocked collectors/);
  }
  assert.equal(blockResult(null, {message: 'offline'}).disposition, 'retry');
  assert.equal(blockResult({blocked_id: 'seller-a'}).disposition, 'missing');
  assert.equal(blockResult(null, null, ['seller-a']).disposition, 'missing');
  assert.equal(blockResult(null).disposition, 'allowed');
});

const listDeclarations = [
  lineWith('listingUnavailable=!!lResult.error'),
  lineWith('wantedUnavailable=!!wResult.error'),
  lineWith('let hasMoreListings=!listingUnavailable')
].join('\n');
function classify(listingData, wantedData, listingError = null, wantedError = null) {
  return vm.runInNewContext('(function(){' + listDeclarations +
    ';return {listingUnavailable,wantedUnavailable,listingCount:listings.length,wantedCount:wanted.length,hasMoreListings}})()', {
    pResult: {data: {username: 'seller-a'}}, lResult: {data: listingData, error: listingError},
    wResult: {data: wantedData, error: wantedError}, blockResult: {data: null}, safeImageUrl: () => null
  });
}

test('missing or malformed public inventory and Wanted responses are not reported as empty', () => {
  for (const data of [null, undefined, {}]) {
    const listing = classify(data, []);
    assert.equal(listing.listingUnavailable, true);
    assert.equal(listing.listingCount, 0);
    assert.equal(listing.hasMoreListings, false);
    const wanted = classify([], data);
    assert.equal(wanted.wantedUnavailable, true);
    assert.equal(wanted.wantedCount, 0);
  }
  const validEmpty = classify([], []);
  assert.equal(validEmpty.listingUnavailable, false);
  assert.equal(validEmpty.wantedUnavailable, false);
  const validListing = classify([{id: 'active-a'}], [{id: 'wanted-a'}]);
  assert.equal(validListing.listingCount, 1);
  assert.equal(validListing.wantedCount, 1);
  assert.equal(validListing.listingUnavailable, false);
  assert.equal(validListing.wantedUnavailable, false);
  assert.equal(classify([], [], new Error('offline')).listingUnavailable, true);
  assert.equal(classify([], [], null, new Error('offline')).wantedUnavailable, true);
});

test('public-profile UI uses unavailable states and rejects malformed Wanted retry', () => {
  assert.match(html, /listingUnavailable\?"Listings unavailable"/);
  assert.match(html, /if\(listingUnavailable\)\{results\.textContent=/);
  assert.match(html, /if\(error\|\|!Array\.isArray\(data\)\)throw error\|\|Error\("Wanted posts response was incomplete\."\)/);
});
