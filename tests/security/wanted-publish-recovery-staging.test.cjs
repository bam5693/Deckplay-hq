const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');

const html=fs.readFileSync(path.join(__dirname,'../../index.html'),'utf8');
const start=html.indexOf('let wantedPublishVersion=0,wantedPublishBusy=false,wantedPublishUncertain=null;');
const end=html.indexOf('document.getElementById("wantedGrid").addEventListener("click"',start);
assert.ok(start>=0&&end>start,'Wanted publisher handler found');
const source=html.slice(start,end);
function fixture(steps){
 const fields={
  wantedBudget:{value:'100'},wantedDetails:{value:'Clean copy'},wantedCardFields:{hidden:true},
  wantedItem:{value:'One Piece Luffy'},wantedGame:{value:'one_piece'},wantedOffer:{value:'buy'},
  wantedSet:{value:''},wantedCardNumber:{value:''},wantedVariant:{value:''}
 };
 const button={disabled:false,textContent:'Publish wanted post'},status={textContent:''};
 const form={reset(){this.resets=(this.resets||0)+1},removeAttribute(){},setAttribute(){},querySelector(){return button},querySelectorAll(){return Object.values(fields)},addEventListener(name,handler){this.handler=handler}};
 const env={document:{getElementById(id){return id==='wantedForm'?form:id==='wantedStatus'?status:fields[id]||{value:''}}},
  currentUser:{id:'owner-a'},messageAccountVersion:2,closeModal(){this.closed=(this.closed||0)+1},toast(){this.toasted=true},setWantedView(){this.viewed=true},
  syncWantedCardFields(){},closed:0,writes:[],globalThis:{crypto:{randomUUID:()=> '11111111-1111-4111-8111-111111111111'}},
  readMarketplaceRequest:async request=>{const step=steps.shift();assert.ok(step,'expected request step');assert.equal(request.kind,step.kind);return step.result}};
 env.supabaseClient={from(){return{insert(payload){env.writes.push(payload);return{kind:'write',payload}},select(){return{eq(){return this},maybeSingle(){return{kind:'check'}}}}}}};
 const controls=new Function('env','with(env){'+source+';return {submit:()=>document.getElementById("wantedForm").handler({preventDefault(){},currentTarget:document.getElementById("wantedForm")}),resetWantedPublisher};}')(env);
 return {...controls,env,form,button,status,fields};
}
test('timeout checks status before a retry and reuses the exact same UUID and payload',async()=>{
 const f=fixture([{kind:'write',result:{error:{name:'TimeoutError',message:'timed out'}}},{kind:'check',result:{data:null,error:null}},{kind:'write',result:{error:null}}]);
 await f.submit();assert.equal(f.button.textContent,'Check publish status');assert.equal(f.fields.wantedItem.disabled,true);
 await f.submit();assert.equal(f.button.textContent,'Retry same post');assert.equal(f.env.writes.length,1);
 await f.submit();assert.equal(f.env.writes.length,2);assert.deepEqual(f.env.writes[0],f.env.writes[1]);assert.equal(f.env.closed,1);
});
test('confirmed post after a timeout never sends a second insert',async()=>{
 const f=fixture([{kind:'write',result:{error:{message:'network connection lost'}}},{kind:'check',result:{data:{id:'11111111-1111-4111-8111-111111111111'},error:null}}]);
 await f.submit();await f.submit();assert.equal(f.env.writes.length,1);assert.equal(f.env.closed,1);
});
test('definitive permission rejection does not become an uncertain retry',async()=>{
 const f=fixture([{kind:'write',result:{error:{code:'42501',message:'permission denied'}}}]);
 await f.submit();assert.equal(f.button.textContent,'Publish wanted post');assert.equal(f.fields.wantedItem.disabled,false);assert.match(f.status.textContent,/permission denied/i);
});
test('old account response cannot close the new account modal',async()=>{
 let finish;const f=fixture([{kind:'write',result:new Promise(resolve=>{finish=resolve})}]);
 const inFlight=f.submit();f.env.currentUser={id:'owner-b'};f.env.messageAccountVersion++;f.resetWantedPublisher();finish({error:null});await inFlight;assert.equal(f.env.closed,0);
});
