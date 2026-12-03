import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

// Exercise real recovered trade-submission code without database or network access.
const source=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const tradeStart=source.indexOf('async function sendTradeProposalOnce(payload){');
const tradeEnd=source.indexOf('// Retry references are tab-scoped',tradeStart);
const timeoutStart=source.indexOf('async function boundedInboxMessageRequest(');
const timeoutEnd=source.indexOf('async function sendCollectorMessageOnce(',timeoutStart);
assert.ok(tradeStart>=0&&tradeEnd>tradeStart&&timeoutStart>=0&&timeoutEnd>timeoutStart);
const code=source.slice(timeoutStart,timeoutEnd)+source.slice(tradeStart,tradeEnd)+'\nglobalThis.sendTradeProposalOnce=sendTradeProposalOnce;globalThis.boundedInboxMessageRequest=boundedInboxMessageRequest;';

function harness({hangWrite=false,hangRead=false}={}){
 const sender='seller-A',recipient='seller-B';let sent=0,sendId=null,confirmed=null,cleared=0;
 const timeouts=[];
 const ctx={
  currentUser:{id:sender},messageAccountVersion:1,tradeSendAttempts:new Map(),
  inboxTextRetryEntries:()=>[],rememberInboxTextRetry:()=>{},clearInboxTextRetry:()=>{},
  crypto:{randomUUID:()=>sendId||'22222222-2222-4222-8222-222222222222',
   subtle:{digest:async()=>{throw Error('no crypto in mock');}}},
  TextEncoder,
  setTimeout(fn,ms){timeouts.push(ms);if((ms===20000&&hangWrite)||(ms===8000&&hangRead))queueMicrotask(fn);return timeouts.length;},
  clearTimeout(){cleared++;},
  supabaseClient:{from(table){
   assert.equal(table,'trade_offers');
   return {
    insert(row){sent++;sendId=row.id;return {select(){return {single(){
     return hangWrite?new Promise(()=>{}):Promise.resolve({data:{id:row.id},error:null});
    }}}}},
    select(){return {eq(){return this;},maybeSingle(){
     return hangRead?new Promise(()=>{}):Promise.resolve({data:confirmed,error:null});
    }}}
   };
  }}
 };
 runInNewContext(code,ctx,{timeout:1000});
 const payload={sender_id:sender,recipient_id:recipient,listing_id:'listing-A',offered_listing_id:null,offered_listing_ids:['listing-B'],offer_note:'Trade for these cards',cash_amount:10,cash_direction:'sender_to_recipient'};
 return {
  ctx,payload,
  sent:()=>sent,id:()=>sendId,timeouts:()=>timeouts,cleared:()=>cleared,
  confirm(){
   confirmed={id:sendId,sender_id:sender,recipient_id:recipient,listing_id:payload.listing_id,
    offered_listing_id:null,offered_listing_ids:[...payload.offered_listing_ids],
    initial_terms:{note:payload.offer_note,cash_amount:payload.cash_amount,cash_direction:payload.cash_direction}};
  }
 };
}

test('timed-out trade checks previous proposal ID before creating a second proposal',async()=>{
 const h=harness({hangWrite:true});
 await assert.rejects(h.ctx.sendTradeProposalOnce(h.payload),/Trade request timed out/);
 assert.equal(h.sent(),1);
 const original=h.id();
 h.confirm(); // Simulate the original proposal reaching the database after timeout.
 const result=await h.ctx.sendTradeProposalOnce(h.payload);
 assert.equal(result.data.id,original);
 assert.equal(h.sent(),1,'retry must not insert a second proposal or reserve inventory again');
 assert.ok(h.timeouts().includes(20000));
 assert.ok(h.timeouts().includes(8000));
});

test('stalled trade confirmation finishes with a retryable timeout',async()=>{
 const h=harness({hangRead:true});
 await assert.rejects(h.ctx.boundedInboxMessageRequest(new Promise(()=>{}),8000,'Trade'),/Trade request timed out/);
 assert.deepEqual(h.timeouts(),[8000]);
 assert.equal(h.cleared(),1);
});

test('normal trade delivery commits once and clears the timeout',async()=>{
 const h=harness();
 const response=await h.ctx.sendTradeProposalOnce(h.payload);
 assert.equal(response.data.id,h.id());
 assert.equal(h.sent(),1);
 assert.deepEqual(h.timeouts(),[20000]);
 assert.equal(h.cleared(),1);
});
