// Focused T1.3 regression: sports-card parent change must not retain old slab identity.
// Run: node tests/security/trunk1-sports-switch-grading.test.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const html = fs.readFileSync(path.join(__dirname, '../../index.html'), 'utf8');
const editor = fs.readFileSync(path.join(__dirname, '../../listing-editor-classification.js'), 'utf8');
const start = html.indexOf('let lastListingSportsSport=');
const end = html.indexOf('let lastListingTcgGame=', start);
assert(start >= 0 && end > start, 'seller sport-change handler exists');
const handler = html.slice(start, end);
function scenario({ before = 'hockey', after = 'football', draft = false }) {
  const fields = {};
  for (const id of ['sportsSport', 'sportsBrand', 'sportsBrandCustom', 'sportsProductLine',
    'sportsYear', 'sportsPlayer', 'gradingCompany', 'gradingScore', 'gradingCert', 'listingStatus']) {
    fields[id] = { value: '', textContent: '', addEventListener(_type, fn) { this.onchange = fn; } };
  }
  Object.assign(fields.sportsSport, { value: before });
  const attach = new Function('document', 'syncSportsBrandCustom', 'applyingListingDraft', handler);
  attach({ getElementById(id) { assert(fields[id], 'unexpected field ' + id); return fields[id]; } }, () => {}, draft);
  Object.assign(fields.sportsBrand, { value: 'O-Pee-Chee' });
  Object.assign(fields.sportsProductLine, { value: '1984 Hockey' });
  Object.assign(fields.sportsYear, { value: '1984' });
  Object.assign(fields.sportsPlayer, { value: 'Wayne Gretzky' });
  Object.assign(fields.gradingCompany, { value: 'PSA' });
  Object.assign(fields.gradingScore, { value: '10' });
  Object.assign(fields.gradingCert, { value: 'HOCKEY-1984-123' });
  fields.sportsSport.value = after;
  fields.sportsSport.onchange();
  return fields;
}
{
  const f = scenario({});
  for (const id of ['sportsBrand', 'sportsProductLine', 'sportsYear', 'sportsPlayer',
    'gradingCompany', 'gradingScore', 'gradingCert']) assert.equal(f[id].value, '', id + ' must clear');
  assert.match(f.listingStatus.textContent, /grading certificate.*cleared/i);
  console.log('PASS actual hockey-to-football switch clears stale slab');
}
{
  const f = scenario({ before: 'hockey', after: 'hockey' });
  assert.equal(f.gradingCert.value, 'HOCKEY-1984-123');
  assert.equal(f.sportsBrand.value, 'O-Pee-Chee');
  console.log('PASS unchanged sport preserves exact identity');
}
{
  const f = scenario({ before: '', after: 'hockey' });
  assert.equal(f.gradingCert.value, 'HOCKEY-1984-123');
  console.log('PASS first selection preserves prefilled identity');
}
{
  const f = scenario({ before: 'hockey', after: 'football', draft: true });
  assert.equal(f.gradingCert.value, 'HOCKEY-1984-123');
  console.log('PASS draft replay does not discard stored identity');
}
{
  assert.match(editor, /if\(id==='sportsSport'\)[\s\S]{0,600}gradingCert/, 'seller edit already invalidates slab on sport change');
  console.log('PASS creation and editing sports switch parity');
}
{
  for (const type of ['single', 'deck', 'lot', 'sealed', 'game', 'console', 'figure', 'other']) {
    assert.match(editor, new RegExp('\\b' + type + ':'), 'listing type mapping: ' + type);
  }
  console.log('PASS eight-type mapping still present (source only, not mobile UX)');
}
