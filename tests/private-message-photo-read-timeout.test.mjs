import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const source=readFileSync('private-message-photos.js','utf8');
const begin=source.indexOf(' async function boundedPrivatePhotoRead(');
const end=source.indexOf(' const root=document.getElementById(',begin);
assert.ok(begin>0&&end>begin,'Tests must extract real recovered photo-load implementation');
const actual=source.slice(begin,end);

const defer=()=>{let resolve,reject;const promise=new Promise((yes,no)=>{resolve=yes;reject=no});return {promise,resolve,reject}};
const flush=()=>new Promise(resolve=>setImmediate(resolve));
function harness({attachmentResponse=[{id:'photo-1',object_path:'private/object.jpg'}],signedResponse={data:{signedUrl:'https://example.test/signed-photo'},error:null}}={}){
 const clock=new Map(),history=[],links=[],status={textContent:''},users={current:{id:'owner-a'}};
 let timerId=0,signCalls=0,queryCalls=0;
 const node={
  dataset:{messagePhotos:'message-1'},isConnected:true,
  querySelector(selector){assert.equal(selector,'[role="status"]');return status},
  querySelectorAll(selector){assert.equal(selector,'a');return [...links]},
  append(a){a.remove=()=>{const index=links.indexOf(a);if(index>=0)links.splice(index,1)};links.push(a)}
 };
 const button={disabled:false,textContent:'View 1 private photo',closest(selector){assert.equal(selector,'[data-message-photos]');return node}};
 const fakeClient={
  from(table){assert.equal(table,'message_photo_attachments');return {
   select(cols){assert.equal(cols,'id,object_path');return {
    eq(field,id){assert.equal(field,'message_id');assert.equal(id,'message-1');queryCalls++;
     return typeof attachmentResponse==='function'?attachmentResponse():attachmentResponse?.promise||{data:attachmentResponse,error:null}
    }
   }}
  }},
  storage:{from(bucket){assert.equal(bucket,'conversation-photos');return {
    createSignedUrl(path,seconds){assert.equal(path,'private/object.jpg');assert.equal(seconds,60);signCalls++;
     return typeof signedResponse==='function'?signedResponse():signedResponse?.promise||signedResponse
    }
  }}}
 };
 const context={
  supabaseClient:fakeClient,currentUser:users.current,generation:0,
  document:{createElement(tag){const el={tagName:tag.toUpperCase(),prepend(img){this.img=img}};return el}},
  setTimeout(fn,ms){assert.equal(ms,12000);const id=++timerId;clock.set(id,fn);history.push('started');return id},
  clearTimeout(id){clock.delete(id);history.push('cleared')},
  Promise,Error
 };
 const sandbox=vm.createContext(context);
 vm.runInContext(actual,sandbox,{filename:'private-photo-real-source.js'});
 return {
  load:()=>vm.runInContext('loadPhotos',sandbox)(button),
  button,node,status,links,history,clock,counts:()=>({queryCalls,signCalls}),
  expire(){for(const [id,fn] of [...clock]){clock.delete(id);fn()}},
  account(id){users.current={id};context.currentUser=users.current},
  nextGeneration(){context.generation++},
  detach(){node.isConnected=false}
 };
}

test('successful private-photo load renders a temporary signed URL and unlocks button',async()=>{
 const h=harness();
 await h.load();
 assert.equal(h.counts().queryCalls,1);
 assert.equal(h.counts().signCalls,1);
 assert.equal(h.links.length,1);
 assert.equal(h.links[0].href,'https://example.test/signed-photo');
 assert.equal(h.links[0].img.referrerPolicy,'no-referrer');
 assert.match(h.status.textContent,/expire after one minute/);
 assert.equal(h.button.disabled,false);
 assert.equal(h.clock.size,0);
});

test('hung attachment lookup times out, exposes retry and never requests signed URLs',async()=>{
 const pending=defer(),h=harness({attachmentResponse:pending});
 const request=h.load();await flush();
 assert.equal(h.button.disabled,true);
 assert.match(h.status.textContent,/Loading private photos/);
 h.expire();await request;
 assert.equal(h.button.disabled,false);
 assert.match(h.status.textContent,/took too long.*retry/);
 assert.equal(h.counts().signCalls,0);
 pending.resolve({data:[{id:'photo-1',object_path:'private/object.jpg'}],error:null});
 await flush();
 assert.equal(h.links.length,0);
 assert.equal(h.counts().signCalls,0);
});

test('hung signed-link fetch times out, unlocks button and ignores late URL',async()=>{
 const pending=defer(),h=harness({signedResponse:pending});
 const request=h.load();await flush();
 assert.equal(h.counts().signCalls,1);
 h.expire();await request;
 assert.equal(h.button.disabled,false);
 assert.match(h.status.textContent,/took too long.*retry/);
 pending.resolve({data:{signedUrl:'https://example.test/late'},error:null});
 await flush();
 assert.equal(h.links.length,0);
});

test('a second click after timeout succeeds; late first response cannot overwrite it',async()=>{
 const old=defer();let queries=0;
 const h=harness({attachmentResponse:()=>++queries===1?old.promise:{data:[{id:'photo-1',object_path:'private/object.jpg'}],error:null}});
 const first=h.load();await flush();h.expire();await first;
 assert.equal(h.button.disabled,false);
 await h.load();
 assert.equal(h.links.length,1);
 assert.match(h.status.textContent,/expire after one minute/);
 old.resolve({data:[{id:'photo-1',object_path:'private/object.jpg'}],error:null});await flush();
 assert.equal(h.links.length,1);
 assert.equal(h.counts().signCalls,1);
});

test('account change during lookup does not fetch signed URL or show private photos',async()=>{
 const pending=defer(),h=harness({attachmentResponse:pending});
 const request=h.load();await flush();
 h.account('owner-b');
 pending.resolve({data:[{id:'photo-1',object_path:'private/object.jpg'}],error:null});
 await request;
 assert.equal(h.counts().signCalls,0);
 assert.equal(h.links.length,0);
});

test('disconnecting chat view during signed-link retrieval never paints stale images',async()=>{
 const pending=defer(),h=harness({signedResponse:pending});
 const request=h.load();await flush();h.detach();
 pending.resolve({data:{signedUrl:'https://example.test/late'},error:null});
 await request;
 assert.equal(h.links.length,0);
});

test('failed private photo query returns actionable error instead of disabling indefinitely',async()=>{
 const h=harness({attachmentResponse:()=>({data:null,error:{message:'Database unavailable'}})});
 await h.load();
 assert.equal(h.button.disabled,false);
 assert.equal(h.links.length,0);
 assert.match(h.status.textContent,/Photos could not load.*Retry/);
});
