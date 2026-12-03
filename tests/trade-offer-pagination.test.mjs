import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

// Actual recovered renderer, mocked queries only; no customer accounts or DB writes.
const source=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const from=source.indexOf('let tradeOffersOlderCursor=null,tradeOffersPaginationOwner=null;');
const to=source.indexOf('function tradeResponseErrorMessage(error){',from);
assert.ok(from>=0&&to>from,'trade loader must be present in recovered frontend');
const code=source.slice(from,to)+'\nglobalThis.load=loadTradeOffers;';

function screen(count,{errorOnOlder=false}={}){
 const all=Array.from({length:count},(_,i)=>({
  id:'trade-'+String(count-i).padStart(4,'0'),sender_id:'seller',recipient_id:'buyer',
  listing_id:'item',offered_listing_id:null,offered_listing_ids:[],item_snapshots:[],
  initial_terms:null,offer_note:'Trade cards',cash_amount:0,cash_direction:'none',
  status:'pending',created_at:'2026-11-01T12:00:00.000Z'
 }));
 const filters=[];
 const panel={
  _html:'',get innerHTML(){return this._html},set innerHTML(s){this._html=s},
  set textContent(s){this._html=s},replaceChildren(){this._html=''},
  insertAdjacentHTML(where,s){assert.equal(where,'beforeend');this._html+=s},
  querySelectorAll(sel){
   assert.equal(sel,'[data-trade-offer-id]');
   return Array.from(this._html.matchAll(/data-trade-offer-id="([^"]+)"/g),m=>({dataset:{tradeOfferId:m[1]},classList:{add(){}},focus(){},scrollIntoView(){}}));
  },
  querySelector(sel){
   if(sel!=='[data-trade-load-older]'||!this._html.includes('data-trade-load-older'))return null;
   const self=this;
   return {disabled:false,textContent:'',
    remove(){self._html=self._html.replace(/<button type="button" class="ghost" data-trade-load-older>[^<]*<\/button>/,'')}
   };
  }
 };
 function query(table){
  let limit=1000,after=null,id=null;
  const chain={
   select(){return chain},order(){return chain},limit(n){limit=n;return chain},
   in(){return chain},eq(field,value){if(field==='id')id=value;return chain},
   or(value){filters.push(value);after=value.match(/id\.lt\.([^,)]+)/)?.[1]||null;return chain},
   maybeSingle(){return Promise.resolve({data:all.find(o=>o.id===id)||null,error:null})},
   then(resolve,reject){
    if(table==='trade_offers'){
     if(errorOnOlder&&after)return Promise.resolve({data:null,error:{message:'Offline'}}).then(resolve,reject);
     return Promise.resolve({data:all.filter(o=>(!after||o.id<after)&&(!id||o.id===id)).slice(0,limit),error:null}).then(resolve,reject);
    }
    const data=table==='listings'?[{id:'item',title:'Card',price:5,image_urls:[]}]:table==='profiles'?[{id:'seller',username:'Seller'}]:[];
    return Promise.resolve({data,error:null}).then(resolve,reject);
   }
  };
  return chain;
 }
 const env={
  currentUser:{id:'buyer'},tradeOffersLoadVersion:0,blockedCollectorIds:new Set(),
  document:{getElementById(id){assert.equal(id,'tradeOffersList');return panel}},
  supabaseClient:{from:query},
  inboxActivityBefore:(field,cursor)=>field+'.lt.'+cursor.date+',and('+field+'.eq.'+cursor.date+',id.lt.'+cursor.id+')',
  escapeHtml:v=>String(v??''),safeImageUrl:()=>'',originalTradeTerms:v=>v,tradeInventoryHtml:()=>'<p>Inventory</p>',
  toast(){throw Error('unexpected toast')}
 };
 runInNewContext(code,env,{timeout:1000});
 return {panel,load:env.load,filters,ids:()=>panel.querySelectorAll('[data-trade-offer-id]').map(x=>x.dataset.tradeOfferId)};
}

test('151 older trades are accessible exactly once with identical created_at timestamps',async()=>{
 const s=screen(151);
 await s.load();
 assert.equal(s.ids().length,100);
 assert.match(s.panel.innerHTML,/data-trade-load-older/);
 await s.load(null,true);
 assert.equal(s.ids().length,151);
 assert.equal(new Set(s.ids()).size,151);
 assert.doesNotMatch(s.panel.innerHTML,/data-trade-load-older/);
 assert.ok(s.filters[0].includes('id.lt.trade-0052'));
});
test('60 trades need no additional page',async()=>{
 const s=screen(60);await s.load();
 assert.equal(s.ids().length,60);
 assert.doesNotMatch(s.panel.innerHTML,/data-trade-load-older/);
});
test('a deep-linked older trade is not duplicated on the next page',async()=>{
 const s=screen(151);await s.load('trade-0001');
 assert.equal(s.ids().length,101);
 await s.load(null,true);
 assert.equal(s.ids().length,151);
 assert.equal(new Set(s.ids()).size,151);
});
test('older-page failure leaves already displayed trades in place',async()=>{
 const s=screen(151,{errorOnOlder:true});
 await s.load();await s.load(null,true);
 assert.equal(s.ids().length,100);
 assert.match(s.panel.innerHTML,/data-trade-load-older/);
});
test('My Trades handler has a Load older action',()=>{
 assert.ok(source.includes('await loadTradeOffers(null,true)'));
});
