import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const source=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const first=source.indexOf('async function boundedInboxMessageRequest(');
const last=source.indexOf('let inboxConversationCursor',first);
assert.ok(first>=0&&last>first,'recovered inbox send code must exist');
const code=source.slice(first,last)+'\nglobalThis.sendCollectorMessageOnce=sendCollectorMessageOnce;globalThis.boundedInboxMessageRequest=boundedInboxMessageRequest;';

function harness({hangWrite=false,hangRead=false}={}){
 const owner='test-sender',recipient='test-recipient';
 let inserted=0,firstId=null,stored=null,cleared=0;
 const seenTimeouts=[];
 const ctx={
  currentUser:{id:owner},messageAccountVersion:1,messageSendAttempts:new Map(),
  inboxTextRetryEntries:()=>[],rememberInboxTextRetry:()=>{},clearInboxTextRetry:()=>{},
  crypto:{randomUUID:()=>firstId||'11111111-1111-4111-8111-111111111111',
   subtle:{digest:async()=>{throw Error('no browser crypto in test');}}},
  TextEncoder,
  setTimeout(fn,ms){
   seenTimeouts.push(ms);
   if((ms===20000&&hangWrite)||(ms===8000&&hangRead))queueMicrotask(fn);
   return seenTimeouts.length;
  },
  clearTimeout(){cleared++;},
  supabaseClient:{from(table){
   assert.equal(table,'collector_messages');
   return {
    insert(row){inserted++;firstId=row.id;return {select(){return {single(){
     return hangWrite?new Promise(()=>{}):Promise.resolve({data:{id:row.id},error:null});
    }}}}},
    select(){return {
     eq(){return this;},
     maybeSingle(){return hangRead?new Promise(()=>{}):Promise.resolve({data:stored,error:null});}
    }}
   };
  }}
 };
 runInNewContext(code,ctx,{timeout:1000});
 return {
  ctx,payload:{sender_id:owner,recipient_id:recipient,body:'Is this still available?'},
  received:()=>inserted,id:()=>firstId,
  confirm(){stored={id:firstId,sender_id:owner,recipient_id:recipient,listing_id:null,body:'Is this still available?',attachment_ids:[]};},
  timeouts:()=>seenTimeouts,cleared:()=>cleared
 };
}

test('stuck send becomes retryable and checks the original UUID without inserting a duplicate',async()=>{
 const h=harness({hangWrite:true});
 await assert.rejects(h.ctx.sendCollectorMessageOnce(h.payload),/timed out/);
 assert.equal(h.received(),1);
 const originalId=h.id();
 h.confirm(); // Simulate a late server commit after the browser timed out.
 const result=await h.ctx.sendCollectorMessageOnce(h.payload);
 assert.equal(result.data.id,originalId);
 assert.equal(h.received(),1,'confirmed retry must not send a second row');
 assert.ok(h.timeouts().includes(20000),'writes must have a bounded wait');
 assert.ok(h.timeouts().includes(8000),'confirmation reads must have a bounded wait');
});

test('stuck confirmation read times out instead of hanging the composer',async()=>{
 const h=harness({hangRead:true});
 await assert.rejects(h.ctx.boundedInboxMessageRequest(new Promise(()=>{}),8000),/timed out/);
 assert.deepEqual(h.timeouts(),[8000]);
 assert.equal(h.cleared(),1);
});

test('successful send returns its ID with no extra confirmation write',async()=>{
 const h=harness();
 const result=await h.ctx.sendCollectorMessageOnce(h.payload);
 assert.equal(result.data.id,h.id());
 assert.equal(h.received(),1);
 assert.deepEqual(h.timeouts(),[20000]);
 assert.equal(h.cleared(),1);
});
