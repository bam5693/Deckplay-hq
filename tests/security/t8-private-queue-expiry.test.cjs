'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../../moderation.js'),'utf8');
const markup=fs.readFileSync(path.join(__dirname,'../../moderation.html'),'utf8');
function fakeNode(tag='div'){
 return {
  tag,children:[],hidden:false,disabled:false,textContent:'',style:{},events:{},
  append(...items){this.children.push(...items)},
  replaceChildren(...items){this.children=[...items]},
  querySelectorAll(){return []},
  addEventListener(name,fn){this.events[name]=fn},
  click(){this.events.click?.()},
 };
}
async function settle(){for(let i=0;i<16;i++)await Promise.resolve()}
function mount(){
 const nodes=new Map([['state',fakeNode()],['reports',fakeNode()],['actionStatus',fakeNode()],['refreshReports',fakeNode('button')]]);
 const events={};const timers=new Map();let id=0,accessCalls=0,queueCalls=0,authEvent;
 const document={
  hidden:false,
  getElementById(id){if(!nodes.has(id))nodes.set(id,fakeNode());return nodes.get(id)},
  createElement:fakeNode,
  createTextNode(text){return {textContent:text}},
  addEventListener(type,fn){events[type]=fn}
 };
 const client={
  auth:{
   async getUser(){accessCalls++;return {data:{user:{id:'staff-1'}},error:null}},
   mfa:{async getAuthenticatorAssuranceLevel(){return {data:{currentLevel:'aal2'},error:null}}},
   onAuthStateChange(fn){authEvent=fn},
  },
  async rpc(name){
   if(name==='is_deckplay_moderator')return {data:true,error:null};
   if(name==='moderation_report_queue'){queueCalls++;return {data:[{id:'r1',reason:'Synthetic private incident',status:'open',details:'Confidential test evidence'}],error:null}};
   throw Error('Unexpected RPC '+name);
  }
 };
 const context={
  window:{supabase:{createClient(){return client}}},
  document,
  Error,Date,
  setTimeout(fn,ms){const key=++id;timers.set(key,{fn,ms});return key},
  clearTimeout(key){timers.delete(key)},
  confirm(){return false},
 };
 vm.runInNewContext(source,context,{timeout:2500});
 return {
  nodes,timers,document,events,
  fireAuth(event){authEvent(event,null)},
  count(){return {accessCalls,queueCalls}},
  fireTimer(ms){const entry=[...timers].find(([,t])=>t.ms===ms);assert.ok(entry,'expected pending timer '+ms);timers.delete(entry[0]);entry[1].fn()},
 };
}
test('report details automatically disappear after 5 minutes and return only after verified refresh',async()=>{
 assert.match(markup,/id="refreshReports"/);
 const h=mount();await settle();
 assert.equal(h.nodes.get('reports').children.length,1,'verified staff can see one synthetic report');
 assert.equal(h.count().queueCalls,1);
 h.fireTimer(300000);
 assert.equal(h.nodes.get('reports').children.length,0,'private evidence must be scrubbed');
 assert.match(h.nodes.get('state').textContent,/Private reports cleared/);
 assert.equal(h.count().queueCalls,1,'expiry never reloads confidential queue automatically');
 h.nodes.get('refreshReports').click();await settle();
 assert.equal(h.nodes.get('reports').children.length,1,'refresh after reauth reloads the queue');
 assert.equal(h.count().queueCalls,2);
 assert.equal(h.count().accessCalls,2,'refresh repeats server-side identity verification');
});
test('hiding the moderator tab clears private evidence and cancels expiry timer',async()=>{
 const h=mount();await settle();
 assert.equal(h.nodes.get('reports').children.length,1);
 assert.ok([...h.timers.values()].some(t=>t.ms===300000));
 h.document.hidden=true;h.events.visibilitychange();
 assert.equal(h.nodes.get('reports').children.length,0);
 assert.equal(h.timers.size,0);
 assert.match(h.nodes.get('state').textContent,/Refresh the queue/);
});
test('auth change immediately clears evidence and invalidates all expiry timers',async()=>{
 const h=mount();await settle();
 h.fireAuth('SIGNED_OUT');
 assert.equal(h.nodes.get('reports').children.length,0);
 assert.equal(h.timers.size,0);
 assert.match(h.nodes.get('state').textContent,/verify MFA/);
});
