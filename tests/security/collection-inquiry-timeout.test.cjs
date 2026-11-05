const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const html = fs.readFileSync('index.html', 'utf8');
const helpersStart = html.indexOf('function collectionInquiryDraftFor(');
const helpersEnd = html.indexOf('function safeCollectionUrl(', helpersStart);
const handlersStart = html.indexOf('document.getElementById("collectionInquiryForm").addEventListener("submit"');
const handlersEnd = html.indexOf('async function sellerRatingHtml(', handlersStart);
assert.ok(helpersStart >= 0 && helpersEnd > helpersStart && handlersStart >= 0 && handlersEnd > handlersStart,
  'Expected collection inquiry recovery helpers and handlers');
const helpers = html.slice(helpersStart, helpersEnd);
const handlers = html.slice(handlersStart, handlersEnd);

function setup({rpcResults, inbox} = {}) {
  const listeners = new Map();
  const formListeners = new Map();
  const submitButton = {disabled:false};
  const form = {
    dataset:{}, reset(){}, querySelectorAll(){return [item,body,intent,continueButton,submitButton]},
    querySelector(){return submitButton},
    addEventListener(name,fn){formListeners.set(name,fn)}
  };
  const item={value:'One Piece card'},body={value:'Would you trade?'},intent={value:'trade',disabled:false,querySelector(){return {disabled:false}}};
  const continueButton={hidden:true,style:{display:'none'},dataset:{},textContent:'',disabled:false,
    addEventListener(name,fn){listeners.set('continue:'+name,fn)}};
  const status={textContent:''},modal={classList:{contains:()=>modal.open},open:true};
  const byId={collectionInquiryForm:form,collectionInquiryItem:item,collectionInquiryBody:body,
    collectionInquiryIntent:intent,collectionInquiryContinue:continueButton,collectionInquiryStatus:status,
    collectionInquiryModal:modal};
  let calls=0;
  const results=[...(rpcResults||[new Error('Marketplace request timed out.'),null])];
  const context={
    document:{getElementById:id=>byId[id],hidden:false},
    currentUser:{id:'buyer'},collectionInquiryOwner:'buyer',collectionInquiryRecipient:'seller',
    collectionInquiryMode:'trades',collectionInquiryDraft:null,collectionInquiryRequestVersion:0,
    readMarketplaceRequest:request=>request,showInboxPage:inbox||(async()=>{}),closeModal:id=>{if(id==='collectionInquiryModal')modal.open=false},
    toast(){},supabaseClient:{rpc(){calls++;const next=results.shift();return next instanceof Error?Promise.reject(next):Promise.resolve(next&&typeof next==="object"?next:{error:null})}},
    console:{warn(){}}
  };
  vm.runInNewContext(helpers+'\n'+handlers,context);
  return {context,form,formListeners,listeners,submitButton,continueButton,status,modal,calls:()=>calls,item,body,intent};
}
async function submit(s){await s.formListeners.get('submit')({preventDefault(){},currentTarget:s.form})}

test('timed-out inquiry is locked, preserves draft, and blocks duplicate submit', async()=>{
  const s=setup();
  await submit(s);
  assert.equal(s.calls(),1);
  assert.equal(s.form.dataset.deliveryUncertain,'true');
  assert.equal(s.submitButton.disabled,true);
  assert.equal(s.context.collectionInquiryDraft.body,'Would you trade?');
  await submit(s);
  assert.equal(s.calls(),1);
});

test('failed Inbox navigation leaves uncertain inquiry locked', async()=>{
  const s=setup({inbox:async()=>{throw Error('offline')}});
  await submit(s);
  s.modal.open=true;
  await s.listeners.get('continue:click')();
  assert.equal(s.context.collectionInquiryDraft.inboxVisited,false);
  assert.equal(s.form.dataset.deliveryUncertain,'true');
  assert.equal(s.submitButton.disabled,true);
});

test('successful Inbox review requires a separate confirmation before retry', async()=>{
  const s=setup({inbox:async()=>{}});
  await submit(s);
  s.modal.open=true;
  await s.listeners.get('continue:click')();
  assert.equal(s.context.collectionInquiryDraft.inboxVisited,true);
  assert.equal(s.form.dataset.deliveryUncertain,'true');
  s.modal.open=true;
  await s.listeners.get('continue:click')();
  assert.equal(s.form.dataset.deliveryUncertain,undefined);
  assert.equal(s.submitButton.disabled,false);
  await submit(s);
  assert.equal(s.calls(),2);
});

test('lost network response locks sending, while a definite rejection remains retryable', async()=>{
  const network=setup({rpcResults:[Error('Failed to fetch')]});
  await submit(network);
  assert.equal(network.form.dataset.deliveryUncertain,'true');
  assert.equal(network.submitButton.disabled,true);
  const rejected=setup({rpcResults:[{error:{message:'Permission denied',status:403}}]});
  await submit(rejected);
  assert.equal(rejected.form.dataset.deliveryUncertain,undefined);
  assert.equal(rejected.submitButton.disabled,false);
});
