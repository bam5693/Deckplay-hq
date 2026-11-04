const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.resolve(__dirname, '../../index.html'), 'utf8');
const start = source.indexOf('function profileEditorLoadUnavailable(');
const end = source.indexOf('\nfunction profileSaveMatches', start);
assert.ok(start >= 0 && end > start, 'Find the current profile-load failure classifier');
const classifier = source.slice(start, end);

function unavailable(data, error) {
  return vm.runInNewContext('(' + classifier + ')(data,error)', {data, error, Array});
}

test('profile editor treats a genuine missing row as a valid new profile', () => {
  assert.equal(unavailable(null, null), false);
  assert.equal(unavailable({username:'collector_1',collection_links:[]}, null), false);
});

test('profile editor rejects errors and malformed successful reads', () => {
  assert.equal(unavailable(null, {message:'offline'}), true);
  assert.equal(unavailable(undefined, null), true);
  assert.equal(unavailable([], null), true);
  assert.equal(unavailable('unexpected', null), true);
});

test('profile editor disables saving until saved fields load and blocks submit on failure', () => {
  const editStart = source.indexOf('document.getElementById("profileEdit").addEventListener("click"');
  const editEnd = source.indexOf('document.getElementById("profileViewListings")', editStart);
  const submitStart = source.indexOf('document.getElementById("profileForm").addEventListener("submit"');
  const submitEnd = source.indexOf('\nfunction openMarketplaceInventory', submitStart);
  assert.ok(editStart >= 0 && editEnd > editStart && submitStart >= 0 && submitEnd > submitStart);
  const editHandler = source.slice(editStart, editEnd);
  const submitHandler = source.slice(submitStart, submitEnd);
  assert.match(editHandler, /readMarketplaceRequest\([^;]+,8000\)/);
  assert.match(editHandler, /form\.dataset\.loadFailed="true"/);
  assert.match(editHandler, /saveButton\.disabled=true/);
  assert.match(editHandler, /profileEditorLoadUnavailable\(result\.data,result\.error\)/);
  assert.match(submitHandler, /form\.dataset\.loadFailed==="true"\|\|form\.dataset\.loading==="true"/);
});
