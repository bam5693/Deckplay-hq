import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

const source=readFileSync('support-center.js','utf8');
function actual(begin,end){
 const a=source.indexOf(begin),b=source.indexOf(end,a);
 assert.ok(a>=0&&b>a,'Could not locate real handler: '+begin);
 return source.slice(a,b);
}
const realSource=[
 actual('async function boundedSupportWrite(', '  const labels ='),
 actual('el("supportNewForm").addEventListener("submit",async e=>{','  const updateReplyCount='),
 actual('el("supportReplyForm").addEventListener("submit",async e=>{','  el("supportSetStatus").addEventListener("click",async e=>{'),
 actual('el("supportSetStatus").addEventListener("click",async e=>{','  supabaseClient.auth.onAuthStateChange(')
].join('\n');
const flush=async()=>{for(let i=0;i<16;i++)await Promise.resolve()};
function deferred(){let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b});return {promise,resolve,reject}}

function harness(respond={},options={}){
 let generatedIds=0;
 const secureRandom=()=>`f019b2a0-03a2-4c17-a8c7-${String(++generatedIds).padStart(12,'0')}`;
 const events={},fields=new Map(),timers=new Map(),calls=[],refresh={tickets:0,staff:0};
 let timerId=0;
 const clock={
  set(fn){const id=++timerId;timers.set(id,fn);return id},
  clear(id){timers.delete(id)},
  fire(){for(const [id,fn] of [...timers]){timers.delete(id);fn()}},
  size(){return timers.size}
 };
 function element(id){
  if(!fields.has(id)){
   const el={id,value:'',hidden:false,disabled:false,textContent:'',checked:false,
    selectedOptions:[{textContent:'General'}],
    focus(){},setAttribute(){},addEventListener(kind,fn){events[id+':'+kind]=fn}};
   fields.set(id,el);
  }
  return fields.get(id);
 }
 for(const id of ['supportNewForm','supportReplyForm','supportSetStatus'])element(id);
 function form(id){
  const obj=element(id);obj.button={disabled:false};
  obj.querySelector=(sel)=>{assert.equal(sel,'button[type="submit"]');return obj.button};
  obj.reset=()=>{obj.resets=(obj.resets||0)+1};
  return obj;
 }
 const create=form('supportNewForm'),reply=form('supportReplyForm');
 element('supportSubject').value='An issue with my card';
 element('supportDescription').value='Synthetic description with more than twenty letters';
 element('supportCategory').value='listing';
 element('supportFeedbackKind').value='other';
 element('supportFeedbackArea').value='general';
 element('supportTradeConcernKind').value='proposal';
 element('supportReportReason').value='misleading';
 element('supportReplyBody').value='Please check my listing again';
 element('supportStatusSelect').value='waiting_on_staff';
 let modalOpen=true;
 const ctx=vm.createContext({
  window:{DECKPLAY_SUPPORT_REQUEST_IDS_V1:options.enabled===true},
  ...(options.uuidAvailable===false?{}:{crypto:{randomUUID:secureRandom}}),
  el:element,status:(id,text)=>{element(id).textContent=text||''},
  supabaseClient:{rpc(name,args){
   calls.push({name,args});
   return respond[name]?respond[name](args,calls.length):
    Promise.resolve(name==='create_support_ticket'?{data:'ticket-new',error:null}:{error:null});
  }},
  userId:'owner-a',viewGeneration:1,createRequest:0,replySubmitRequest:0,statusSubmitRequest:0,
  selected:'ticket-1',feedbackMode:false,tradeConcernMode:false,listingReportId:null,
  isStaff:true,staffView:false,staffSafetyOnly:false,ticketFilter:'all',
  createUnconfirmed:false,replyUnconfirmed:new Set(),statusUnconfirmed:new Set(),
  listingUuid:/^[0-9a-f-]{36}$/,reportReasons:{misleading:'Misleading listing'},
  feedbackKinds:{other:{prefix:''}},feedbackAreas:{general:'General feedback'},
  tradeConcerns:{proposal:{prefix:'',category:'offers_trades'}},
  feedbackTemplateNeedsAnswer:()=>false,captureFeedbackDraft:()=>{},
  feedbackDraft:null,
  replyDrafts:new Map(),
  setTradeConcernMode:()=>{},setListingReportMode:()=>{},updateFeedbackKind:()=>{},
  clearFeedbackQueue:()=>{},resetTicketCategory:()=>{},
  updateReplyCount:()=>{},
  loadTickets:async()=>{refresh.tickets++},
  refreshStaffOverview:async()=>{refresh.staff++},
  modal:{classList:{contains:name=>name==='open'&&modalOpen},querySelectorAll:()=>[]},
  Promise,Error,Object,Number,Array,JSON,
  setTimeout:clock.set,clearTimeout:clock.clear
 });
 ctx.validWrite=(v,u)=>v===ctx.viewGeneration&&ctx.userId===u&&ctx.modal.classList.contains('open');
 vm.runInContext(realSource,ctx,{filename:'real-support-center-handlers.js'});
 return {ctx,calls,fields,clock,refresh,create,reply,element,
  closeModal:()=>{modalOpen=false},openModal:()=>{modalOpen=true},
  pendingSize:()=>vm.runInContext('pendingSupportWrites.size',ctx),
  idCount:()=>generatedIds,
  sendCreate:()=>events['supportNewForm:submit']({preventDefault(){},currentTarget:create}),
  sendReply:()=>events['supportReplyForm:submit']({preventDefault(){},currentTarget:reply}),
  setStatus:()=>events['supportSetStatus:click']({currentTarget:element('supportSetStatus')})
 };
}

test('confirmed ticket creation is still reported and refreshes My tickets',async()=>{
 const h=harness();
 await h.sendCreate();
 assert.equal(h.calls.length,1);
 assert.equal(h.calls[0].name,'create_support_ticket');
 assert.equal(h.create.resets,1);
 assert.equal(h.refresh.tickets,1);
 assert.match(h.element('supportCreateStatus').textContent,/Ticket created/);
 assert.equal(h.create.button.disabled,false);
 assert.equal(h.clock.size(),0);
});

test('timed-out ticket creation preserves draft and blocks an unverified second write',async()=>{
 const wait=deferred(),h=harness({create_support_ticket:()=>wait.promise});
 const request=h.sendCreate();await flush();assert.equal(h.clock.size(),1);
 h.clock.fire();await request;
 assert.equal(h.create.button.disabled,false);
 assert.equal(h.ctx.createUnconfirmed,true);
 assert.equal(h.create.resets,undefined);
 assert.match(h.element('supportCreateStatus').textContent,/unconfirmed/);
 await h.sendCreate();
 assert.equal(h.calls.length,1);
 wait.resolve({data:'late-ticket',error:null});await flush();
 assert.equal(h.refresh.tickets,0);
 assert.equal(h.create.resets,undefined);
});

test('explicit database creation error remains retryable',async()=>{
 let attempts=0;
 const h=harness({create_support_ticket:()=>Promise.resolve(++attempts===1?
  {data:null,error:{message:'Constraint rejected ticket'}}:
  {data:'ticket-new',error:null})});
 await h.sendCreate();
 assert.match(h.element('supportCreateStatus').textContent,/Constraint rejected ticket/);
 assert.equal(h.ctx.createUnconfirmed,false);
 await h.sendCreate();
 assert.equal(h.calls.length,2);
 assert.match(h.element('supportCreateStatus').textContent,/Ticket created/);
});

test('successful reply clears its own submitted text and reloads ticket replies',async()=>{
 const h=harness();
 await h.sendReply();
 assert.equal(h.calls[0].name,'reply_support_ticket');
 assert.equal(h.element('supportReplyBody').value,'');
 assert.equal(h.refresh.tickets,1);
 assert.match(h.element('supportReplyStatus').textContent,/Reply sent/);
 assert.equal(h.reply.button.disabled,false);
 assert.equal(h.clock.size(),0);
});

test('reply timeout prevents blind duplicate and leaves current text intact',async()=>{
 const wait=deferred(),h=harness({reply_support_ticket:()=>wait.promise});
 const original=h.element('supportReplyBody').value;
 const request=h.sendReply();await flush();assert.equal(h.clock.size(),1);
 h.clock.fire();await request;
 assert.equal(h.reply.button.disabled,false);
 assert.equal(h.ctx.replyUnconfirmed.has('ticket-1'),true);
 assert.equal(h.element('supportReplyBody').value,original);
 await h.sendReply();
 assert.equal(h.calls.length,1);
 wait.resolve({error:null});await flush();
 assert.equal(h.refresh.tickets,0);
 assert.equal(h.element('supportReplyBody').value,original);
});

test('autofill-style reply without input event persists during an uncertain timeout',async()=>{
 const wait=deferred(),h=harness({reply_support_ticket:()=>wait.promise});
 // The text value was changed without dispatching an input event.
 assert.equal(h.ctx.replyDrafts.has('ticket-1'),false);
 const expected=h.element('supportReplyBody').value;
 const request=h.sendReply();await flush();
 assert.equal(h.ctx.replyDrafts.get('ticket-1'),expected);
 h.clock.fire();await request;
 assert.equal(h.ctx.replyUnconfirmed.has('ticket-1'),true);
 assert.equal(h.ctx.replyDrafts.get('ticket-1'),expected);
 assert.equal(h.calls.length,1);
 wait.resolve({error:null});await flush();
 assert.equal(h.ctx.replyDrafts.get('ticket-1'),expected);
 assert.equal(h.refresh.tickets,0);
});

test('later edits replace the submitted snapshot while a reply remains uncertain',async()=>{
 const wait=deferred(),h=harness({reply_support_ticket:()=>wait.promise});
 const request=h.sendReply();await flush();
 // In the app, this map update comes from the reply input event.
 const newer='My additional explanation written after sending';
 h.element('supportReplyBody').value=newer;
 h.ctx.replyDrafts.set('ticket-1',newer);
 h.clock.fire();await request;
 assert.equal(h.ctx.replyUnconfirmed.has('ticket-1'),true);
 assert.equal(h.ctx.replyDrafts.get('ticket-1'),newer);
 assert.equal(h.element('supportReplyBody').value,newer);
 wait.resolve({error:null});await flush();
 assert.equal(h.ctx.replyDrafts.get('ticket-1'),newer);
});

test('confirmed reply clears the exact submitted snapshot without an input event',async()=>{
 const h=harness();
 await h.sendReply();
 assert.equal(h.ctx.replyDrafts.has('ticket-1'),false);
 assert.equal(h.element('supportReplyBody').value,'');
 assert.equal(h.calls.filter(c=>c.name==='reply_support_ticket').length,1);
});

test('uncertain reply for first ticket does not block another ticket',async()=>{
 const wait=deferred(),h=harness({reply_support_ticket:(a)=>{
  return a.p_ticket_id==='ticket-1'?wait.promise:Promise.resolve({error:null});
 }});
 const first=h.sendReply();await flush();h.clock.fire();await first;
 h.ctx.selected='ticket-2';
 h.element('supportReplyBody').value='New message for separate ticket';
 await h.sendReply();
 assert.equal(h.calls.length,2);
 assert.equal(h.calls[1].args.p_ticket_id,'ticket-2');
 assert.match(h.element('supportReplyStatus').textContent,/Reply sent/);
});

test('changing accounts during pending reply never confirms prior account response',async()=>{
 const wait=deferred(),h=harness({reply_support_ticket:()=>wait.promise});
 const first=h.sendReply();await flush();
 h.ctx.userId='owner-b';h.ctx.viewGeneration=2;
 wait.resolve({error:null});await first;
 assert.equal(h.refresh.tickets,0);
 assert.equal(h.element('supportReplyBody').value,'Please check my listing again');
 assert.equal(h.ctx.replyUnconfirmed.has('ticket-1'),false);
});

test('moderator status timeout does not blindly update same ticket twice',async()=>{
 const wait=deferred(),h=harness({set_support_ticket_status:()=>wait.promise});
 const first=h.setStatus();await flush();assert.equal(h.clock.size(),1);
 h.clock.fire();await first;
 assert.equal(h.ctx.statusUnconfirmed.has('ticket-1'),true);
 assert.equal(h.element('supportSetStatus').disabled,false);
 assert.match(h.element('supportReplyStatus').textContent,/unconfirmed/);
 await h.setStatus();assert.equal(h.calls.length,1);
 wait.resolve({error:null});await flush();
 assert.equal(h.refresh.tickets,0);
});

test('confirmed moderator status still refreshes the ticket and staff counts',async()=>{
 const h=harness();
 await h.setStatus();
 assert.equal(h.calls.length,1);
 assert.equal(h.calls[0].name,'set_support_ticket_status');
 assert.equal(h.calls[0].args.p_status,'waiting_on_staff');
 assert.equal(h.refresh.tickets,1);
 assert.equal(h.refresh.staff,1);
 assert.match(h.element('supportReplyStatus').textContent,/Ticket status updated/);
 assert.equal(h.clock.size(),0);
});


test('request-ID mode defaults off and preserves legacy RPC args without minting a key',async()=>{
 const h=harness();
 await h.sendCreate();
 assert.equal(h.calls[0].name,'create_support_ticket');
 assert.equal(h.calls[0].args.p_request_id,undefined);
 assert.equal(h.idCount(),0);
});

test('approved request-ID mode routes create ticket to new RPC with secure UUID',async()=>{
 const h=harness({}, {enabled:true});
 await h.sendCreate();
 assert.equal(h.calls.length,1);
 assert.equal(h.calls[0].name,'create_support_ticket_once');
 assert.match(h.calls[0].args.p_request_id,/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
 assert.equal(h.calls[0].args.p_category,'listing');
 assert.equal(h.calls[0].args.p_subject,'An issue with my card');
 assert.match(h.calls[0].args.p_body,/Synthetic description/);
 assert.equal(h.idCount(),1);
});

test('approved request-ID mode routes reply and staff status through distinct keyed RPCs',async()=>{
 const h=harness({}, {enabled:true});
 await h.sendReply();
 await h.setStatus();
 assert.deepEqual(h.calls.map(x=>x.name),['reply_support_ticket_once','set_support_ticket_status_once']);
 assert.equal(h.calls[0].args.p_ticket_id,'ticket-1');
 assert.equal(h.calls[0].args.p_body,'Please check my listing again');
 assert.equal(h.calls[1].args.p_ticket_id,'ticket-1');
 assert.equal(h.calls[1].args.p_status,'waiting_on_staff');
 assert.notEqual(h.calls[0].args.p_request_id,h.calls[1].args.p_request_id);
 assert.equal(h.idCount(),2);
});

test('enabled request IDs without secure UUID fail closed without any legacy write',async()=>{
 const h=harness({}, {enabled:true,uuidAvailable:false});
 await h.sendCreate();
 assert.equal(h.calls.length,0);
 assert.equal(h.idCount(),0);
 assert.equal(h.create.button.disabled,false);
 assert.match(h.element('supportCreateStatus').textContent,/Secure support request IDs are unavailable/);
 assert.equal(h.ctx.createUnconfirmed,false);
 await h.sendReply();
 await h.setStatus();
 assert.equal(h.calls.length,0);
 assert.match(h.element('supportReplyStatus').textContent,/Secure support request IDs are unavailable/);
});

test('missing new RPC returns error and never retries using unsafe legacy RPC',async()=>{
 const h=harness({
  create_support_ticket_once:()=>Promise.resolve({data:null,error:{message:'New support RPC not installed'}})
 },{enabled:true});
 await h.sendCreate();
 assert.equal(h.calls.length,1);
 assert.equal(h.calls[0].name,'create_support_ticket_once');
 assert.match(h.element('supportCreateStatus').textContent,/New support RPC not installed/);
 assert.equal(h.ctx.createUnconfirmed,false);
});

test('enabled keyed reply timeout never auto-retries or accepts the late response',async()=>{
 const pending=deferred();
 const h=harness({reply_support_ticket_once:()=>pending.promise},{enabled:true});
 const request=h.sendReply();await flush();
 assert.equal(h.calls.length,1);
 assert.equal(h.calls[0].name,'reply_support_ticket_once');
 h.clock.fire();await request;
 assert.equal(h.ctx.replyUnconfirmed.has('ticket-1'),true);
 assert.equal(h.calls.length,1);
 pending.resolve({error:null});await flush();
 assert.equal(h.refresh.tickets,0);
 assert.equal(h.ctx.replyUnconfirmed.has('ticket-1'),true);
});


test('keyed create retry after explicit error reuses ID, but a new confirmed submission gets a fresh ID',async()=>{
 let count=0;
 const h=harness({create_support_ticket_once:()=>Promise.resolve(++count===1
  ?{data:null,error:{message:'Temporary support error'}}
  :{data:'ticket-ok',error:null})},{enabled:true});
 await h.sendCreate();
 assert.match(h.element('supportCreateStatus').textContent,/Temporary support error/);
 const firstKey=h.calls[0].args.p_request_id;
 await h.sendCreate();
 assert.equal(h.calls.length,2);
 assert.equal(h.calls[1].args.p_request_id,firstKey);
 assert.equal(h.idCount(),1);
 assert.match(h.element('supportCreateStatus').textContent,/Ticket created/);
 await h.sendCreate();
 assert.equal(h.calls.length,3);
 assert.notEqual(h.calls[2].args.p_request_id,firstKey);
 assert.equal(h.idCount(),2);
});

test('keyed reply retries identical content using same request ID, then rotates after confirmation',async()=>{
 let count=0;
 const h=harness({reply_support_ticket_once:()=>Promise.resolve(++count===1
  ?{error:{message:'Temporary reply failure'}}:{error:null})},{enabled:true});
 const original=h.element('supportReplyBody').value;
 await h.sendReply();
 assert.match(h.element('supportReplyStatus').textContent,/Temporary reply failure/);
 const firstKey=h.calls[0].args.p_request_id;
 await h.sendReply();
 assert.equal(h.calls[1].args.p_request_id,firstKey);
 assert.equal(h.idCount(),1);
 assert.match(h.element('supportReplyStatus').textContent,/Reply sent/);
 h.element('supportReplyBody').value=original;
 await h.sendReply();
 assert.notEqual(h.calls[2].args.p_request_id,firstKey);
 assert.equal(h.idCount(),2);
});

test('changing a failed reply payload creates a distinct request key instead of replaying old content',async()=>{
 const h=harness({reply_support_ticket_once:()=>Promise.resolve({error:{message:'Rejected'}})},{enabled:true});
 await h.sendReply();
 const firstKey=h.calls[0].args.p_request_id;
 h.element('supportReplyBody').value='A different reply that should be a new logical action';
 await h.sendReply();
 assert.equal(h.calls.length,2);
 assert.notEqual(h.calls[1].args.p_request_id,firstKey);
 assert.notEqual(h.calls[1].args.p_body,h.calls[0].args.p_body);
 assert.equal(h.idCount(),2);
});


test('network-fetch error from ticket creation is unconfirmed and cannot blindly retry',async()=>{
 const h=harness({create_support_ticket:()=>Promise.resolve({
  data:null,error:{message:'TypeError: Failed to fetch'}})});
 const draft=h.element('supportDescription').value;
 await h.sendCreate();
 assert.equal(h.ctx.createUnconfirmed,true);
 assert.match(h.element('supportCreateStatus').textContent,/unconfirmed/);
 assert.equal(h.element('supportDescription').value,draft);
 assert.equal(h.create.resets,undefined);
 await h.sendCreate();
 assert.equal(h.calls.length,1);
});

test('rejected fetch promise from reply is unconfirmed and preserves unsent text',async()=>{
 const h=harness({reply_support_ticket:()=>Promise.reject(TypeError('Failed to fetch'))});
 const draft=h.element('supportReplyBody').value;
 await h.sendReply();
 assert.equal(h.ctx.replyUnconfirmed.has('ticket-1'),true);
 assert.equal(h.ctx.replyDrafts.get('ticket-1'),draft);
 assert.match(h.element('supportReplyStatus').textContent,/unconfirmed/);
 await h.sendReply();
 assert.equal(h.calls.length,1);
});

test('connection reset during staff status change remains unconfirmed',async()=>{
 const h=harness({set_support_ticket_status:()=>Promise.resolve({
  error:{code:'ECONNRESET',message:'socket hang up'}})});
 await h.setStatus();
 assert.equal(h.ctx.statusUnconfirmed.has('ticket-1'),true);
 assert.match(h.element('supportReplyStatus').textContent,/unconfirmed/);
 await h.setStatus();
 assert.equal(h.calls.length,1);
});

test('definite HTTP database rejection is still retryable and is not mislabeled uncertain',async()=>{
 let count=0;
 const h=harness({create_support_ticket:()=>Promise.resolve(++count===1
  ?{data:null,error:{status:409,code:'23505',message:'Duplicate reference rejected'}}
  :{data:'new-ticket',error:null})});
 await h.sendCreate();
 assert.equal(h.ctx.createUnconfirmed,false);
 assert.match(h.element('supportCreateStatus').textContent,/Duplicate reference rejected/);
 await h.sendCreate();
 assert.equal(h.calls.length,2);
 assert.match(h.element('supportCreateStatus').textContent,/Ticket created/);
});


test('manual retry of an uncertain keyed ticket uses the original ID and clears uncertainty on success',async()=>{
 const pending=deferred();let count=0;
 const h=harness({create_support_ticket_once:()=>++count===1?pending.promise:
  Promise.resolve({data:'ticket-verified',error:null})},{enabled:true});
 const first=h.sendCreate();await flush();
 const key=h.calls[0].args.p_request_id;
 h.clock.fire();await first;
 assert.equal(h.ctx.createUnconfirmed,true);
 assert.equal(h.calls.length,1); // No automatic retry.
 assert.match(h.element('supportCreateStatus').textContent,/manually retry/i);
 await h.sendCreate(); // The collector must press Submit again.
 assert.equal(h.calls.length,2);
 assert.equal(h.calls[1].args.p_request_id,key);
 assert.equal(h.idCount(),1);
 assert.equal(h.ctx.createUnconfirmed,false);
 assert.match(h.element('supportCreateStatus').textContent,/Ticket created/);
 assert.equal(h.refresh.tickets,1);
 pending.resolve({data:'late-untrusted',error:null});await flush();
 assert.equal(h.refresh.tickets,1);
});

test('uncertain keyed ticket forbids a changed-payload retry before making any RPC',async()=>{
 const pending=deferred();
 const h=harness({create_support_ticket_once:()=>pending.promise},{enabled:true});
 const original=h.element('supportDescription').value;
 const first=h.sendCreate();await flush();h.clock.fire();await first;
 assert.equal(h.calls.length,1);
 h.element('supportDescription').value=original+' Extra unsubmitted detail';
 await h.sendCreate();
 assert.equal(h.calls.length,1);
 assert.equal(h.ctx.createUnconfirmed,true);
 assert.match(h.element('supportCreateStatus').textContent,/restore your exact original ticket details/);
 pending.resolve({data:'eventually-created',error:null});await flush();
 assert.equal(h.refresh.tickets,0);
});

test('manual keyed reply retry keeps identical ID and does not lose text',async()=>{
 const pending=deferred();let count=0;
 const h=harness({reply_support_ticket_once:()=>++count===1?pending.promise:
  Promise.resolve({error:null})},{enabled:true});
 const text=h.element('supportReplyBody').value;
 const first=h.sendReply();await flush();
 const key=h.calls[0].args.p_request_id;
 h.clock.fire();await first;
 assert.equal(h.ctx.replyUnconfirmed.has('ticket-1'),true);
 assert.equal(h.calls.length,1);
 await h.sendReply();
 assert.equal(h.calls.length,2);
 assert.equal(h.calls[1].args.p_request_id,key);
 assert.equal(h.ctx.replyUnconfirmed.has('ticket-1'),false);
 assert.match(h.element('supportReplyStatus').textContent,/Reply sent/);
 assert.equal(h.idCount(),1);
 assert.equal(h.refresh.tickets,1);
 assert.equal(h.element('supportReplyBody').value,'');
 assert.equal(text,'Please check my listing again');
 pending.resolve({error:null});await flush();
 assert.equal(h.refresh.tickets,1);
});

test('uncertain keyed reply rejects edited text instead of silently allocating another ID',async()=>{
 const pending=deferred();
 const h=harness({reply_support_ticket_once:()=>pending.promise},{enabled:true});
 const first=h.sendReply();await flush();h.clock.fire();await first;
 h.element('supportReplyBody').value='Changed wording not covered by the previous request ID';
 await h.sendReply();
 assert.equal(h.calls.length,1);
 assert.equal(h.idCount(),1);
 assert.equal(h.ctx.replyUnconfirmed.has('ticket-1'),true);
 assert.match(h.element('supportReplyStatus').textContent,/exact original reply text/);
 pending.resolve({error:null});await flush();
});

test('manual keyed moderator status retry reuses ID and clears uncertainty only on verified success',async()=>{
 const pending=deferred();let count=0;
 const h=harness({set_support_ticket_status_once:()=>++count===1?pending.promise:
  Promise.resolve({error:null})},{enabled:true});
 const first=h.setStatus();await flush();
 const key=h.calls[0].args.p_request_id;
 h.clock.fire();await first;
 assert.equal(h.ctx.statusUnconfirmed.has('ticket-1'),true);
 await h.setStatus();
 assert.equal(h.calls.length,2);
 assert.equal(h.calls[1].args.p_request_id,key);
 assert.equal(h.idCount(),1);
 assert.equal(h.ctx.statusUnconfirmed.has('ticket-1'),false);
 assert.match(h.element('supportReplyStatus').textContent,/Ticket status updated/);
 assert.equal(h.refresh.tickets,1);
 assert.equal(h.refresh.staff,1);
 pending.resolve({error:null});await flush();
 assert.equal(h.refresh.tickets,1);
});

test('uncertain keyed moderator status refuses a changed status before server write',async()=>{
 const pending=deferred();
 const h=harness({set_support_ticket_status_once:()=>pending.promise},{enabled:true});
 const first=h.setStatus();await flush();h.clock.fire();await first;
 h.element('supportStatusSelect').value='resolved';
 await h.setStatus();
 assert.equal(h.calls.length,1);
 assert.equal(h.ctx.statusUnconfirmed.has('ticket-1'),true);
 assert.match(h.element('supportReplyStatus').textContent,/original status choice/);
 pending.resolve({error:null});await flush();
});


test('confirmed create response after modal closure is still unconfirmed to the next view',async()=>{
 const hold=deferred(),h=harness({create_support_ticket:()=>hold.promise});
 const request=h.sendCreate();await flush();
 assert.equal(h.pendingSize(),1);
 h.closeModal();
 hold.resolve({data:'accepted-during-closure',error:null});await request;
 assert.equal(h.ctx.createUnconfirmed,true);
 assert.equal(h.pendingSize(),0);
 assert.equal(h.refresh.tickets,0);
 assert.equal(h.create.resets,undefined);
});

test('confirmed reply after closing the modal does not silently allow a duplicate',async()=>{
 const hold=deferred(),h=harness({reply_support_ticket:()=>hold.promise});
 const request=h.sendReply();await flush();
 h.closeModal();
 hold.resolve({error:null});await request;
 assert.equal(h.ctx.replyUnconfirmed.has('ticket-1'),true);
 assert.equal(h.ctx.replyDrafts.get('ticket-1'),'Please check my listing again');
 assert.equal(h.pendingSize(),0);
 assert.equal(h.refresh.tickets,0);
});

test('confirmed staff status response after modal closure requires later verification',async()=>{
 const hold=deferred(),h=harness({set_support_ticket_status:()=>hold.promise});
 const request=h.setStatus();await flush();
 h.closeModal();
 hold.resolve({error:null});await request;
 assert.equal(h.ctx.statusUnconfirmed.has('ticket-1'),true);
 assert.equal(h.pendingSize(),0);
 assert.equal(h.refresh.staff,0);
});
