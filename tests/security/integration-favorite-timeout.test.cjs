const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const vm=require('node:vm');
const source=fs.readFileSync(require('node:path').join(__dirname,'../../favorite-actions.js'),'utf8');
function setup({result={data:{listing_id:'db1'},error:null},writeError=Error('ETIMEDOUT')}={}){
 const state={writes:0,reads:0,toasts:[]};
 const context={currentUser:{id:'buyer'},listingAccountVersion:1,saved:new Set(),items:[{id:'card',databaseId:'db1',sellerId:'seller'}],blockedCollectorIds:new Set(),savedListingsLoadVersion:0,navigator:{onLine:true},window:{},render(){},toast(s){state.toasts.push(s)},openModal(){},setTimeout,clearTimeout,AbortSignal,Error,Promise,Set,Map,JSON,String,Number};
 context.supabaseClient={from(){return {insert(){state.writes++;return Promise.reject(writeError)},delete(){state.writes++;return Promise.resolve({error:null})},select(){return {eq(){return this},maybeSingle(){state.reads++;return Promise.resolve(result)}}}}}};
 vm.runInNewContext(source,context);return {context,state,actions:context.window.favoriteActions};
}
test('uncertain timeout requires status read, never a second write',async()=>{const {state,actions,context}=setup();await actions.toggle('card');assert.equal(actions.uncertain('card'),true);await actions.toggle('card');assert.equal(state.writes,1);assert.equal(state.reads,1);assert.equal(context.saved.has('card'),true);assert.equal(actions.uncertain('card'),false)});
test('unverified status does not unlock duplicate write',async()=>{const {state,actions}=setup({result:{data:undefined,error:null}});await actions.toggle('card');await actions.toggle('card');assert.equal(state.writes,1);assert.equal(state.reads,1);assert.equal(actions.uncertain('card'),true)});
test('offline retry preserves uncertainty without network call',async()=>{const {state,actions,context}=setup();await actions.toggle('card');context.navigator.onLine=false;await actions.toggle('card');assert.equal(state.writes,1);assert.equal(state.reads,0);assert.equal(actions.uncertain('card'),true)});
test('account switch isolates previous pending status',async()=>{const {state,actions,context}=setup();await actions.toggle('card');context.currentUser={id:'other'};context.listingAccountVersion++;assert.equal(actions.uncertain('card'),false);assert.equal(state.writes,1)});
