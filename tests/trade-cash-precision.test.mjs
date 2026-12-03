import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const first=html.indexOf('function validTradeCashAmount(');
const last=html.indexOf('document.getElementById("tradeComposeForm").addEventListener("submit"',first);
assert.ok(first>=0&&last>first,'the recovered cash validator must exist');
const ctx={};runInNewContext(html.slice(first,last)+'\nglobalThis.validate=validTradeCashAmount;',ctx,{timeout:1000});

test('normal trade amounts use exact cents and valid direction',()=>{
 for(const [amount,direction] of [[0,'none'],[0.01,'sender_pays'],[1.25,'recipient_pays'],[100000,'sender_pays']]){
  assert.equal(ctx.validate(amount,direction),true,amount+' '+direction);
 }
});

test('fractional cents and invalid cash directions are rejected',()=>{
 for(const [amount,direction] of [[0.001,'sender_pays'],[1.005,'recipient_pays'],[2.999,'sender_pays'],[0,'recipient_pays'],[0.01,'none'],[100000.01,'sender_pays'],[-0.01,'sender_pays'],[Infinity,'sender_pays'],[1,'unexpected']]){
  assert.equal(ctx.validate(amount,direction),false,amount+' '+direction);
 }
});

test('proposal and counteroffer submissions both call the same validator',()=>{
 assert.match(html,/if\(!validTradeCashAmount\(cashAmount,cashDirection\)\)/);
 assert.match(html,/if\(!validTradeCashAmount\(amount,direction\)\)/);
});
