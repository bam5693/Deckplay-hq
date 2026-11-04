#!/usr/bin/env node
// Fail-closed pre-merge approval and test verification for explicit one-step promotions.
const fs = require('node:fs');
const { execFileSync } = require('node:child_process');
const repo = process.env.GITHUB_REPOSITORY;
const prNumber = Number(process.env.PROMOTION_PR);
const lane = process.env.PROMOTION_LANE;
const requestedSha = process.env.PROMOTION_SHA;
function requireTrue(ok, message) { if (!ok) throw Error(message); }
function gh(path) {
  return JSON.parse(execFileSync('gh', ['api', path], {encoding:'utf8',stdio:['ignore','pipe','pipe']}));
}
function validate({pr,files,reviews,checks,commitStatus}) {
  requireTrue(['hotfix','staging'].includes(lane), 'Unknown promotion lane');
  requireTrue(pr.state === 'open' && !pr.draft, 'PR must be open and ready for review');
  requireTrue(pr.base.ref === (lane === 'hotfix' ? 'main' : 'test/staging-reporting'), 'Wrong target branch');
  requireTrue(pr.head.repo.full_name === repo, 'Cross-repository PR not allowed');
  requireTrue(pr.head.sha === requestedSha, 'Approved exact head SHA no longer matches');
  requireTrue(pr.mergeable !== false, 'GitHub reports the PR is not mergeable');
  requireTrue(files.length === pr.changed_files && files.length > 0 && files.length <= 30, 'Missing or excessive file diff');
  if (lane === 'staging') {
    requireTrue(files.every(f => !/^(?:\.github\/workflows\/|release\/|wrangler|supabase\/|migrations\/|scripts\/staging-oidc)/.test(f.filename)), 'Sensitive infrastructure or migration change requires its separate reviewed workflow');
  }
  if (lane === 'hotfix') {
    requireTrue(files.every(f => /^(?:index\.html|[a-z0-9-]+\.css|release\/gates\.json)$/.test(f.filename)), 'Hotfix contains a disallowed file (no migrations, JS, workflows, or database changes)');
    requireTrue(files.some(f => f.filename !== 'release/gates.json'), 'Hotfix cannot contain only release-gate edits');
  }
  const latest = new Map();
  for (const r of reviews) {
    const login = r.user?.login;
    if (!login) continue;
    const previous = latest.get(login);
    if (!previous || String(r.submitted_at || '') > String(previous.submitted_at || '')) latest.set(login, r);
  }
  requireTrue([...latest.values()].some(r => r.state === 'APPROVED' && r.user.login !== pr.user.login && r.commit_id === requestedSha), 'No distinct exact-head independent approval');
  requireTrue(checks.length > 0 && checks.length <= 100, 'Missing or truncated CI checks');
  requireTrue(checks.every(c => c.status === 'completed' && c.conclusion === 'success'), 'At least one CI job is failed, pending, cancelled, skipped, or unverified');
  requireTrue(checks.some(c => c.name === 'Independent UX evidence present'), 'Missing passed independent UX evidence gate');
  if (files.some(f => f.filename === 'index.html')) requireTrue(checks.some(c => c.name === 'favorites'), 'Missing passed Favorites/homepage regression check');
  requireTrue(commitStatus.state === 'success' || (commitStatus.state === 'pending' && !(commitStatus.statuses||[]).length), 'GitHub commit status is not green');
}
async function main() {
  requireTrue(repo === 'bam5693/Deckplay-hq', 'Incorrect repository');
  requireTrue(Number.isSafeInteger(prNumber) && prNumber > 0, 'Invalid PR number');
  requireTrue(/^[0-9a-f]{40}$/.test(requestedSha||''), 'Expected a full approved commit SHA');
  const pr = gh('repos/'+repo+'/pulls/'+prNumber);
  const files = gh('repos/'+repo+'/pulls/'+prNumber+'/files?per_page=100');
  const reviews = gh('repos/'+repo+'/pulls/'+prNumber+'/reviews?per_page=100');
  const data = gh('repos/'+repo+'/commits/'+requestedSha+'/check-runs?per_page=100');
  const status = gh('repos/'+repo+'/commits/'+requestedSha+'/status');
  requireTrue(data.total_count === (data.check_runs||[]).length, 'Truncated CI check list: not all reported checks were verified');
  validate({pr,files,reviews,checks:data.check_runs||[],commitStatus:status});
  fs.appendFileSync(process.env.GITHUB_OUTPUT, 'head='+requestedSha+'\nbase='+(lane==='hotfix'?'main':'test/staging-reporting')+'\n');
  console.log('PASS: exact-head PR, distinct reviewer, all reported CI, UX evidence, and safe target verified');
}
if (require.main === module) { try { main(); } catch(e) { console.error('PROMOTION BLOCKED: '+e.message); process.exitCode=1; } }
module.exports = { validate };
