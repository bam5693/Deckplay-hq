const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const html = fs.readFileSync('index.html', 'utf8');
const start = html.indexOf('async function showPublicProfile(');
const end = html.indexOf('\nasync function ', start + 10);
assert.ok(start >= 0 && end > start, 'Expected public profile loader');
const source = html.slice(start, end);

test('all public profile reads have bounded deadlines, including block privacy preflight', () => {
  for (const fragment of [
    'from("profiles")', 'maybeSingle(),10000',
    'from("listings")', '.limit(61),10000',
    'from("wanted_posts")', '.limit(30),10000',
    'from("user_blocks")', 'maybeSingle(),8000'
  ]) assert.ok(source.includes(fragment), 'Missing bounded read fragment: ' + fragment);
  assert.match(source, /Could not verify collector privacy or load this profile\. Please retry\./);
  assert.match(source, /return "retry"/);
});

test('public profile rejects malformed inventory and wanted payloads instead of presenting empty states', () => {
  assert.match(source, /Array\.isArray\(lResult\?\.data\)/);
  assert.match(source, /row\.seller_id===id/);
  assert.match(source, /Array\.isArray\(wResult\?\.data\)/);
  assert.match(source, /row\.user_id===id/);
  assert.match(source, /listingUnavailable=!!lResult\?\.error\|\|!validListingRows/);
  assert.match(source, /wantedUnavailable=!!wResult\?\.error\|\|!validWantedRows/);
  assert.match(source, /Could not load this seller's inventory\. Close and reopen the profile to retry\./);
  assert.match(source, /Could not load wanted posts\. Close and reopen the profile to retry\./);
});

test('public profile verifies blocks before rendering any collector details', () => {
  const blockCheck = source.indexOf('if(viewer&&(blockResult.error');
  const profileRender = source.indexOf('content.innerHTML=');
  assert.ok(blockCheck >= 0 && profileRender > blockCheck);
  assert.match(source, /Could not verify collector privacy\. Please retry\./);
});

test('optional inventory and Wanted reads time out quickly without blocking collection profile access', () => {
  assert.ok(source.includes('.limit(61),2000).catch(error=>({data:undefined,error}))'));
  assert.ok(source.includes('.limit(30),2000).catch(error=>({data:undefined,error}))'));
  assert.ok(source.includes('Could not load this seller\'s inventory. Close and reopen the profile to retry.'));
  assert.ok(source.includes('Could not load wanted posts. Close and reopen the profile to retry.'));
});
