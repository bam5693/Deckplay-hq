const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const html = fs.readFileSync('index.html', 'utf8');
const start = html.indexOf('function safeCollectionUrl(');
const end = html.indexOf('async function showPublicProfile(', start);
assert.ok(start >= 0 && end > start, 'Expected public collection helpers');
const helpers = html.slice(start, end);

function collectionContext() {
  const context = {
    URL,
    currentUser: {id: 'buyer'},
    escapeHtml: value => String(value ?? '').replace(/[&<>"']/g, char => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[char])
  };
  vm.runInNewContext(helpers, context);
  return context;
}

test('malformed legacy collection entries are skipped without hiding later valid links', () => {
  const context = collectionContext();
  const valid = {url: 'https://collection-site.org/cards', label: '<My Cards>'};
  const profile = {collection_links: [null, {}, false, valid], collection_inquiry_mode: 'trades'};
  const links = context.publicCollectionLinks(profile);
  assert.equal(links.length, 1);
  assert.equal(links[0].url, valid.url);
  const html = context.publicCollectionHtml(profile, 'seller', false);
  assert.match(html, /collection-site\.org\/cards/);
  assert.match(html, /&lt;My Cards&gt;/);
  assert.match(html, /Ask about a trade/);
});

test('unsafe URLs and malformed consent cannot create links or inquiry actions', () => {
  const context = collectionContext();
  assert.deepEqual(Array.from(context.publicCollectionLinks({collection_links: [{url: 'http://example.org', label: 'bad'}]})), []);
  const link = {url: 'https://collection-site.org/cards', label: 'Cards'};
  assert.doesNotMatch(context.publicCollectionHtml({collection_links: [link], collection_inquiry_mode: 'off'}, 'seller', false), /data-collection-inquiry/);
  assert.doesNotMatch(context.publicCollectionHtml({collection_links: [link], collection_inquiry_mode: 'trades'}, 'seller', true), /data-collection-inquiry/);
});

test('usable-link count is capped at three after filtering, and empty links preserve ordinary contact', () => {
  const context = collectionContext();
  const links = Array.from({length: 4}, (_, i) => ({url: 'https://c' + i + '.example.org/cards', label: 'Cards ' + i}));
  assert.equal(context.publicCollectionLinks({collection_links: links}).length, 3);
  assert.equal(context.publicCollectionLinks({collection_links: [null, {}]}).length, 0);
  assert.match(html, /!publicCollectionLinks\(p\)\.length\|\|listings\.length/);
});
