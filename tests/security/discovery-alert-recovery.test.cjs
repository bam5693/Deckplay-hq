const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const html = fs.readFileSync(path.resolve(__dirname, '../../index.html'), 'utf8');
const start = html.indexOf('async function refreshNotificationCount(){');
const end = html.indexOf('\n/* Route alerts by activity type', start);
assert.ok(start >= 0 && end > start, 'Find the actual T4.3 notification handlers');
const handlers = html.slice(start, end);
const blockValidationStart = html.indexOf('function validBlockedCollectorRows(rows){');
assert.ok(blockValidationStart >= 0, 'Find the actual blocked-collector response validator');
const blockValidator = html.slice(blockValidationStart, html.indexOf('\n', blockValidationStart));

function fixture(read) {
  const notices = [];
  const nodes = Object.fromEntries(['notificationList', 'inboxNotificationList', 'notificationBell', 'notificationBadge', 'dockNotifications'].map(id => [id, {
    innerHTML: '', textContent: '', hidden: false, attributes: {},
    setAttribute(name, value) { this.attributes[name] = value; },
    removeAttribute(name) { delete this.attributes[name]; }
  }]));
  const context = {
    currentUser: { id: 'buyer-a' }, notificationCenterLoadVersion: 0, notificationCountLoadVersion: 0,
    document: { getElementById: id => nodes[id] },
    supabaseClient: { from: table => {
      const query = { table };
      for (const method of ['select', 'eq', 'is', 'in', 'order', 'limit', 'update']) query[method] = () => query;
      return query;
    }},
    readMarketplaceRequest: read, toast: message => notices.push(message),
    escapeHtml: value => String(value ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'),
    console, Date, Map, Set, Promise
  };
  vm.runInNewContext(blockValidator + '\n' + handlers, context);
  return { context, nodes, notices };
}

const alert = { id: 'alert-1', actor_id: 'seller-1', kind: 'wanted_match', source_id: 'listing-1', created_at: '2026-11-01T12:00:00Z', read_at: null };

test('offline discovery alert feed shows retry, not a false empty state; retry succeeds', async () => {
  let calls = 0;
  const h = fixture(async request => {
    if (request.table === 'collector_notifications') {
      calls++;
      if (calls === 1) throw Error('Network timed out');
      return { data: [alert], error: null };
    }
    if (request.table === 'profiles') return { data: [{ id: 'seller-1', username: 'seller' }] };
    if (request.table === 'user_blocks') return { data: [] };
    return { data: [{ id: 'listing-1', title: 'Nintendo Switch game', price: 30, status: 'active' }] };
  });
  await h.context.loadNotificationCenter();
  assert.match(h.nodes.notificationList.innerHTML, /Alerts could not load.*Retry alerts/);
  assert.doesNotMatch(h.nodes.notificationList.innerHTML, /No activity alerts yet/);
  await h.context.loadNotificationCenter();
  assert.match(h.nodes.notificationList.innerHTML, /Nintendo Switch game/);
  assert.match(h.nodes.inboxNotificationList.innerHTML, /Nintendo Switch game/);
});

test('stalled optional seller details cannot hide actionable discovery alerts', async () => {
  const h = fixture(async request => {
    if (request.table === 'collector_notifications') return { data: [alert] };
    if (request.table === 'profiles') throw Error('Seller lookup timed out');
    if (request.table === 'user_blocks') return { data: [] };
    return { data: [{ id: 'listing-1', title: 'Sports card #42', price: 40, status: 'active' }] };
  });
  await h.context.loadNotificationCenter();
  assert.match(h.nodes.notificationList.innerHTML, /Some alert details could not load/);
  assert.match(h.nodes.notificationList.innerHTML, /Sports card #42/);
  assert.match(h.nodes.notificationList.innerHTML, /data-open-notification="alert-1"/);
  assert.doesNotMatch(h.nodes.notificationList.innerHTML, /Loading notifications/);
});

test('old account alert read never paints private activity after switching accounts', async () => {
  let resolveOld;
  const h = fixture(async request => {
    if (request.table === 'collector_notifications') return new Promise(resolve => { resolveOld = resolve; });
    return { data: [] };
  });
  const oldRead = h.context.loadNotificationCenter();
  h.context.currentUser = { id: 'buyer-b' };
  h.nodes.notificationList.textContent = 'New account alerts';
  resolveOld({ data: [alert] });
  await oldRead;
  assert.equal(h.nodes.notificationList.textContent, 'New account alerts');
  assert.doesNotMatch(h.nodes.notificationList.innerHTML, /wanted_match/);
});

test('read-receipt timeout does not trap buyer before opening an alert', async () => {
  const h = fixture(async request => {
    if (request.table === 'collector_notifications') throw Error('Request timed out');
    return { data: [] };
  });
  await h.context.markNotificationRead('alert-1');
  assert.match(h.notices[0], /still open it/);
});

test('late read receipt from another account never displays its error on the new account', async () => {
  let resolveOld;
  const h = fixture(async () => new Promise(resolve => { resolveOld = resolve; }));
  const oldWrite = h.context.markNotificationRead('alert-1');
  h.context.currentUser = { id: 'buyer-b' };
  resolveOld({ error: { message: 'offline' } });
  await oldWrite;
  assert.equal(h.notices.length, 0);
});

test('T4.3 lost connection clears an old unread count instead of displaying stale activity', async () => {
  let reads = 0;
  const h = fixture(async () => ++reads === 1
    ? { count: 4, error: null }
    : { count: null, error: { message: 'offline' } });
  await h.context.refreshNotificationCount();
  assert.equal(h.nodes.notificationBadge.textContent, '4');
  assert.equal(h.nodes.notificationBadge.hidden, false);
  await h.context.refreshNotificationCount();
  assert.equal(h.nodes.notificationBadge.hidden, true);
  assert.equal(h.nodes.notificationBadge.textContent, '');
  assert.equal(h.nodes.dockNotifications.hidden, true);
  assert.match(h.nodes.notificationBell.attributes['aria-label'], /unavailable.*retry/i);
});

test('T4.3 malformed alert feed is retryable, not a false empty inbox', async () => {
  const h = fixture(async () => ({ data: null, error: null }));
  await h.context.loadNotificationCenter();
  assert.match(h.nodes.notificationList.innerHTML, /Alerts could not load.*Retry alerts/);
  assert.match(h.nodes.inboxNotificationList.innerHTML, /Retry alerts/);
  assert.doesNotMatch(h.nodes.notificationList.innerHTML, /No activity alerts yet/);
});

test('T4.3 blocked actor and actual listing seller never appear in discovery alert feed', async () => {
  for (const blockedId of ['seller-1', 'seller-2']) {
    const h = fixture(async request => {
      if (request.table === 'collector_notifications') return { data: [alert] };
      if (request.table === 'user_blocks') return { data: [{ blocked_id: blockedId }] };
      if (request.table === 'profiles') return { data: [{ id: 'seller-1', username: 'seller' }] };
      if (request.table === 'listings') return { data: [{ id: 'listing-1', seller_id: 'seller-2', title: 'Private rare card', price: 25, status: 'active' }] };
      return { data: [] };
    });
    await h.context.loadNotificationCenter();
    for (const id of ['notificationList', 'inboxNotificationList']) {
      assert.doesNotMatch(h.nodes[id].innerHTML, /Private rare card|data-open-notification="alert-1"|@seller/);
      assert.match(h.nodes[id].innerHTML, /No visible activity alerts/);
    }
  }
});

test('T4.3 offline block lookup fails closed with retry instead of leaking seller details', async () => {
  const h = fixture(async request => {
    if (request.table === 'collector_notifications') return { data: [alert] };
    if (request.table === 'user_blocks') return { data: null, error: { message: 'offline' } };
    if (request.table === 'listings') return { data: [{ id: 'listing-1', seller_id: 'seller-1', title: 'Private rare card', status: 'active' }] };
    return { data: [] };
  });
  await h.context.loadNotificationCenter();
  assert.match(h.nodes.notificationList.innerHTML, /Retry alerts/);
  assert.doesNotMatch(h.nodes.notificationList.innerHTML, /Private rare card|No activity alerts yet/);
});

test('T4.1/T4.3 malformed blocked-seller rows fail closed instead of revealing Saved or alert content', async () => {
  for (const badRows of [[{}], [null], [{blocked_id:''}]]) {
    const h = fixture(async request => {
      if (request.table === 'collector_notifications') return { data: [alert] };
      if (request.table === 'user_blocks') return { data: badRows };
      if (request.table === 'profiles') return { data: [{ id:'seller-1', username:'seller' }] };
      if (request.table === 'listings') return { data: [{ id:'listing-1', seller_id:'seller-1', title:'Private rare card', price:25, status:'active' }] };
      return { data: [] };
    });
    await h.context.loadNotificationCenter();
    for (const id of ['notificationList', 'inboxNotificationList']) {
      assert.match(h.nodes[id].innerHTML, /Retry alerts/);
      assert.doesNotMatch(h.nodes[id].innerHTML, /Private rare card|@seller|data-open-notification="alert-1"/);
    }
  }
  assert.match(html, /if\(blockError\|\|!validBlockedCollectorRows\(blockedRows\)\)/, 'Saved profile also fails closed on malformed block rows');
});
