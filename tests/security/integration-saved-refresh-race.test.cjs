const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

const html=fs.readFileSync(path.resolve(__dirname,'../../index.html'),'utf8');
const start=html.indexOf('let savedListingsLoadVersion=0,savedListingsOwnerId=null;');
const end=html.indexOf('\nlet reportTargetUser=',start);
assert.ok(start>=0&&end>start,'saved loader exists in real index.html');
const source=html.slice(start,end);
function deferred(){let resolve;const promise=new Promise(r=>{resolve=r});return {promise,resolve}}
function harness(){
 const saved=new Set(),calls=[],views=[],notices=[];
 const context={
  currentUser:{id:'buyer-a'},listingAccountVersion:1,saved,
  window:{favoriteActions:{pendingDesired:()=>[]}},
  supabaseClient:{from:table=>{assert.equal(table,'saved_listings');return {
   select:column=>{assert.equal(column,'listing_id');return {eq:(field,owner)=>{
    assert.equal(field,'user_id');const request=deferred();calls.push({owner,request});return request.promise;
   }}}
  }}},
  readMarketplaceRequest:request=>request,
  render:()=>views.push({heart:saved.has('listing-1'),savedOnly:[...saved]}),
  toast:message=>notices.push(message),
  console:{warn:()=>{}}
 };
 vm.createContext(context);
 vm.runInContext(source,context);
 return {context,saved,calls,views,notices};
}
async function flush(){await new Promise(resolve=>setImmediate(resolve))}
test('stale Saved refresh retains pending save in heart and Saved-only view',async()=>{
 const h=harness();const load=h.context.loadSavedListings();assert.equal(h.calls.length,1);
 h.context.window.favoriteActions.pendingDesired=()=>[{id:'listing-1',owner:'buyer-a',epoch:1,save:true}];
 h.calls[0].request.resolve({data:[],error:null});await load;
 assert.equal(h.views.at(-1).heart,true);
 assert.deepEqual(h.views.at(-1).savedOnly,['listing-1']);
});
test('stale Saved refresh retains pending removal in heart and Saved-only view',async()=>{
 const h=harness();const load=h.context.loadSavedListings();
 h.context.window.favoriteActions.pendingDesired=()=>[{id:'listing-1',owner:'buyer-a',epoch:1,save:false}];
 h.calls[0].request.resolve({data:[{listing_id:'listing-1'}],error:null});await load;
 assert.equal(h.views.at(-1).heart,false);
 assert.deepEqual(h.views.at(-1).savedOnly,[]);
});
test('cross-account pending intent cannot leak into new account refresh',async()=>{
 const h=harness();const old=h.context.loadSavedListings();
 h.context.currentUser={id:'buyer-b'};h.context.listingAccountVersion=2;
 h.context.window.favoriteActions.pendingDesired=()=>[{id:'listing-1',owner:'buyer-a',epoch:1,save:true}];
 const newer=h.context.loadSavedListings();
 h.calls[1].request.resolve({data:[],error:null});await newer;
 h.calls[0].request.resolve({data:[{listing_id:'listing-1'}],error:null});await old;
 assert.equal(h.saved.has('listing-1'),false);
 assert.equal(h.views.at(-1).heart,false);
});
test('refresh failure retains previous saves and does not claim confirmation',async()=>{
 const h=harness();
 // Complete the first Saved read to establish this user's account scope.
 // A pre-session Set must be cleared for account isolation.
 const initial=h.context.loadSavedListings();
 h.calls[0].request.resolve({data:[{listing_id:'listing-1'}],error:null});await initial;
 assert.equal(h.saved.has('listing-1'),true);
 const refresh=h.context.loadSavedListings();
 h.calls[1].request.resolve({data:null,error:{message:'timeout'}});await refresh;
 assert.equal(h.saved.has('listing-1'),true);
 assert.match(h.notices.at(-1),/previous saves/);
});
test('a pre-toggle refresh invalidated by a new optimistic write cannot repaint',async()=>{
 const h=harness();const load=h.context.loadSavedListings();
 h.context.saved.add('listing-1');vm.runInContext('++savedListingsLoadVersion',h.context);
 h.calls[0].request.resolve({data:[],error:null});await load;
 assert.equal(h.saved.has('listing-1'),true);
 assert.equal(h.views.length,0);
});
