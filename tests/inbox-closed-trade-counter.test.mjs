import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const source=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const from=source.indexOf('function inboxTradeCounterHtml(');
const until=source.indexOf('function tradeCashHtml(',from);
assert.ok(from>=0&&until>from,'recovered Inbox counter renderer must exist');
const env={escapeHtml:value=>String(value??'')};
runInNewContext(source.slice(from,until)+'\nglobalThis.render=inboxTradeCounterHtml;',env,{timeout:1000});
const counter={id:'counter-1',trade_offer_id:'trade-1',status:'pending',
 proposer_id:'other',recipient_id:'me',offer_note:'Offer terms',cash_amount:1.25,
 cash_direction:'sender_pays',date:'2026-11-01T12:00:00Z'};

test('Inbox hides Review and respond for a counter belonging to a closed trade',()=>{
 for(const parent of ['accepted','declined','cancelled']){
  const html=env.render(counter,'me',parent);
  assert.match(html,/Trade counteroffer/);
  assert.doesNotMatch(html,/data-inbox-trade-review=/);
 }
});

test('Inbox retains Review and respond for a pending counter on a pending trade',()=>{
 const html=env.render(counter,'me','pending');
 assert.match(html,/data-inbox-trade-review="trade-1"/);
});

test('Inbox does not invite a different collector to respond to the counter',()=>{
 const html=env.render(counter,'someone-else','pending');
 assert.doesNotMatch(html,/data-inbox-trade-review=/);
});

test('Inbox passes original trade status to counter rendering, rather than trusting counter alone',()=>{
 assert.ok(source.includes('inboxTradeCounterHtml(x,userId,tradeById.get(x.trade_offer_id)?.status)'));
});

test('Inbox also fails closed when a parent trade is unavailable',()=>{
 assert.doesNotMatch(env.render(counter,'me',undefined),/data-inbox-trade-review=/);
});
