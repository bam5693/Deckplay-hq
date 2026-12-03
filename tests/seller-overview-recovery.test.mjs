import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import vm from 'node:vm';

// Evaluate the actual seller-overview module under a tiny browser shim.
// No Supabase network calls, timers or customer data are used.
const source=readFileSync(resolve('seller-overview.js'),'utf8');

const complete={
 active:3,reserved:1,sold:2,removed:0,price_replies:2,
 trade_replies:1,active_asking_total:'120.50'
};
const flushed=()=>new Promise(resolve=>setImmediate(resolve));
function harness({data=complete,paused=2,rpcPromise=null}={}){
 const handlers={};
 const panel={
  open:true,
  addEventListener:(name,fn)=>{handlers[name]=fn}
 };
 const content={textContent:'',innerHTML:'',replaceChildren(){this.innerHTML='';this.textContent=''}};
 const pendingTimers=new Map();let nextTimer=1;
 const clock={
  setTimeout(fn){const id=nextTimer++;pendingTimers.set(id,fn);return id;},
  clearTimeout(id){pendingTimers.delete(id);},
  fire(){for(const [id,fn] of [...pendingTimers]){pendingTimers.delete(id);fn()}}
 };
 const client={
  rpc:()=>rpcPromise||Promise.resolve({data,error:null}),
  from(table){
   assert.equal(table,'listings');
   return {select(){return this},eq(){return this},
    then(resolve,reject){return Promise.resolve({count:paused,error:null}).then(resolve,reject)}
   };
  }
 };
 const document={getElementById(id){
  if(id==='sellerOverview')return panel;
  if(id==='sellerOverviewContent')return content;
  return null;
 }};
 const context={window:{},document,supabaseClient:client,currentUser:{id:'A'},messageAccountVersion:1,
  setTimeout:clock.setTimeout,clearTimeout:clock.clearTimeout,
  Intl,Number,Promise};
 vm.runInNewContext(source,context,{filename:'seller-overview.js'});
 return {panel,content,clock,context,refresh:()=>context.window.sellerOverview.refresh()};
}

test('valid seller counts and exact asking total render without calling any real service',async()=>{
 const h=harness();await h.refresh();
 assert.match(h.content.innerHTML,/Active listings/);
 assert.match(h.content.innerHTML,/Paused listings/);
 assert.match(h.content.innerHTML,/\$120\.50/);
 assert.match(h.content.innerHTML,/Manage 2 paused listings/);
 assert.equal(h.clock.fire(),undefined);
});

test('missing paused count displays Retry rather than false zero',async()=>{
 const h=harness({paused:null});await h.refresh();
 assert.match(h.content.innerHTML,/Retry overview/);
 assert.doesNotMatch(h.content.innerHTML,/Paused listings/);
});
test('missing RPC active listing count displays Retry, not zero',async()=>{
 const h=harness({data:{...complete,active:null}});await h.refresh();
 assert.match(h.content.innerHTML,/Retry overview/);
});
test('blank RPC count displays Retry',async()=>{
 const h=harness({data:{...complete,trade_replies:'  '}});await h.refresh();
 assert.match(h.content.innerHTML,/Retry overview/);
});
test('missing asking total is never presented as $0',async()=>{
 const h=harness({data:{...complete,active_asking_total:null}});await h.refresh();
 assert.match(h.content.innerHTML,/Retry overview/);
 assert.doesNotMatch(h.content.innerHTML,/\$0\.00/);
});
test('real zero counts and zero asking total remain valid',async()=>{
 const data=Object.fromEntries(Object.keys(complete).map(k=>[k,0]));
 const h=harness({data,paused:0});await h.refresh();
 assert.match(h.content.innerHTML,/\$0\.00/);
 assert.match(h.content.innerHTML,/Paused listings/);
 assert.doesNotMatch(h.content.innerHTML,/Retry overview/);
});

test('a stalled mobile RPC times out and offers Retry',async()=>{
 const never=new Promise(()=>{});
 const h=harness({rpcPromise:never});const request=h.refresh();
 await flushed();
 assert.match(h.content.textContent,/Loading/);
 h.clock.fire();
 await request;
 assert.match(h.content.innerHTML,/Retry overview/);
});
test('account switch suppresses stale response and does not display another seller data',async()=>{
 let completePending;
 const delayed=new Promise(resolve=>{completePending=resolve;});
 const h=harness({rpcPromise:delayed});
 const run=h.refresh();
 h.context.currentUser={id:'B'};h.context.messageAccountVersion=2;
 completePending({data:complete,error:null});await run;
 assert.doesNotMatch(h.content.innerHTML,/Active listings/);
});
