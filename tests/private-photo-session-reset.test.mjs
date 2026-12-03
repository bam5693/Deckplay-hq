import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const source=readFileSync('private-message-photos.js','utf8');
const section=(a,b)=>{const start=source.indexOf(a),end=source.indexOf(b,start);assert.ok(start>=0&&end>start);return source.slice(start,end)};
test('account change while awaiting session prevents upload HTTP request',async()=>{
 let done,calls=0;
 const ctx=vm.createContext({currentUser:{id:'first'},generation:0,supabaseClient:{auth:{getSession:()=>new Promise(r=>done=r)}},fetch:()=>{calls++;throw Error('must not fetch')}});
 vm.runInContext(section(' async function api(',' async function convert('),ctx);
 const req=vm.runInContext("api('POST','id','recipient','message',{})",ctx);
 ctx.generation++;ctx.currentUser={id:'first'};
 done({data:{session:{user:{id:'first'},access_token:'synthetic'}}});
 await assert.rejects(req,/Sign in again/);assert.equal(calls,0);
});
test('reset removes previously rendered private links and restores accessible controls',()=>{
 let removed=0,cleared=0;const button={disabled:true,textContent:'Refresh photo access'},status={textContent:'Old private status'};
 const ctx=vm.createContext({generation:0,drafts:new Map([['a',{}]]),clear:()=>cleared++,root:{querySelectorAll:()=>[{querySelectorAll:()=>[{remove:()=>removed++}],querySelector:s=>s.includes('load-message')?button:status}]}});
 vm.runInContext(section(' function reset(){',' function messageHtml(')+'\nreset()',ctx);
 assert.equal(removed,1);assert.equal(cleared,1);assert.equal(ctx.generation,1);assert.equal(button.disabled,false);assert.equal(button.textContent,'View private photos');assert.equal(status.textContent,'');
});
test('a failed refresh removes old rendered links before async lookup',async()=>{
 let removed=0;const status={textContent:''};const button={disabled:false,closest:()=>({dataset:{messagePhotos:'m'},isConnected:true,querySelectorAll:()=>[{remove:()=>removed++}],querySelector:()=>status})};
 const ctx=vm.createContext({currentUser:{id:'a'},generation:0,Promise,Error,setTimeout,clearTimeout,supabaseClient:{from:()=>({select:()=>({eq:()=>({data:null,error:'offline'})})})}});
 vm.runInContext(section(' async function boundedPrivatePhotoRead(',' const root=document.getElementById('),ctx);
 await vm.runInContext('loadPhotos',ctx)(button);
 assert.equal(removed,1);assert.equal(button.disabled,false);assert.match(status.textContent,/Retry/);
});
