import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';

const source=readFileSync('support-center.js','utf8');
function actual(begin,end){
 const i=source.indexOf(begin),j=source.indexOf(end,i+1);
 assert.ok(i>=0&&j>i,'Missing actual Support Center function: '+begin);
 return source.slice(i,j);
}
// Test real functions from the recovered application, not a rewritten model.
const code=[
 actual('function markSupportUnconfirmed(name,id){','  function confirmSupportWrite(name,params,owner){'),
 actual('function clearPrivate(retainUnconfirmed=false)', '  const menu ='),
 actual('async function show() {','  // This is a privileged, read-only count query.'),
 actual('async function showTicket(id){','  // Newest replies are loaded first')
].join('\n');

const ticket={id:'ticket-1',owner_id:'owner-a',subject:'Synthetic card issue',body:'Synthetic card listing',
 created_at:'2026-11-11',updated_at:'2026-11-11',status:'open'};
function fixture({owner='owner-a',currentOwner='owner-a',createUnconfirmed=false,
 replyIds=[],statusIds=[],drafts=[],pending=[],selectedTicket=ticket}={}){
 const elements=new Map(),counters={reset:0,modes:0,reads:0,replies:0},events=[];
 const el=id=>{
  if(!elements.has(id)){
   const node={
    id,value:'',hidden:false,disabled:false,textContent:'',selectedOptions:[{textContent:'All'}],
    children:[],style:{},
    reset(){counters.reset++},
    querySelector(){return {disabled:false}},
    setAttribute(){},replaceChildren(){this.children=[];this.textContent=''},
    focus(){}
   };
   elements.set(id,node);
  }
  return elements.get(id);
 };
 el('supportSubject').value='Original submitted support subject';
 el('supportDescription').value='Original private submitted details from owner';
 const filters=[{dataset:{supportFilter:'all'},setAttribute(){}}];
 const modal={id:'supportModal',
  classList:{contains:name=>name==='open'},
  querySelectorAll:()=>filters};
 const ctx=vm.createContext({
  el,modal,
  currentUser:currentOwner?{id:currentOwner}:null,userId:owner,
  generation:0,viewGeneration:0,
  createUnconfirmed,replyUnconfirmed:new Set(replyIds),statusUnconfirmed:new Set(statusIds),
  replyDrafts:new Map(drafts),supportWriteKeys:new Map([["owner-a:create_support_ticket:new",{owner:"owner-a",uuid:"f019b2a0-03a2-4c17-a8c7-000000000001",payload:"[]"}]]),
  pendingSupportWrites:new Map(pending.map(x=>[x.name+":"+(x.id||"new"),x])),
  createRequest:0,replySubmitRequest:0,statusSubmitRequest:0,
  ticketListRequest:0,loadingTickets:false,moreTickets:false,ticketOffset:0,
  replyRequest:0,replyOffset:0,moreReplies:false,loadingReplies:false,
  selected:null,tickets:[selectedTicket],isStaff:false,
  staffView:false,staffSafetyOnly:false,staffSort:'newest',
  ticketFilter:'all',ticketCategory:'all',feedbackQueueSubject:null,
  feedbackDraft:null,
  status:(id,message)=>{el(id).textContent=message||''},
  updateReplyCount:()=>{},updateStaffStatusHint:()=>{},
  setTradeConcernMode:()=>{counters.modes++},
  setFeedbackMode:()=>{counters.modes++},
  setListingReportMode:()=>{counters.modes++},
  openModal:()=>{},loadTickets:async()=>{counters.reads++;ctx.tickets=[selectedTicket]},
  loadReplies:async()=>{counters.replies++},
  boundedSupportRead:async()=>({data:false,error:null}),
  supabaseClient:{rpc:()=>({})},
  validWrite:(v,u)=>v===ctx.viewGeneration&&u===ctx.userId,
  labels:{open:'Open'},date:()=> 'Nov 11',
  nextSteps:{open:'Check this ticket for updates.'},
  Promise,Error,Map,Set,Array,Number,
  console:{warn:(...args)=>events.push(args)}
 });
 vm.runInContext(code,ctx,{filename:'support-center-recovered.js'});
 return {ctx,el,counters,events,
  show:()=>vm.runInContext('show()',ctx),
  ticket:id=>vm.runInContext('showTicket('+JSON.stringify(id)+')',ctx),
  reset:()=>vm.runInContext('clearPrivate()',ctx)};
}

test('same-owner reopen keeps unconfirmed create warning and submitted draft',async()=>{
 const h=fixture({createUnconfirmed:true});
 await h.show();
 assert.equal(h.ctx.createUnconfirmed,true);
 assert.equal(h.el('supportSubject').value,'Original submitted support subject');
 assert.equal(h.el('supportDescription').value,'Original private submitted details from owner');
 assert.equal(h.counters.reset,0);
 assert.match(h.el('supportCreateStatus').textContent,/unconfirmed.*Check My tickets/i);
 assert.equal(h.counters.reads,1);
});

test('same-owner reopen retains only uncertain reply drafts',async()=>{
 const h=fixture({replyIds:['ticket-1'],
  drafts:[['ticket-1','Unconfirmed reply text'],['ticket-2','Ordinary unsent text']]});
 await h.show();
 assert.equal(h.ctx.replyUnconfirmed.has('ticket-1'),true);
 assert.equal(h.ctx.replyDrafts.get('ticket-1'),'Unconfirmed reply text');
 assert.equal(h.ctx.replyDrafts.has('ticket-2'),false);
 await h.ticket('ticket-1');
 assert.equal(h.el('supportReplyBody').value,'Unconfirmed reply text');
 assert.match(h.el('supportReplyStatus').textContent,/unconfirmed.*Check this ticket/i);
});

test('same-owner reopen restores unconfirmed moderator status warning for ticket',async()=>{
 const h=fixture({statusIds:['ticket-1']});
 await h.show();await h.ticket('ticket-1');
 assert.equal(h.ctx.statusUnconfirmed.has('ticket-1'),true);
 assert.match(h.el('supportReplyStatus').textContent,/unconfirmed.*verify/i);
});

test('switching to a different owner clears all uncertain flags and drafts',async()=>{
 const h=fixture({owner:'owner-a',currentOwner:'owner-b',createUnconfirmed:true,
  replyIds:['ticket-1'],statusIds:['ticket-1'],drafts:[['ticket-1','old private note']]});
 await h.show();
 assert.equal(h.ctx.userId,'owner-b');
 assert.equal(h.ctx.createUnconfirmed,false);
 assert.equal(h.ctx.replyUnconfirmed.size,0);
 assert.equal(h.ctx.statusUnconfirmed.size,0);
 assert.equal(h.ctx.replyDrafts.size,0);
 assert.equal(h.el('supportSubject').value,'Original submitted support subject');
 assert.equal(h.counters.reset,1);
 assert.doesNotMatch(h.el('supportCreateStatus').textContent,/unconfirmed/);
});

test('signed-out opening discards any old private uncertain state',async()=>{
 const h=fixture({currentOwner:null,createUnconfirmed:true,replyIds:['ticket-1'],
  drafts:[['ticket-1','private']]});
 await h.show();
 assert.equal(h.ctx.userId,null);
 assert.equal(h.ctx.createUnconfirmed,false);
 assert.equal(h.ctx.replyUnconfirmed.size,0);
 assert.equal(h.ctx.replyDrafts.size,0);
 assert.equal(h.counters.reads,0);
});

test('ordinary reopen stays blank and retains no unrelated old reply drafts',async()=>{
 const h=fixture({drafts:[['ticket-1','ordinary old note']]});
 await h.show();
 assert.equal(h.counters.reset,1);
 assert.equal(h.counters.modes,3);
 assert.equal(h.ctx.replyDrafts.size,0);
 assert.equal(h.el('supportCreateStatus').textContent,'');
});

test('auth reset always purges private uncertain state even for same owner',async()=>{
 const h=fixture({createUnconfirmed:true,replyIds:['ticket-1'],statusIds:['ticket-1'],
  drafts:[['ticket-1','private unconfirmed reply']]});
 h.reset(); // Actual auth handler calls clearPrivate() without retain argument.
 assert.equal(h.ctx.createUnconfirmed,false);
 assert.equal(h.ctx.replyUnconfirmed.size,0);
 assert.equal(h.ctx.statusUnconfirmed.size,0);
 assert.equal(h.ctx.replyDrafts.size,0);
});

test('selecting a different ticket does not show another ticket uncertainty warning',async()=>{
 const h=fixture({replyIds:['other-ticket'],statusIds:['third-ticket']});
 await h.show();await h.ticket('ticket-1');
 assert.equal(h.el('supportReplyStatus').textContent,'');
});


test('same-owner reopen retains opaque pending request key only in tab memory',async()=>{
 const h=fixture({createUnconfirmed:true});
 assert.equal(h.ctx.supportWriteKeys.size,1);
 await h.show();
 assert.equal(h.ctx.supportWriteKeys.size,1);
 assert.equal([...h.ctx.supportWriteKeys.values()][0].owner,'owner-a');
});

test('account switch purges request keys before showing the second account',async()=>{
 const h=fixture({owner:'owner-a',currentOwner:'owner-b',createUnconfirmed:true});
 assert.equal(h.ctx.supportWriteKeys.size,1);
 await h.show();
 assert.equal(h.ctx.supportWriteKeys.size,0);
});

test('auth reset clears support request keys even when the same account signs back in',()=>{
 const h=fixture({createUnconfirmed:true});
 h.reset();
 assert.equal(h.ctx.supportWriteKeys.size,0);
});


test('reopening mid-flight creation marks it uncertain and keeps entered ticket details',async()=>{
 const h=fixture({pending:[{name:'create_support_ticket',id:null,owner:'owner-a',token:1,view:0}]});
 await h.show();
 assert.equal(h.ctx.createUnconfirmed,true);
 assert.equal(h.counters.reset,0);
 assert.equal(h.el('supportSubject').value,'Original submitted support subject');
 assert.match(h.el('supportCreateStatus').textContent,/unconfirmed/);
});

test('reopening mid-flight reply retains the submitted draft and prevents blind resend',async()=>{
 const h=fixture({
  drafts:[['ticket-1','Submitted private reply']],
  pending:[{name:'reply_support_ticket',id:'ticket-1',owner:'owner-a',token:1,view:0}]
 });
 await h.show();
 assert.equal(h.ctx.replyUnconfirmed.has('ticket-1'),true);
 assert.equal(h.ctx.replyDrafts.get('ticket-1'),'Submitted private reply');
 await h.ticket('ticket-1');
 assert.match(h.el('supportReplyStatus').textContent,/unconfirmed/);
});

test('reopening mid-flight moderator status marks only the matching ticket uncertain',async()=>{
 const h=fixture({
  pending:[{name:'set_support_ticket_status',id:'ticket-1',owner:'owner-a',token:1,view:0}]
 });
 await h.show();await h.ticket('ticket-1');
 assert.equal(h.ctx.statusUnconfirmed.has('ticket-1'),true);
 assert.match(h.el('supportReplyStatus').textContent,/unconfirmed/);
 assert.equal(h.ctx.replyUnconfirmed.size,0);
});

test('account change discards previous user pending writes and uncertainty',async()=>{
 const h=fixture({owner:'owner-a',currentOwner:'owner-b',
  pending:[{name:'create_support_ticket',id:null,owner:'owner-a',token:1,view:0}]});
 await h.show();
 assert.equal(h.ctx.pendingSupportWrites.size,0);
 assert.equal(h.ctx.createUnconfirmed,false);
 assert.equal(h.ctx.userId,'owner-b');
});
