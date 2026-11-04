'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { failedSteps, prepareFailureReport, previousReport } = require('../../scripts/staging-failure-report.cjs');

const trustedRepository = 'bam5693/Deckplay-hq';
const base = {
  head_repository: {full_name: trustedRepository},
  id: 100, name: 'Private staging feature bots', conclusion: 'failure',
  head_branch: 'test/staging-reporting', html_url: 'https://github.com/example/repo/actions/runs/100',
  head_sha: 'abc0123', created_at: '2026-11-04T12:00:00Z',
  run_started_at: '2026-11-04T12:00:30Z'
};
const jobs = [{ name: 'buyer seller', conclusion: 'failure', steps: [
  {name:'Preflight',conclusion:'success'}, {name:'Verify sign-in',conclusion:'failure'}
]}];
function nextRun(n, at) {return {...base,id:n,html_url:'https://github.com/example/repo/actions/runs/'+n,created_at:at,run_started_at:at,head_sha:'abc'+n};}

test('only failed steps contribute to normalized fingerprint', () => {
  assert.deepEqual(failedSteps([...jobs, {name:'unrelated',conclusion:'success',steps:[]}]), ['buyer seller / Verify sign-in']);
  assert.deepEqual(failedSteps([{name:'broken',conclusion:'failure',steps:[]}]), ['broken / failed step unknown']);
});

test('creates one issue with accurate linked failure and no fake outage claim', () => {
  const r=prepareFailureReport({trustedRepository,run:base,jobs});
  assert.equal(r.action,'create');
  assert.match(r.body,/Verify sign-in/);
  assert.match(r.body,/runs\/100/);
  assert.match(r.body,/not proof the public site is down/);
});

test('same run event is idempotent', () => {
  const first=prepareFailureReport({trustedRepository,run:base,jobs});
  const again=prepareFailureReport({trustedRepository,run:base,jobs,existing:{body:first.body,created_at:base.created_at}});
  assert.equal(again.action,'ignore');
  assert.equal(again.reason,'already recorded');
});

test('same failing step from later run updates issue, not comments or new issue', () => {
  const prior=prepareFailureReport({trustedRepository,run:base,jobs});
  const later=prepareFailureReport({trustedRepository,run:nextRun(101,'2026-11-04T13:00:00Z'),jobs,existing:{body:prior.body,created_at:base.created_at}});
  assert.equal(later.action,'update');
  assert.equal(later.changedStepPattern,false);
  assert.equal(previousReport({body:later.body}).runId,101);
  assert.match(later.body,/same step pattern/);
});

test('changed failed step triggers a visible new fingerprint in same issue', () => {
  const prior=prepareFailureReport({trustedRepository,run:base,jobs});
  const changed=prepareFailureReport({trustedRepository,run:nextRun(102,'2026-11-04T14:00:00Z'),
    jobs:[{name:'buyer seller',conclusion:'failure',steps:[{name:'Database migration',conclusion:'failure'}]}],
    existing:{body:prior.body,created_at:base.created_at}});
  assert.equal(changed.action,'update');
  assert.equal(changed.changedStepPattern,true);
  assert.notEqual(changed.fingerprint,prior.fingerprint);
});

test('out-of-order older failures cannot overwrite newer evidence', () => {
  const newOne=prepareFailureReport({trustedRepository,run:nextRun(200,'2026-11-04T15:00:00Z'),jobs});
  const stale=prepareFailureReport({trustedRepository,run:nextRun(199,'2026-11-04T14:00:00Z'),jobs,
    existing:{body:newOne.body,created_at:'2026-11-04T12:00:00Z'}});
  assert.equal(stale.action,'ignore');
  assert.equal(stale.reason,'superseded by newer failed run');
});

test('a passing or non-staging run is never mislabeled as a staging incident', () => {
  for(const run of [{...base,conclusion:'success'},{...base,head_branch:'main'}]){
    assert.equal(prepareFailureReport({trustedRepository,run,jobs}).action,'ignore');
  }
});

test('legacy issue is updated rather than duplicated', () => {
  const legacy={body:'Automated staging-only failure report.\nAnother staging failure.',created_at:'2026-11-02T12:00:00Z'};
  const r=prepareFailureReport({trustedRepository,run:base,jobs,existing:legacy});
  assert.equal(r.action,'update');
  assert.match(r.body,/First tracked:\*\* 2026-11-02/);
});

test('unavailable job detail remains an explicit unclassified failure', () => {
  const r=prepareFailureReport({trustedRepository,run:base,jobs:[]});
  assert.match(r.body,/Failed job\/step unavailable/);
});


test('fork runs cannot create or update staging failure issues', () => {
  const forkRun={...base,head_repository:{full_name:'attacker/Deckplay-hq'}};
  const r=prepareFailureReport({trustedRepository,run:forkRun,jobs,existing:{body:'existing',created_at:base.created_at}});
  assert.equal(r.action,'ignore');
  assert.equal(r.reason,'run did not originate in the trusted repository');
});

test('malformed run identity fails closed', () => {
  assert.throws(()=>prepareFailureReport({trustedRepository,run:{...base,html_url:null},jobs}),/Missing required/);
});

test('private-staging has no second workflow-owned issue reporter', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const privateWorkflow = fs.readFileSync(path.resolve(__dirname, '../../.github/workflows/private-staging.yml'), 'utf8');
  const centralWorkflow = fs.readFileSync(path.resolve(__dirname, '../../.github/workflows/report-staging-failures.yml'), 'utf8');
  assert.doesNotMatch(privateWorkflow, /^  report-failure:/m);
  assert.match(centralWorkflow, /Private staging feature bots/);
});
