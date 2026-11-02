const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const html = fs.readFileSync(path.resolve(__dirname, '../../index.html'), 'utf8');
const helper = html.match(/function resetWantedForAccount\(owner,epoch\)\{[\s\S]*?\n\}/)?.[0];

function accountSwitchFixture(owner) {
  assert.ok(helper, 'Wanted account reset helper must exist');
  const grid = {innerHTML: '<article>Previous account blocked seller title</article>'};
  const context = {
    wantedLoadVersion: 5,
    wantedVisiblePosts: new Map([['post-1', {user_id: 'seller-blocked-by-new-user'}]]),
    wantedVisibleOwner: 'previous-user',
    wantedVisibleEpoch: 8,
    wantedVisibleBlockedIds: new Set(['old-block']),
    document: {getElementById: id => {
      assert.equal(id, 'wantedGrid');
      return grid;
    }}
  };
  vm.runInNewContext(helper + ';resetWantedForAccount(' + JSON.stringify(owner) + ',9)', context);
  return {context, grid};
}

test('switching collectors immediately hides previous Wanted authors and exact matches', () => {
  const {context, grid} = accountSwitchFixture('next-user');
  assert.equal(context.wantedLoadVersion, 6, 'invalidate in-flight previous-user reads');
  assert.equal(context.wantedVisiblePosts.size, 0);
  assert.equal(context.wantedVisibleOwner, 'next-user');
  assert.equal(context.wantedVisibleEpoch, 9);
  assert.equal(context.wantedVisibleBlockedIds.size, 0);
  assert.doesNotMatch(grid.innerHTML, /Previous account blocked seller title/);
  assert.match(grid.innerHTML, /Checking Wanted privacy/);
});

test('sign-out also clears old Wanted content instead of keeping another account on screen', () => {
  const {context, grid} = accountSwitchFixture(null);
  assert.equal(context.wantedVisibleOwner, null);
  assert.equal(context.wantedVisiblePosts.size, 0);
  assert.doesNotMatch(grid.innerHTML, /Previous account blocked seller title/);
});

test('auth transition invokes Wanted reset and failed block preflight has an actionable retry', () => {
  const switchStart = html.indexOf('function syncInboxDraftUser(){');
  const switchEnd = html.indexOf('function rememberInboxDraft(){', switchStart);
  assert.ok(switchStart >= 0 && switchEnd > switchStart);
  const switchCode = html.slice(switchStart, switchEnd);
  assert.match(switchCode, /resetWantedForAccount\(id,listingAccountVersion\)/);
  const authStart = html.indexOf('function applyDeckplayAuthSession(');
  const authEnd = html.indexOf('supabaseClient.auth.onAuthStateChange(', authStart);
  assert.ok(authStart >= 0 && authEnd > authStart);
  const authCode = html.slice(authStart, authEnd);
  assert.match(authCode, /Wanted posts are hidden/);
  assert.match(authCode, /data-retry-wanted/);
});
