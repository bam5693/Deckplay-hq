import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

const code=readFileSync('support-center.js','utf8');
function actual(begin,end){
 const a=code.indexOf(begin),b=code.indexOf(end,a);
 assert.ok(a>=0&&b>a, 'Real Support Center function was not found: '+begin);
 return code.slice(a,b);
}
const extracted=[
 actual('async function boundedSupportRead(', '  const labels ='),
 actual('async function loadTickets(append = false)', '  const staffStatusDescriptions='),
 actual('async function loadReplies(id, append, v, u)', '  el("supportRepliesLoadMore").addEventListener')
].join('\n');

const row={id:'ticket-1',owner_id:'owner-a',category:'listing',subject:'An example private issue',
 body:'Synthetic description',status:'open',created_at:'2026-11-11',updated_at:'2026-11-11'};
function pending(){
 let resolve,reject;
 const promise=new Promise((a,b)=>{resolve=a;reject=b});
 return {promise,resolve,reject};
}
async function tick(){for(let i=0;i<12;i++)await Promise.resolve()}
function harness({tickets=[{data:[row],error:null}],replies=[{data:[],error:null}],staff=false}={}){
 const timerMap=new Map(),controls=new Map(),queries=[];
 let nextTimer=0;
 const timer={
  set(fn){const id=++nextTimer;timerMap.set(id,fn);return id},
  clear(id){timerMap.delete(id)},
  fire(){for(const [id,fn] of [...timerMap]){timerMap.delete(id);fn()}},
  count(){return timerMap.size}
 };
 const el=id=>{
  if(!controls.has(id)) controls.set(id,{
   id,disabled:false,hidden:false,textContent:'',style:{},children:[],
   selectedOptions:[{textContent:'Other'}],
   replaceChildren(...nodes){this.children=[...nodes];this.textContent=''},
   append(...nodes){this.children.push(...nodes)},
   prepend(...nodes){this.children.unshift(...nodes)},
   addEventListener(){}
  });
  return controls.get(id);
 };
 const create=tag=>({tag,type:tag,style:{},textContent:'',children:[],
  addEventListener(){},append(...nodes){this.children.push(...nodes)}});
 const listResults=[...tickets],replyResults=[...replies];
 const client={
  from(table){
   assert.ok(['support_tickets','support_ticket_replies'].includes(table));
   const query={
    table,filters:[],select(){return this},order(){return this},
    range(start,end){this.offset=start;this.last=end;return this},
    eq(column,val){this.filters.push(['eq',column,val]);return this},
    neq(column,val){this.filters.push(['neq',column,val]);return this},
    then(ok,fail){
     queries.push({table,filters:[...this.filters],offset:this.offset,last:this.last});
     const queue=table==='support_tickets'?listResults:replyResults;
     const chosen=queue.length?queue.shift():{data:[],error:null};
     return Promise.resolve(chosen).then(ok,fail);
    }
   };
   return query;
  }
 };
 const ctx=vm.createContext({
  console,Promise,Array,Set,Map,Error,Number,
  setTimeout:timer.set,clearTimeout:timer.clear,
  supabaseClient:client,document:{createElement:create,createDocumentFragment:()=>create('fragment')},
  el,status:(id,message)=>{el(id).textContent=message||''},
  labels:{open:'Open',resolved:'Resolved'},date:()=> 'Nov 11',
  userId:'owner-a',generation:0,viewGeneration:1,modal:{classList:{contains:()=>true}},
  isStaff:staff,staffView:staff,staffSafetyOnly:false,staffSort:'newest',
  ticketFilter:'all',ticketCategory:'all',feedbackQueueSubject:null,
  selected:null,tickets:[],ticketOffset:0,ticketListRequest:0,
  loadingTickets:false,moreTickets:false,replyOffset:0,moreReplies:false,
  loadingReplies:false,replyRequest:0,replyDrafts:new Map(),
  showTicket:async()=>{}
 });
 ctx.valid=(v,u)=>v===ctx.generation && ctx.userId===u;
 ctx.validWrite=(v,u)=>v===ctx.viewGeneration && ctx.userId===u;
 vm.runInContext(extracted,ctx,{filename:'support-center-recovered.js'});
 return {ctx,el,timer,queries,
  load:()=>vm.runInContext('loadTickets(false)',ctx),
  older:()=>vm.runInContext('loadTickets(true)',ctx),
  loadReplies:(id='ticket-1')=>vm.runInContext('loadReplies('+JSON.stringify(id)+',false,viewGeneration,userId)',ctx),
  pushTicket:v=>listResults.push(v),pushReply:v=>replyResults.push(v)};
}

test('real empty ticket page is displayed as empty and still allows later refresh',async()=>{
 const h=harness({tickets:[{data:[],error:null}]});
 await h.load();
 assert.match(h.el('supportListStatus').textContent,/No tickets in this view/);
 assert.equal(h.el('supportLoadMore').disabled,false);
 assert.equal(h.timer.count(),0);
});

test('null ticket result never erases an earlier valid private ticket or claims empty inbox',async()=>{
 const h=harness({tickets:[{data:[row],error:null},{data:null,error:null}]});
 await h.load();
 assert.equal(h.el('supportTicketList').children.length,1);
 await h.load();
 assert.match(h.el('supportListStatus').textContent,/Tickets could not load/);
 assert.equal(h.el('supportTicketList').children.length,1);
 assert.equal(h.ctx.tickets.length,1);
});

test('own-ticket view refuses cross-account rows even from malformed API data',async()=>{
 const other={...row,id:'ticket-other',owner_id:'owner-b',subject:'Private other account'};
 const h=harness({tickets:[{data:[other],error:null}]});
 await h.load();
 assert.match(h.el('supportListStatus').textContent,/Tickets could not load/);
 assert.equal(h.el('supportTicketList').children.length,0);
 assert.equal(h.ctx.tickets.length,0);
 assert.ok(h.queries[0].filters.some(f=>f[1]==='owner_id'&&f[2]==='owner-a'));
});

test('stalled ticket query times out, unlocks refresh, and a retry succeeds',async()=>{
 const d=pending(),h=harness({tickets:[d.promise,{data:[row],error:null}]});
 const first=h.load();
 await tick();
 assert.equal(h.timer.count(),1);
 h.timer.fire();
 await first;
 assert.match(h.el('supportListStatus').textContent,/Tickets could not load/);
 assert.equal(h.el('supportLoadMore').disabled,false);
 assert.equal(h.ctx.loadingTickets,false);
 await h.load();
 assert.equal(h.el('supportTicketList').children.length,1);
 d.resolve({data:[{...row,id:'late-ticket'}],error:null});
 await tick();
 assert.equal(h.ctx.tickets.length,1);
 assert.equal(h.ctx.tickets[0].id,'ticket-1');
});

test('null replies are a retryable failure, not the legitimate No replies yet message',async()=>{
 const h=harness({replies:[{data:null,error:null}]});
 h.ctx.selected='ticket-1';
 await h.loadReplies();
 assert.match(h.el('supportReplies').textContent,/Replies could not load/);
 assert.equal(h.el('supportRepliesRetry').hidden,false);
 assert.equal(h.el('supportRepliesLoadMore').disabled,false);
 assert.equal(h.ctx.loadingReplies,false);
});

test('legitimate empty replies list displays No replies yet',async()=>{
 const h=harness();h.ctx.selected='ticket-1';
 await h.loadReplies();
 assert.match(h.el('supportReplies').textContent,/No replies yet/);
 assert.equal(h.el('supportRepliesRetry').hidden,true);
 assert.equal(h.timer.count(),0);
});

test('pending reply read times out with Retry and a late result cannot populate evidence',async()=>{
 const d=pending(),h=harness({replies:[d.promise]});
 h.ctx.selected='ticket-1';
 const request=h.loadReplies();await tick();
 assert.equal(h.timer.count(),1);
 h.timer.fire();await request;
 assert.match(h.el('supportReplies').textContent,/Replies could not load/);
 assert.equal(h.el('supportRepliesRetry').hidden,false);
 d.resolve({data:[{id:'reply-late',author_id:'owner-a',body:'Private late reply',created_at:'now'}],error:null});
 await tick();
 assert.equal(h.el('supportReplies').children.length,0);
 assert.doesNotMatch(h.el('supportReplies').textContent,/Private late reply/);
});

test('account change during pending private ticket read suppresses the stale result',async()=>{
 const d=pending(),h=harness({tickets:[d.promise]});
 const first=h.load();await tick();
 h.ctx.userId='owner-b';h.ctx.viewGeneration=2;
 d.resolve({data:[row],error:null});await first;
 assert.equal(h.el('supportTicketList').children.length,0);
 assert.equal(h.ctx.tickets.length,0);
});
