import test from 'node:test';
import assert from 'node:assert/strict';

// Anonymous callers must never receive staging page contents.
const hostname = 'fix-staging-private-preview-pipeline-20261103-deckplay-hq.cstivers56.workers.dev';
for (const path of ['/', '/index.html']) {
  test('staging preview denies anonymous visitor at ' + path, async () => {
    const response = await fetch('https://' + hostname + path, {
      redirect: 'manual',
      headers: { 'Cache-Control': 'no-cache' },
      signal: AbortSignal.timeout(12000),
    });
    if ([302,303].includes(response.status)) {
      const redirect = new URL(response.headers.get('location') || '', 'https://' + hostname);
      assert.equal(redirect.protocol, 'https:');
      assert.ok(redirect.hostname === 'dash.cloudflare.com' || redirect.hostname.endsWith('.cloudflareaccess.com'), 'Unexpected auth redirect: ' + redirect.hostname);
      return;
    }
    assert.equal(response.status, 401, 'Anonymous visitor must receive 401 or Cloudflare Access redirect, got ' + response.status);
    assert.match(response.headers.get('www-authenticate') || '', /^Basic /);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    const body = await response.text();
    assert.doesNotMatch(body, /prrrzeelltmyugssqnzk|yffruutknztvdyioovmp/);
  });
}
