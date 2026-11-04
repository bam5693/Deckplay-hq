// Worker Previews are public by default. Deny every asset until the existing
// isolated staging Worker verifies the same Basic-Auth credentials.
// This entrypoint is ONLY used by wrangler.preview.jsonc, never production.
const STAGING_ORIGIN = 'https://deckplay-hq-staging.cstivers56.workers.dev/';
const PRIVATE_HEADERS = {
  'Cache-Control': 'no-store',
  'X-Robots-Tag': 'noindex, nofollow',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
};
const unauthorized = () => new Response('Private DeckPlay preview', {
  status: 401,
  headers: { ...PRIVATE_HEADERS, 'WWW-Authenticate': 'Basic realm="DeckPlay preview", charset="UTF-8"' },
});
const unavailable = () => new Response('Private preview authentication unavailable', {
  status: 503,
  headers: PRIVATE_HEADERS,
});

export default {
  async fetch(request, env) {
    if (!['GET', 'HEAD'].includes(request.method)) {
      return new Response('Method not allowed', {
        status: 405,
        headers: { ...PRIVATE_HEADERS, Allow: 'GET, HEAD' },
      });
    }
    // If a binding is missing or the staging gate is offline, fail closed.
    if (!env?.STAGING_GATE?.fetch || !env?.ASSETS?.fetch) return unavailable();
    const authorization = request.headers.get('Authorization') || '';
    if (!/^Basic [A-Za-z0-9+/=]+$/.test(authorization)) return unauthorized();
    let check;
    try {
      check = await env.STAGING_GATE.fetch(STAGING_ORIGIN, {
        method: 'HEAD',
        headers: { Authorization: authorization },
      });
    } catch {
      return unavailable();
    }
    if (check.status === 401) return unauthorized();
    if (check.status !== 200) return unavailable();

    // run_worker_first=true ensures there is no direct static-asset bypass.
    const asset = await env.ASSETS.fetch(request);
    const headers = new Headers(asset.headers);
    for (const [key, value] of Object.entries(PRIVATE_HEADERS)) headers.set(key, value);
    return new Response(request.method === 'HEAD' ? null : asset.body, {
      status: asset.status,
      statusText: asset.statusText,
      headers,
    });
  },
};
