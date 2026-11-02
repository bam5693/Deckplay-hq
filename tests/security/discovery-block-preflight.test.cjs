const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.resolve(__dirname, '../../index.html'), 'utf8');
function slice(start, end) {
  const first = html.indexOf(start);
  const last = html.indexOf(end, first);
  assert.ok(first >= 0 && last > first, 'Expected live discovery handler: ' + start);
  return html.slice(first, last);
}
const validator = slice('function validBlockedCollectorRows(rows){', '\n');
const globalHandler = slice('async function loadBlockedCollectors(){', '\nlet sellerRatingCache');
const wantedHandler = slice('async function loadWanted(){', '\nfunction toggleWanted(');

function globalFixture(rows) {
  const blockedCollectorIds = new Set(['previously-blocked']);
  const context = {
    currentUser: {id:'buyer-a'}, blockedCollectorsLoadVersion:0, blockedCollectorIds,
    readMarketplaceRequest: async () => ({data:rows,error:null}),
    supabaseClient: {from:()=>({select(){return this},eq(){return this}})},
    console:{warn(){}}, Set
  };
  vm.runInNewContext(validator + '\n' + globalHandler, context);
  return {context,blockedCollectorIds};
}

function wantedFixture(rows) {
  const grid = {innerHTML:'',textContent:'',querySelectorAll:()=>[]};
  const context = {
    wantedLoadVersion:0,listingAccountVersion:1,currentUser:{id:'buyer-a'},
    wantedVisiblePosts:new Map(),wantedVisibleOwner:null,wantedVisibleEpoch:0,
    wantedVisibleBlockedIds:new Set(),blockedCollectorIds:new Set(),
    document:{getElementById:id=>id==='wantedGrid'?grid:{options:[]}},
    supabaseClient:{from:table=>({table,select(){return this},eq(){return this},order(){return this},limit(){return this},in(){return this}})},
    readMarketplaceRequest:async query=>query.table==='user_blocks'
      ?{data:rows,error:null}
      :query.table==='wanted_posts'
        ?{data:[{id:'wanted-1',user_id:'blocked-seller',title:'PRIVATE WANTED',game:'pokemon'}],error:null}
        :{data:[],error:null},
    escapeHtml:value=>String(value||''),tcgNames:{},
    wantedPublicNotes:()=>'',wantedMatchContainer:()=>'',
    Map,Set,Promise
  };
  vm.runInNewContext(validator + '\n' + wantedHandler, context);
  return {context,grid};
}

test('malformed global blocked-seller response never clears the previous block list',async()=>{
  for(const rows of [null,[{}],[null],[{blocked_id:''}]]){
    const h=globalFixture(rows);
    assert.equal(await h.context.loadBlockedCollectors(),false);
    assert.equal(h.blockedCollectorIds.has('previously-blocked'),true);
  }
});

test('malformed Wanted blocked-seller response hides authors and offers retry',async()=>{
  for(const rows of [null,[{}],[null],[{blocked_id:''}]]){
    const h=wantedFixture(rows);
    await h.context.loadWanted();
    assert.match(h.grid.innerHTML,/Retry wanted posts/);
    assert.doesNotMatch(h.grid.innerHTML,/PRIVATE WANTED/);
  }
});

test('valid blocked list still filters Wanted, and valid empty list still loads it',async()=>{
  const blocked=wantedFixture([{blocked_id:'blocked-seller'}]);
  await blocked.context.loadWanted();
  assert.doesNotMatch(blocked.grid.innerHTML,/PRIVATE WANTED/);
  const open=wantedFixture([]);
  await open.context.loadWanted();
  assert.match(open.grid.innerHTML,/PRIVATE WANTED/);
});

test('valid global block refresh replaces stale blocks',async()=>{
  const h=globalFixture([{blocked_id:'blocked-seller'}]);
  assert.equal(await h.context.loadBlockedCollectors(),true);
  assert.equal(h.blockedCollectorIds.has('previously-blocked'),false);
  assert.equal(h.blockedCollectorIds.has('blocked-seller'),true);
});
