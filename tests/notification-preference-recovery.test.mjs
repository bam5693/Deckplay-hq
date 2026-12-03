import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const html=fs.readFileSync('index.html','utf8');
const start=html.indexOf('const NOTIFICATION_KEYS=');
const end=html.indexOf('document.getElementById("settingsResetPassword").addEventListener',start);
assert.ok(start>=0&&end>start);
const source=html.slice(start,end);
const keys=['messages','trade_offers','wanted_matches','product_updates'];
const deferred=()=>{let resolve;const promise=new Promise(r=>resolve=r);return {promise,resolve}};

function harness(){
 const status={textContent:''},reload={hidden:true,addEventListener(type,fn){this[type]=fn}};
 const inputs=keys.map(()=>({checked:false,disabled:false,addEventListener(type,fn){this[type]=fn}}));
 const reads=[],writes=[];
 const document={getElementById(id){return id==='notificationSettingsStatus'?status:reload},querySelectorAll(){return inputs},querySelector(selector){return inputs[keys.findIndex(k=>selector.includes('"'+k+'"'))]}};
 const supabaseClient={from(table){assert.equal(table,'notification_preferences');return {select(){return {eq(key,user){assert.equal(key,'user_id');return {maybeSingle(){const d=deferred();reads.push({...d,user});return d.promise}}}}},upsert(payload){const d=deferred();writes.push({...d,payload});return d.promise}}}};
 const ctx=vm.createContext({document,supabaseClient,currentUser:{id:'A'},readMarketplaceRequest:promise=>promise});
 vm.runInContext(source,ctx);
 return {status,reload,inputs,reads,writes,ctx,load:()=>vm.runInContext('loadNotificationSettings()',ctx)};
}

test('failed load offers a retry and reload restores controls',async()=>{
 const h=harness();const first=h.load();
 assert.ok(h.inputs.every(i=>i.disabled));assert.equal(h.reload.hidden,true);
 h.reads[0].resolve({error:new Error('offline')});await first;
 assert.equal(h.reload.hidden,false);assert.ok(h.inputs.every(i=>i.disabled));
 const retry=h.reload.click();assert.equal(h.reload.hidden,true);
 h.reads[1].resolve({data:null,error:null});await retry;
 assert.deepEqual(h.inputs.map(i=>i.checked),[true,true,true,false]);assert.ok(h.inputs.every(i=>!i.disabled));assert.equal(h.reload.hidden,true);
});
test('uncertain save requires a fresh read, not another write',async()=>{
 const h=harness();const first=h.load();h.reads[0].resolve({data:null});await first;
 h.inputs[0].checked=false;const save=h.inputs[0].change();
 assert.equal(h.writes.length,1);assert.equal(h.writes[0].payload.user_id,'A');
 h.writes[0].resolve({error:new Error('timeout')});await save;
 assert.equal(h.reload.hidden,false);assert.ok(h.inputs.every(i=>i.disabled));
 await h.inputs[0].change();assert.equal(h.writes.length,1);
 const retry=h.reload.click();h.reads[1].resolve({data:{messages:true,trade_offers:false,wanted_matches:true,product_updates:false}});await retry;
 assert.deepEqual(h.inputs.map(i=>i.checked),[true,false,true,false]);assert.ok(h.inputs.every(i=>!i.disabled));assert.equal(h.reload.hidden,true);
});
test('late failure from prior account cannot enable reload for current account',async()=>{
 const h=harness();const first=h.load();h.ctx.currentUser={id:'B'};const second=h.load();
 h.reads[1].resolve({data:null});await second;h.reads[0].resolve({error:new Error('late')});await first;
 assert.equal(h.reload.hidden,true);assert.ok(h.inputs.every(i=>!i.disabled));
 assert.equal(h.status.textContent,'Account notification preferences loaded.');
});
test('reload is initially hidden and account reset hides it',()=>{
 assert.match(html,/id="notificationPreferencesReload" hidden/);
 assert.match(html,/\+\+notificationSettingsVersion;notificationSettingsOwner=null;notificationSettingsLoading=false;notificationPreferenceControls\(true\);notificationPreferenceReloadVisible\(false\);/);
});
