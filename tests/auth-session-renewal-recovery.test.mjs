import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
const start=html.indexOf('function applyDeckplayAuthSession(');
const end=html.indexOf('// Supabase warns',start);
assert.ok(start>=0&&end>start);
function harness(){
 const calls=[],pending=[];let draftOwner='A';
 const element={classList:{contains:()=>false},replaceChildren(){},textContent:''};
 const ctx=vm.createContext({currentUser:{id:'A'},authSessionGeneration:5,messageAccountVersion:1,blockedCollectorsLoadVersion:0,publicProfileVersion:0,wantedLoadVersion:0,wantedView:'community',
 document:{getElementById:()=>element},window:{},closeModal(){},
 resetSavedListingsForAccount(){calls.push('reset saved')},syncInboxDraftUser(){calls.push('sync drafts');const owner=ctx.currentUser?.id||null;if(owner!==draftOwner){draftOwner=owner;ctx.messageAccountVersion++}},
 updateAccountUI(){calls.push('account UI')},startMessageUpdates(){calls.push('messages')},startNotificationUpdates(){calls.push('notifications')},
 loadBlockedCollectors(){ctx.blockedCollectorsLoadVersion++;return new Promise(resolve=>pending.push(resolve))},
 loadSavedListings(){calls.push('saved')},loadListings(){calls.push('listings')},loadWanted(){calls.push('wanted')},render(){calls.push('render')},items:[],listingSource:'ready'});
 vm.runInContext(html.slice(start,end),ctx);
 return {ctx,calls,pending,apply:vm.runInContext('applyDeckplayAuthSession',ctx)};
}
test('same-account token renewal updates user without changing epoch, drafts or subscriptions',()=>{
 const h=harness(),user={id:'A',email:'renewed@example.invalid'};
 h.apply('TOKEN_REFRESHED',{user});
 assert.equal(h.ctx.currentUser,user);assert.equal(h.ctx.authSessionGeneration,5);
 assert.equal(h.ctx.messageAccountVersion,1);assert.deepEqual(h.calls,[]);assert.equal(h.pending.length,0);
});
test('different-account refresh still goes through account transition',()=>{
 const h=harness();h.apply('TOKEN_REFRESHED',{user:{id:'B'}});
 assert.equal(h.ctx.currentUser.id,'B');assert.equal(h.ctx.authSessionGeneration,6);
 assert.ok(h.calls.includes('sync drafts'));assert.ok(h.calls.includes('messages'));
});
test('a superseded blocked-list request cannot hide or repopulate the current account',async()=>{
 const h=harness();
 h.apply('SIGNED_IN',{user:{id:'B'}});h.apply('SIGNED_IN',{user:{id:'A'}});
 h.apply('TOKEN_REFRESHED',{user:{id:'A'}});
 h.pending[0](false);await Promise.resolve();assert.equal(h.ctx.listingSource,'ready');assert.ok(!h.calls.includes('render'));
 h.pending[1](true);await Promise.resolve();assert.ok(h.calls.includes('listings'));
});
test('late failure from the same account cannot override a more recent blocked-list request',async()=>{
 const h=harness();
 h.apply('SIGNED_IN',{user:{id:'A'}});h.apply('SIGNED_IN',{user:{id:'A'}});
 h.pending[0](false);await Promise.resolve();assert.equal(h.ctx.listingSource,'ready');
 h.pending[1](true);await Promise.resolve();assert.ok(h.calls.includes('listings'));
});
