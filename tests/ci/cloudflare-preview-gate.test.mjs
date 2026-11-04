import test from 'node:test';
import assert from 'node:assert/strict';
import gate from '../../scripts/cloudflare-preview-gate.mjs';

const URL = 'https://preview.example.workers.dev/index.html';
function mockEnvironment(stagingStatus = 200) {
  const calls = { gate: 0, assets: 0 };
  const env = {
    STAGING_GATE: { fetch: async (url, init) => {
      calls.gate++;
      assert.equal(url, 'https://deckplay-hq-staging.cstivers56.workers.dev/');
      assert.equal(init.method, 'HEAD');
      return new Response(null, { status: stagingStatus });
    } },
    ASSETS: { fetch: async () => {
      calls.assets++;
      return new Response('staging-only site', { status: 200, headers: { 'Content-Type': 'text/html' } });
    } },
  };
  return { calls, env };
}

test('unauthenticated assets never reach storage or auth worker', async () => {
  const { env, calls } = mockEnvironment();
  const response = await gate.fetch(new Request(URL), env);
  assert.equal(response.status, 401);
  assert.match(response.headers.get('www-authenticate'), /^Basic /);
  assert.equal(calls.assets, 0);
  assert.equal(calls.gate, 0);
});

test('invalid Basic credentials are rejected before any assets are fetched', async () => {
  const { env, calls } = mockEnvironment(401);
  const response = await gate.fetch(new Request(URL, { headers: { Authorization: 'Basic ZGVja3BsYXk6d3Jvbmc=' } }), env);
  assert.equal(response.status, 401);
  assert.equal(calls.gate, 1);
  assert.equal(calls.assets, 0);
});

test('valid staging credentials allow private asset and force no-store', async () => {
  const { env, calls } = mockEnvironment(200);
  const response = await gate.fetch(new Request(URL, { headers: { Authorization: 'Basic ZGVja3BsYXk6dGVzdA==' } }), env);
  assert.equal(response.status, 200);
  assert.equal(await response.text(), 'staging-only site');
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.equal(response.headers.get('x-robots-tag'), 'noindex, nofollow');
  assert.equal(calls.assets, 1);
});

test('missing bindings and staging failures fail closed', async () => {
  const missing = await gate.fetch(new Request(URL, { headers: { Authorization: 'Basic dGVzdA==' } }), {});
  assert.equal(missing.status, 503);
  const { env, calls } = mockEnvironment(503);
  const response = await gate.fetch(new Request(URL, { headers: { Authorization: 'Basic dGVzdA==' } }), env);
  assert.equal(response.status, 503);
  assert.equal(calls.assets, 0);
});

test('non-reading methods cannot reach assets or staging', async () => {
  const { env, calls } = mockEnvironment();
  const response = await gate.fetch(new Request(URL, { method: 'POST' }), env);
  assert.equal(response.status, 405);
  assert.equal(calls.gate, 0);
  assert.equal(calls.assets, 0);
});

test('HEAD responses do not return body', async () => {
  const { env } = mockEnvironment();
  const response = await gate.fetch(new Request(URL, { method: 'HEAD', headers: { Authorization: 'Basic dGVzdA==' } }), env);
  assert.equal(response.status, 200);
  assert.equal(await response.text(), '');
});
