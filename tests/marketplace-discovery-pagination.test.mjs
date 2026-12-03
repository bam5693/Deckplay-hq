import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const html=fs.readFileSync('index.html','utf8');
function between(a,b){const i=html.indexOf(a),j=html.indexOf(b,i);assert.ok(i>=0&&j>i);return html.slice(i,j)}
const source=between('const MARKET_PAGE_SIZE=','function updateAccountUI(){');
const search=between('function marketplaceSearchText','function marketplaceCurrentSearchDescription');
const id=n=>'10000000-0000-4000-8000-'+String(n).padStart(12,'0');
const seller='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const stamp='2026-11-14T12:00:00.123456+00:00';
const row=n=>({id:id(n),seller_id:seller,title:'Card '+n,category:'trading_cards',price:5,created_at:stamp});
function harness(pages,{blocked=false,pending=null}={}){
 let calls=0,sorts=[],cursors=[],renders=[];
 const env={items:[],listingSource:'loading',listingsLoadVersion:0,listingAccountVersion:0,currentUser:{id:'buyer'},blockedCollectorIds:new Set(blocked?[seller]:[]),console:{warn(){}},Date,render(){renders.push({state:env.listingSource,rows:env.items.length})},marketplaceItemFromRow:(r,profile)=>({...r,profile}),readMarketplaceRequest:async request=>request.result(),supabaseClient:{from(table){
  return {select(){return this},eq(){return this},order(k,o){sorts.push([k,o.ascending]);return this},limit(n){assert.equal(n,200);return this},or(f){cursors.push(f);return this},in(k,values){assert.ok(values.length<=100);return this},result(){if(table==='profiles')return {data:[{id:seller,username:'seller'}]};let v=pages[calls++];return v instanceof Error?{error:v}:v?.then?v:{data:v??[]}}}
 }}};
 const c=vm.createContext(env);vm.runInContext(source,c);return {env,calls:()=>calls,sorts,cursors,renders,load:(append=false)=>vm.runInContext(append?'loadListings(true)':'loadListings()',c)};
}
test('short server pages continue to exhausted catalog with stable timestamp-ID keyset',async()=>{
 const h=harness([[row(5),row(4)],[row(3)],[row(2),row(1)],[]]);await h.load();
 assert.equal(h.calls(),4);assert.equal(h.env.listingSource,'live');assert.equal(h.env.items.length,5);assert.equal(h.cursors.length,3);
 assert.match(h.cursors[0],/created_at\.eq\.2026-11-14T12:00:00\.123456\+00:00,id\.lt\.10000000-0000-4000-8000-000000000004/);
 assert.deepEqual(h.sorts.slice(0,2),[['created_at',false],['id',false]]);
});
test('later page error preserves loaded catalog with partial state rather than false empty',async()=>{
 const h=harness([[row(1)],new Error('offline')]);await h.load();assert.equal(h.env.listingSource,'partial');assert.equal(h.env.items.length,1);
});
test('initial error shows failure, not no listings',async()=>{
 const h=harness([new Error('offline')]);await h.load();assert.equal(h.env.listingSource,'error');assert.equal(h.env.items.length,0);
});
test('repeated page cannot loop or duplicate results',async()=>{
 const h=harness([[row(1)],[row(1)]]);await h.load();assert.equal(h.calls(),2);assert.equal(h.env.listingSource,'partial');assert.equal(h.env.items.length,1);
});
test('catalog limit stays bounded and declares incomplete state',async()=>{
 const pages=Array.from({length:10},(_,i)=>Array.from({length:200},(_,j)=>row(2000-i*200-j)));
 const h=harness(pages);await h.load();assert.equal(h.calls(),10);assert.equal(h.env.items.length,2000);assert.equal(h.env.listingSource,'partial');
});
test(' blocked seller rows still participate in paging but never render',async()=>{
 const h=harness([[row(1)],[]],{blocked:true});await h.load();assert.equal(h.env.listingSource,'live');assert.equal(h.env.items.length,0);assert.equal(h.calls(),2);
});
test('account change invalidates in-flight catalog result',async()=>{
 let done;const wait=new Promise(r=>done=r),h=harness([wait]);const work=h.load();h.env.listingAccountVersion++;h.env.currentUser={id:'other'};done({data:[row(1)]});await work;assert.equal(h.env.items.length,0);
});
test('exact set/card identifiers with whitespace and accents',()=>{
 const c=vm.createContext({});vm.runInContext(search,c);const norm=vm.runInContext('marketplaceSearchText',c),match=vm.runInContext('marketplaceSearchTermMatches',c);
 assert.equal(norm('OP - 17 – 093'),'op17-093');assert.equal(norm('Pokémon'),'pokemon');assert.equal(norm('O-Pee-Chee'),'opeechee');
 assert.equal(match('op17-093',norm('OP-17')),true);assert.equal(match('op170-093','op17'),false);assert.equal(match('shop17','op17'),false);assert.equal(match('op17-0930','op17-093'),false);
});
test('leaving sports resets hidden sports controls, unrelated category controls remain progressive',()=>{
 const map=new Map();const doc={getElementById(id){if(!map.has(id))map.set(id,{value:'old',hidden:false});return map.get(id)}};
 const c=vm.createContext({document:doc,cat:'Collectibles',game:'All'});vm.runInContext(between('function syncCollectibleFilter(){','document.getElementById("marketCategory").addEventListener'),c);vm.runInContext('syncCollectibleFilter()',c);
 assert.equal(map.get('marketSportsBranch').hidden,true);for(const id of ['marketSport','marketSportsBrand','marketSportsYear','marketSportsPlayer'])assert.equal(map.get(id).value,'');
 assert.equal(map.get('marketCollectibleWrap').hidden,false);assert.equal(map.get('marketPlatform').value,'All');assert.equal(map.get('marketHardwareType').value,'All');
});
test('incomplete catalog explicitly avoids a definitive empty result',()=>{
 assert.match(html,/No matching listings in the loaded results\. More listings may exist/);
 assert.match(html,/Search and sorting cover loaded items only/);
});

test('continuation removes permanent 2000 row ceiling and retains exact next cursor',async()=>{
 const pages=Array.from({length:10},(_,i)=>Array.from({length:200},(_,j)=>row(2200-i*200-j)));
 pages.push(Array.from({length:200},(_,j)=>row(200-j)),[]);
 const h=harness(pages);await h.load();assert.equal(h.env.items.length,2000);
 await h.load(true);assert.equal(h.env.items.length,2200);assert.equal(h.env.listingSource,'live');
 assert.equal(new Set(h.env.items.map(r=>r.id)).size,2200);assert.match(h.cursors[9],/id\.lt\.10000000-0000-4000-8000-000000000201/);
});
test('continuation retries from last committed cursor after later request failure',async()=>{
 const h=harness([[row(3)],[row(2)],new Error('offline'),[row(1)],[]]);await h.load();assert.equal(h.env.listingSource,'partial');await h.load(true);
 assert.equal(h.env.listingSource,'live');assert.equal(h.env.items.length,3);assert.equal(h.cursors[1],h.cursors[2]);
});
test('stale account cannot extend old cached catalog',async()=>{
 const h=harness([[row(1)],new Error('offline')]);await h.load();h.env.currentUser={id:'other'};h.env.listingAccountVersion++;await h.load(true);assert.equal(h.calls(),2);
});
