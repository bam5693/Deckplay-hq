import test from 'node:test';
import assert from 'node:assert/strict';

// Tests the stable Cloudflare preview hostname from an unauthenticated,
// isolated GitHub Actions runner. No login credentials are used.
const hostname = 'fix-cloudflare-private-preview-pipeline-20261103-deckplay-hq.cstivers56.workers.dev';
for (const path of ['/', '/index.html']) {
  test('public anonymous access is denied for ' + path, async () => {
    const response = await fetch('https://' + hostname + path, {
      redirect: 'manual',
      signal: AbortSignal.timeout(12000),
      headers: { 'Cache-Control': 'no-cache' },
    });
    assert.equal(response.status, 401, 'Private preview must challenge anonymous visitors; got HTTP ' + response.status);
    assert.match(response.headers.get('www-authenticate') || '', /^Basic /);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    const body = await response.text();
    assert.doesNotMatch(body, /https:\/\/prrrzeelltmyugssqnzk\.supabase\.co|https:\/\/yffruutknztvdyioovmp\.supabase\.co/);
  });
}
