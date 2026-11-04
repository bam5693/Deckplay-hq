const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.resolve(__dirname, '../../index.html'), 'utf8');
const start = source.indexOf('function profileSaveMatches(');
const end = source.indexOf('\ndocument.getElementById("profileForm").addEventListener', start);
assert.ok(start >= 0 && end > start, 'Find the exact profile save readback comparator');
const helper = source.slice(start, end);

function matches(confirmed, payload) {
  return vm.runInNewContext('(' + helper + ')(confirmed,payload)', {confirmed, payload, JSON});
}

const payload = {
  username: 'collector_1', display_name: 'collector_1', bio: 'My collection',
  favorite_tcg: 'One Piece', location_label: 'Arkansas',
  collection_inquiry_mode: 'trades',
  collection_links: [{label: 'Cards', url: 'https://example.org/cards'}],
  avatar_url: 'https://example.org/avatar.webp'
};

test('profile save timeout readback confirms the exact owner payload', () => {
  assert.equal(matches({...payload}, payload), true);
  assert.equal(matches({...payload, collection_links: [...payload.collection_links]}, payload), true);
});

test('profile save timeout readback rejects partial or changed profile settings', () => {
  for (const mismatch of [
    {...payload, username: 'other'},
    {...payload, display_name: 'other'},
    {...payload, collection_inquiry_mode: 'off'},
    {...payload, collection_links: []},
    {...payload, avatar_url: 'https://example.org/old.webp'},
    null
  ]) assert.equal(matches(mismatch, payload), false);
});

test('profile upsert timeout is bounded and verifies the signed-in owner before success', () => {
  const form = source.slice(source.indexOf('document.getElementById("profileForm").addEventListener("submit"'), end + 5000);
  assert.match(form, /readMarketplaceRequest\(supabaseClient\.from\("profiles"\)\.upsert\(profilePayload,\{onConflict:"id"\}\),10000\)/);
  assert.match(form, /\.eq\("id",userId\)\.maybeSingle\(\),8000\)/);
  assert.match(form, /if\(confirmation\.error\|\|!profileSaveMatches\(confirmation\.data,profilePayload\)\)/);
  assert.match(form, /We could not confirm whether your changes saved/);
  assert.match(form, /saveActive\(\)/);
});
