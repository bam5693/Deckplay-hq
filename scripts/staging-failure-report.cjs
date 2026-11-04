'use strict';

const { createHash } = require('node:crypto');

const MARKER = /<!-- deckplay-staging-failure:v2 run=(\d+) at=([^ ]+) fp=([a-f0-9]{12}) -->/;

/** Make a stable, small fingerprint from the failed GitHub Actions job/step names. */
function failedSteps(jobs) {
  const items = [];
  for (const job of jobs || []) {
    if (job.conclusion !== 'failure') continue;
    const broken = (job.steps || []).filter(step => step.conclusion === 'failure');
    if (!broken.length) items.push(`${job.name || 'Unnamed job'} / failed step unknown`);
    else for (const step of broken) items.push(`${job.name || 'Unnamed job'} / ${step.name || 'Unnamed step'}`);
  }
  return [...new Set(items)].sort();
}

function fingerprint(workflow, steps) {
  return createHash('sha256').update(`${workflow}\n${steps.join('\n')}`).digest('hex').slice(0, 12);
}

function previousReport(issue) {
  const match = (issue?.body || '').match(MARKER);
  if (!match) return null;
  return { runId: Number(match[1]), at: match[2], fingerprint: match[3] };
}

/** Pure decision layer: no network traffic or GitHub writes. */
function prepareFailureReport({ run, jobs, existing, trustedRepository }) {
  if (!run || run.conclusion !== 'failure' || run.head_branch !== 'test/staging-reporting') {
    return { action: 'ignore', reason: 'not a failed staging run' };
  }
  if (!trustedRepository || run.head_repository?.full_name !== trustedRepository) {
    return { action: 'ignore', reason: 'run did not originate in the trusted repository' };
  }
  if (!Number.isSafeInteger(Number(run.id)) || !run.name || !run.html_url || !run.head_sha) {
    throw new Error('Missing required workflow run identity');
  }
  const stepNames = failedSteps(jobs);
  const steps = stepNames.length ? stepNames : ['Failed job/step unavailable — inspect linked run'];
  const fp = fingerprint(run.name, steps);
  const at = run.run_started_at || run.created_at;
  if (!at || !Number.isFinite(Date.parse(at))) throw new Error('Missing valid workflow start timestamp');
  const prior = previousReport(existing);
  if (prior?.runId === Number(run.id)) return { action: 'ignore', reason: 'already recorded', fingerprint: fp };
  if (prior && Number.isFinite(Date.parse(prior.at)) && Date.parse(prior.at) > Date.parse(at)) {
    return { action: 'ignore', reason: 'superseded by newer failed run', fingerprint: fp };
  }

  const title = `[Staging] Automated test failure: ${run.name}`;
  const body = [
    `<!-- deckplay-staging-failure:v2 run=${Number(run.id)} at=${at} fp=${fp} -->`,
    '## Staging CI failure — one actionable record per workflow',
    '',
    `**Workflow:** ${run.name}`,
    `**Latest failed run:** ${run.html_url}`,
    `**Commit:** \`${run.head_sha}\``,
    `**Started:** ${at}`,
    `**First tracked:** ${existing?.created_at || run.created_at || at}`,
    `**Failure-step fingerprint:** \`${fp}\` (${prior?.fingerprint === fp ? 'same step pattern' : 'new/unclassified step pattern'})`,
    '',
    '**Failed jobs / steps:**',
    ...steps.map(step => `- ${step.replace(/[\r\n]/g, ' ')}`),
    '',
    '**Next action:** inspect the linked job logs and confirm whether this is a product bug, test drift,',
    'environment/auth, CI configuration, review evidence, or a flaky runner before retrying.',
    'Assign one owner in the shared [integration queue](https://github.com/bam5693/Deckplay-hq/issues/48).',
    '',
    'This report describes CI evidence, not proof the public site is down. Do not rerun an unchanged',
    'failed workflow or bypass acceptance to make this issue green. On a verified later passing run,',
    'the daily watch/integration lead should reconcile and close this issue rather than assume recovery.',
    '',
    '_The issue body tracks the newest known failure. It replaces repetitive failure comments._'
  ].join('\n');
  return { action: existing ? 'update' : 'create', title, body, fingerprint: fp, changedStepPattern: prior ? prior.fingerprint !== fp : true };
}

module.exports = { failedSteps, fingerprint, previousReport, prepareFailureReport };
