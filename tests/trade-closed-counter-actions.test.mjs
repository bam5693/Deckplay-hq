import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

// Test the recovered trade-modal renderer, not a separately reimplemented
// button predicate. No Supabase requests, inventory writes, or test accounts.
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const start=html.indexOf('let tradeOffersOlderCursor=null,tradeOffersPaginationOwner=null;');
const end=html.indexOf('function tradeResponseErrorMessage(error){',start);
assert.ok(start>=0 && end>start,'recovered trade modal renderer must be present');

async function renderTrade(status,{counterRecipient='user-1',counterStatus='pending'}={}){
 const panel={textContent:'',innerHTML:''},user='user-1';
 const trade={
  id:'trade-1',listing_id:'listing-1',offered_listing_id:null,offered_listing_ids:[],
  sender_id:'user-2',recipient_id:user,status,offer_note:'Cards for cards',
  cash_amount:0,cash_direction:'none',created_at:'2026-11-01T12:00:00Z'
 };
 const counter={
  id:'counter-1',trade_offer_id:trade.id,proposer_id:'user-2',
  recipient_id:counterRecipient,offer_note:'Different cards',
  status:counterStatus,cash_amount:0,cash_direction:'none',
  created_at:'2026-11-02T12:00:00Z'
 };
 const records={
  trade_offers:[trade],
  profiles:[{id:'user-2',username:'collector'}],
  listings:[{id:'listing-1',title:'Cards',price:5,image_urls:[]}],
  trade_counteroffers:[counter]
 };
 function query(table){
  let result={data:records[table],error:null};
  const chain={
   select(){return chain},order(){return chain},limit(){return chain},in(){return chain},
   eq(){return chain},
   maybeSingle(){return Promise.resolve({data:result.data?.[0]||null,error:null})},
   then(resolve,reject){return Promise.resolve(result).then(resolve,reject)}
  };
  return chain;
 }
 const env={
  currentUser:{id:user},tradeOffersLoadVersion:0,blockedCollectorIds:new Set(),
  document:{getElementById(id){assert.equal(id,'tradeOffersList');return panel;}},
  supabaseClient:{from:query},
  escapeHtml:value=>String(value??''),
  safeImageUrl:()=>'',originalTradeTerms:t=>t,tradeInventoryHtml:()=>'<section>Inventory</section>',
  toast(){throw Error('unexpected toast')}
 };
 runInNewContext(html.slice(start,end)+'\nglobalThis.runTradeOffers=loadTradeOffers;',env,{timeout:1000});
 await env.runTradeOffers();
 return panel.innerHTML;
}

test('closed trades never display counter acceptance or decline buttons',async()=>{
 for(const status of ['accepted','declined','cancelled']){
  const html=await renderTrade(status);
  assert.match(html,/Original offer: /);
  assert.doesNotMatch(html,/data-counter-response=/,'closed '+status+' trade must have no counter response');
  assert.doesNotMatch(html,/data-trade-action=/,'closed '+status+' trade must have no initial acceptance');
 }
});

test('open trade still offers counter actions to the counter recipient',async()=>{
 const html=await renderTrade('pending');
 assert.match(html,/data-counter-response="accept"/);
 assert.match(html,/data-counter-response="decline"/);
 assert.doesNotMatch(html,/data-trade-action="accepted"/,'original offer cannot bypass pending counter');
});

test('counter responses never appear to the wrong recipient',async()=>{
 const html=await renderTrade('pending',{counterRecipient:'user-3'});
 assert.doesNotMatch(html,/data-counter-response=/);
});
