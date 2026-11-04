const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.resolve(__dirname, '../../index.html'), 'utf8');
const readStart = source.indexOf('async function notificationRead(');
const routeStart = source.indexOf('\n\n/* Route alerts', readStart);
assert.ok(readStart >= 0 && routeStart > readStart, 'Find notification read and feed functions');
const feedCode = source.slice(readStart, routeStart);
const routeEnd = source.indexOf('\ndocument.querySelectorAll("[data-back-alerts]")', routeStart);
assert.ok(routeEnd > routeStart, 'Find the discovery navigation function');
const routeStartFn = source.indexOf('async function navigateDeckplayNotification', routeStart);
assert.ok(routeStartFn > routeStart, 'Find current discovery navigation handler');
const routeCode = source.slice(routeStartFn, routeEnd);

function feedFixture({alerts, people, prices, listings, blocks, blockError} = {}) {
  const result = {
    collector_notifications: {data: alerts ?? [], error: null},
    profiles: {data: people ?? [], error: null},
    price_offers: {data: prices ?? [], error: null},
    listings: {data: listings ?? [], error: null},
    user_blocks: {data: blocks ?? [], error: blockError ?? null}
  };
  const notificationList = {innerHTML: '', textContent: ''};
  const inboxNotificationList = {innerHTML: '', textContent: ''};
  const context = {
    notificationCenterLoadVersion: 0,
    currentUser: {id: 'viewer'},
    document: {getElementById(id) { return id === 'notificationList' ? notificationList : inboxNotificationList; }},
    supabaseClient: {from(table) {
      const query = {
        select() { return query; }, update() { return query; }, in() { return query; },
        eq() { return query; }, order() { return query; }, limit() { return query; },
        then(resolve, reject) { return Promise.resolve(result[table] ?? {data: [], error: null}).then(resolve, reject); }
      };
      return query;
    }},
    readMarketplaceRequest: request => request,
    deckplayActivityNotificationKinds: ['favorite_price_drop','favorite_sold','followed_seller_listing','wanted_match'],
    deckplayInboxNotificationKinds: new Set(['message','trade_offer','counteroffer','trade_update','price_offer','price_counter','price_update']),
    validBlockedCollectorRows: rows => Array.isArray(rows) && rows.every(row => row && typeof row.blocked_id === 'string' && row.blocked_id.trim().length > 0),
    notificationListingPrice: value => value == null ? '' : '$' + Number(value).toFixed(2),
    escapeHtml: value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
  };
  return {context, notificationList, inboxNotificationList};
}
async function renderFeed(options) {
  const fixture = feedFixture(options);
  vm.runInNewContext(feedCode, fixture.context);
  await vm.runInNewContext('loadNotificationCenter()', fixture.context);
  return fixture;
}
const alert = {id:'notice-1',actor_id:'seller-a',kind:'wanted_match',source_id:'listing-a',created_at:'2026-11-04T00:00:00Z',read_at:null};
const listing = {id:'listing-a',title:'Manga Luffy',price:50,status:'active',seller_id:'seller-a'};

test('blocked alert actor is removed before alert title or detail is rendered', async () => {
  const f = await renderFeed({alerts:[alert],people:[{id:'seller-a',username:'blocked-seller'}],listings:[listing],blocks:[{blocked_id:'seller-a'}]});
  assert.match(f.notificationList.innerHTML, /No visible activity alerts/);
  assert.doesNotMatch(f.notificationList.innerHTML, /Manga Luffy|blocked-seller/);
});

test('actual blocked listing seller is removed even when notification actor differs', async () => {
  const f = await renderFeed({alerts:[{...alert,actor_id:'other-collector'}],people:[{id:'other-collector',username:'other'}],listings:[listing],blocks:[{blocked_id:'seller-a'}]});
  assert.match(f.notificationList.innerHTML, /No visible activity alerts/);
  assert.doesNotMatch(f.notificationList.innerHTML, /Manga Luffy|other/);
});

test('missing, malformed or failed block lookup shows retry and no private alert details', async () => {
  for (const options of [
    {alerts:[alert],people:[{id:'seller-a',username:'seller'}],listings:[listing],blocks:{malformed:true}},
    {alerts:[alert],people:[{id:'seller-a',username:'seller'}],listings:[listing],blocks:[{blocked_id:7}]},
    {alerts:[alert],people:[{id:'seller-a',username:'seller'}],listings:[listing],blocks:[],blockError:{message:'offline'}}
  ]) {
    const f = await renderFeed(options);
    assert.match(f.notificationList.innerHTML, /Retry alerts/);
    assert.doesNotMatch(f.notificationList.innerHTML, /Manga Luffy|seller/);
  }
});

test('unblocked seller alert remains actionable with its listing details', async () => {
  const f = await renderFeed({alerts:[alert],people:[{id:'seller-a',username:'seller'}],listings:[listing],blocks:[]});
  assert.match(f.notificationList.innerHTML, /Manga Luffy/);
  assert.match(f.notificationList.innerHTML, /@seller/);
});

test('opening a discovery alert rechecks the live seller block before showing listing details', async () => {
  const toasts=[],opened=[];
  const responses={
    listings:{data:listing,error:null},
    user_blocks:{data:{blocked_id:'seller-a'},error:null}
  };
  const queryFor=table=>({
    select(){return this},eq(){return this},maybeSingle(){return Promise.resolve(responses[table])},
    then(resolve,reject){return Promise.resolve(responses[table]).then(resolve,reject)}
  });
  const context={
    discoveryNavigationVersion:0,currentUser:{id:'viewer'},listingAccountVersion:1,
    blockedCollectorIds:new Set(),items:[],
    supabaseClient:{from:queryFor},
    notificationRead:request=>request,
    toast:message=>toasts.push(message),
    showPublicProfile:async()=>{opened.push('profile')},
    showDetails:item=>opened.push(item.id),
    marketplaceItemFromRow:row=>row,
    document:{querySelectorAll:()=>[]},
    showInboxPage:async()=>{}
  };
  vm.runInNewContext(routeCode,context);
  await vm.runInNewContext('navigateDeckplayNotification("wanted_match","other-collector","listing-a")',context);
  assert.deepEqual(opened,[]);
  assert.ok(toasts.length);
});

test('discovery alert navigation fails closed when live block lookup is unavailable', async () => {
  const toasts=[],opened=[];
  const responses={
    listings:{data:listing,error:null},
    user_blocks:{data:null,error:{message:'offline'}}
  };
  const queryFor=table=>({
    select(){return this},eq(){return this},maybeSingle(){return Promise.resolve(responses[table])},
    then(resolve,reject){return Promise.resolve(responses[table]).then(resolve,reject)}
  });
  const context={
    discoveryNavigationVersion:0,currentUser:{id:'viewer'},listingAccountVersion:1,
    blockedCollectorIds:new Set(),items:[],supabaseClient:{from:queryFor},notificationRead:request=>request,
    toast:message=>toasts.push(message),showPublicProfile:async()=>{opened.push('profile')},
    showDetails:item=>opened.push(item.id),marketplaceItemFromRow:row=>row,document:{querySelectorAll:()=>[]},showInboxPage:async()=>{}
  };
  vm.runInNewContext(routeCode,context);
  await vm.runInNewContext('navigateDeckplayNotification("wanted_match","other-collector","listing-a")',context);
  assert.deepEqual(opened,[]);
  assert.match(toasts.join(' '), /Could not verify blocked collectors/);
});
