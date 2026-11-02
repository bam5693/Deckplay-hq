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
  lineWith('function validPublicStorefrontRows('),
  lineWith('listingUnavailable=!!lResult.error'),
  lineWith('wantedUnavailable=!!wResult.error'),
  lineWith('let hasMoreListings=!listingUnavailable')
].join('\n');
function classify(listingData, wantedData, listingError = null, wantedError = null) {
  return vm.runInNewContext('(function(){' + listDeclarations +
    ';return {listingUnavailable,wantedUnavailable,listingCount:listings.length,wantedCount:wanted.length,hasMoreListings}})()', {
    id: 'seller-a', pResult: {data: {username: 'seller-a'}}, lResult: {data: listingData, error: listingError},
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
  const validListing = classify([{id: 'active-a', title: 'One Piece card', seller_id: 'seller-a'}], [{id: 'wanted-a'}]);
  assert.equal(validListing.listingCount, 1);
  assert.equal(validListing.wantedCount, 1);
  assert.equal(validListing.listingUnavailable, false);
  assert.equal(validListing.wantedUnavailable, false);
  assert.equal(classify([], [], new Error('offline')).listingUnavailable, true);
  assert.equal(classify([], [], null, new Error('offline')).wantedUnavailable, true);
});

test('public-profile UI uses unavailable states and rejects malformed Wanted retry', () => {
  assert.match(html, /listingUnavailable\?"Listings unavailable"/);
  assert.match(html, /if\(listingUnavailable\)\{results\.innerHTML=/);
  assert.match(html, /data-retry-public-listings/);
  assert.match(html, /if\(error\|\|!Array\.isArray\(data\)\)throw error\|\|Error\("Wanted posts response was incomplete\."\)/);
});

// The seller's next page must not be mistaken for an empty end of inventory.
// A foreign-owner or incomplete batch must fail before any rows or offsets change.
const pageStart = html.indexOf('if(error||!validPublicStorefrontRows(data,id))throw');
const pageEnd = html.indexOf('\n    const menu=storefrontTools.querySelector', pageStart);
assert.ok(pageStart >= 0 && pageEnd > pageStart, 'Expected public seller pagination guard');
const pageGuard = html.slice(pageStart, pageEnd);
function loadPage(data, error = null) {
  const context = {data, error, id: 'seller-a', listings: [{id: 'existing', title: 'Saved card', seller_id: 'seller-a'}], nextListingOffset: 60, hasMoreListings: true};
  const code = lineWith('function validPublicStorefrontRows(') + '\n' + pageGuard;
  try { vm.runInNewContext('(function(){' + code + '})()', context); }
  catch (caught) { return {failed: true, message: String(caught), ...context}; }
  return {failed: false, ...context};
}

test('public seller pages reject incomplete and foreign inventory before advancing', () => {
  for (const data of [null, undefined, {}, [null], [{}], [{id: 'foreign', title: 'Other seller card', seller_id: 'seller-b'}]]) {
    const result = loadPage(data);
    assert.equal(result.failed, true);
    assert.equal(result.listings.length, 1);
    assert.equal(result.nextListingOffset, 60);
    assert.equal(result.hasMoreListings, true);
  }
  const valid = loadPage([{id: 'next', title: 'Sports card', seller_id: 'seller-a'}]);
  assert.equal(valid.failed, false);
  assert.equal(valid.listings.length, 2);
  assert.equal(valid.nextListingOffset, 61);
  assert.equal(valid.hasMoreListings, false);
});

test('public seller initial batch fails closed on foreign, partial or missing rows', () => {
  for (const data of [[null], [{}], [{id: 'foreign', title: 'Card', seller_id: 'seller-b'}]]) {
    assert.equal(classify(data, []).listingUnavailable, true);
  }
  assert.equal(classify([], []).listingUnavailable, false);
  assert.equal(classify([{id: 'mine', title: 'Card', seller_id: 'seller-a'}], []).listingUnavailable, false);
});


test('malformed external collection entries cannot crash a seller profile or suppress valid links', () => {
  const start = html.indexOf('function safeCollectionUrl(');
  const end = html.indexOf('// A partial seller page', start);
  assert.ok(start >= 0 && end > start, 'Expected public collection URL and rendering helpers');
  const context = {
    URL,
    currentUser: {id: 'buyer'},
    escapeHtml: value => String(value ?? '').replace(/[&<>"']/g, char => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[char])
  };
  vm.runInNewContext(html.slice(start, end), context);
  const valid = {url: 'https://collection-site.org/cards', label: '<My Cards>'};
  const profile = links => ({collection_links: links, collection_inquiry_mode: 'trades'});
  assert.equal(context.publicCollectionHtml(profile([null]), 'seller', false), '');
  const rendered = context.publicCollectionHtml(profile([null, {}, false, valid]), 'seller', false);
  assert.match(rendered, /collection-site\.org\/cards/);
  assert.match(rendered, /&lt;My Cards&gt;/);
  assert.match(rendered, /Ask about a trade/);
  assert.equal(context.publicCollectionLinks(profile([{url: 'http://collection-site.org'}])).length, 0);
  assert.equal(context.publicCollectionLinks(profile([valid, valid, valid, valid])).length, 3);
  assert.doesNotMatch(context.publicCollectionHtml({...profile([valid]), collection_inquiry_mode: 'off'}, 'seller', false), /data-collection-inquiry/);
  assert.doesNotMatch(context.publicCollectionHtml(profile([valid]), 'seller', true), /data-collection-inquiry/);
  assert.match(html, /!publicCollectionLinks\(p\)\.length\|\|listings\.length/);
});
