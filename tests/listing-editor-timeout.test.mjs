import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

const source=readFileSync('listing-editor.js','utf8');
const html=readFileSync('index.html','utf8');
const a=html.indexOf('function listingPriceAmount('),b=html.indexOf('document.getElementById("listingForm").addEventListener("submit"',a);assert.ok(a>=0&&b>a);
const priceSource=html.slice(a,b);
const record={
 id:'LIST-A',seller_id:'A',title:'First card',description:'Original',
 price:12.50,accepts_trades:false,accepts_price_offers:true,
 updated_at:'2026-11-11T01:02:03Z',status:'active',
 image_urls:['https://example.invalid/a.jpg'],
 category:'Trading Cards',tcg_game:'One Piece',
 collectible_subcategory:null,product_type:'single_card',condition:'NM'
};
function deferred(){let resolve,reject;const promise=new Promise((yes,no)=>{resolve=yes;reject=no});return {promise,resolve,reject};}
const flush=async()=>{for(let i=0;i<10;i++)await Promise.resolve();};

function harness({read,write,upload}={}){
 const handlers={},fields=new Map(),timers=new Map(),messages=[],closed=[];
 let nextTimer=0,readCalls=0,writeCalls=0,uploadCalls=0,refreshes=0,observedValid;
 const clock={
  setTimeout(fn){let id=++nextTimer;timers.set(id,fn);return id},
  clearTimeout(id){timers.delete(id)},
  fire(){for(const [id,fn] of [...timers]){timers.delete(id);fn()}},
  pending(){return timers.size}
 };
 const ids=['editListingModal','editListingForm','editListingStatus','grid',
  'editListingTitle','editListingDescription','editListingPrice','editListingOffers',
  'editListingTrades','saveListingEdits','editClassificationEnabled',
  'editListingPriceScopeHelp','collectorPage'];
 for(const id of ids){
  fields.set(id,{id,value:'',type:'text',checked:false,disabled:false,
   textContent:'',hidden:id==='collectorPage',
   focus(){},addEventListener(name,fn){handlers[id+':'+name]=fn},
   classList:{contains(){return true}}
  });
 }
 const form=fields.get('editListingForm');
 form.elements=[...fields.values()].filter(el=>el.id.startsWith('editListing')&&el.id!=='editListingForm');
 form.reset=function(){for(const el of this.elements){el.value='';el.checked=false}};
 fields.get('editListingOffers').type='checkbox';
 fields.get('editListingTrades').type='checkbox';
 const closeButtons=[{disabled:false},{disabled:false}];
 const photos={
  reset(){},dirty(){return false},setBusy(){},
  upload(owner,valid){uploadCalls++;observedValid=valid;return upload?upload(owner,valid):Promise.resolve(null)}
 };
 const classification={
  reset(){},setBusy(){},strip(v){return v||''},
  values(){return null},preserve(_old,description){return description}
 };
 const query=()=>({
  writing:false,select(){return this},eq(){return this},is(){return this},
  update(){this.writing=true;writeCalls++;return this},
  maybeSingle(){
   if(this.writing)return write?write():Promise.resolve({data:{id:'LIST-A'},error:null});
   readCalls++;return read?read():Promise.resolve({data:record,error:null});
  }
 });
 const document={
  body:{insertAdjacentHTML(){}},
  getElementById(id){return fields.get(id)||null},
  querySelectorAll(sel){return sel==='[data-close-editor]'?closeButtons:[]},
  addEventListener(name,fn){handlers['document:'+name]=fn}
 };
 const window={confirm(){return true},sellerOverview:{refresh(){refreshes++}}};
 const ctx={
  window,document,currentUser:{id:'A'},listingAccountVersion:1,
  listingDisclosedQuantity(){return null},
  createListingEditorClassification(){return classification},
  createListingEditorPhotos(){return photos},
  supabaseClient:{from(name){assert.equal(name,'listings');return query()}},
  items:[],openModal(){},closeModal(name){closed.push(name)},
  toast(message){messages.push(message)},
  loadListings:async()=>{refreshes++},
  showCollectorPage:async()=>{},profileTab:'listings',
  setTimeout:clock.setTimeout,clearTimeout:clock.clearTimeout,
  Date,Promise,Number,JSON,Math,Error
 };
 vm.runInNewContext(priceSource+'\n'+source,ctx,{filename:'listing-editor.js'});
 return {ctx,fields,clock,messages,closed,closeButtons,
  open:()=>ctx.window.listingEditor.open('LIST-A'),
  submit:()=>handlers['editListingForm:submit']({preventDefault(){}}),
  counts:()=>({readCalls,writeCalls,uploadCalls,refreshes}),
  valid:()=>observedValid};
}

test('normal editor load shows saved item and has no leaked request timer',async()=>{
 const h=harness();await h.open();
 assert.equal(h.fields.get('editListingTitle').value,'First card');
 assert.equal(h.fields.get('editListingPrice').value,'12.50');
 assert.match(h.fields.get('editListingPriceScopeHelp').textContent,/entire listing/);
 assert.equal(h.clock.pending(),0);
});

test('loading timeout offers Close and a late load cannot fill stale seller fields',async()=>{
 const d=deferred(),h=harness({read:()=>d.promise});
 const opening=h.open();await flush();
 assert.equal(h.clock.pending(),1);h.clock.fire();await opening;
 assert.match(h.fields.get('editListingStatus').textContent,/Close this editor and try again/);
 assert.ok(h.closeButtons.every(x=>x.disabled===false));
 d.resolve({data:record,error:null});await flush();
 assert.notEqual(h.fields.get('editListingTitle').value,'First card');
});

test('save timeout unlocks form but prevents a second unverified write',async()=>{
 const d=deferred(),h=harness({write:()=>d.promise});
 await h.open();h.fields.get('editListingTitle').value='Updated card';
 const saving=h.submit();await flush();
 assert.equal(h.clock.pending(),1);h.clock.fire();await saving;
 assert.match(h.fields.get('editListingStatus').textContent,/Save status is unconfirmed/);
 assert.equal(h.fields.get('saveListingEdits').disabled,false);
 await h.submit();
 assert.equal(h.counts().writeCalls,1);
 d.resolve({data:{id:'LIST-A'},error:null});await flush();
 assert.equal(h.messages.length,0);
 assert.equal(h.closed.length,0);
});

test('stalled photo upload ends UI wait but never triggers a late listing update',async()=>{
 const d=deferred(),h=harness({upload:()=>d.promise});
 await h.open();const saving=h.submit();await flush();
 assert.equal(h.clock.pending(),1);h.clock.fire();await saving;
 assert.match(h.fields.get('editListingStatus').textContent,/unconfirmed/);
 assert.equal(h.counts().writeCalls,0);
 assert.equal(h.valid()(),false);
 d.resolve(['https://example.invalid/new.jpg']);await flush();
 assert.equal(h.counts().writeCalls,0);
});

test('explicit immediate database error is retryable',async()=>{
 let n=0;
 const h=harness({write:()=>Promise.resolve(++n===1
  ?{data:null,error:{message:'SQL constraint violation'}}
  :{data:{id:'LIST-A'},error:null})});
 await h.open();await h.submit();
 assert.match(h.fields.get('editListingStatus').textContent,/SQL constraint violation/);
 assert.equal(h.fields.get('saveListingEdits').disabled,false);
 await h.submit();
 assert.equal(h.counts().writeCalls,2);
 assert.deepEqual(h.messages,['Listing details updated']);
});

test('successful save still closes and refreshes exactly as before',async()=>{
 const h=harness();await h.open();await h.submit();
 assert.deepEqual(h.messages,['Listing details updated']);
 assert.deepEqual(h.closed,['editListingModal']);
 assert.ok(h.counts().refreshes>0);
 assert.equal(h.clock.pending(),0);
});

test('account switch suppresses a late write response and seller refresh',async()=>{
 const d=deferred(),h=harness({write:()=>d.promise});await h.open();
 const saving=h.submit();await flush();
 h.ctx.currentUser={id:'B'};h.ctx.listingAccountVersion=2;
 d.resolve({data:{id:'LIST-A'},error:null});await saving;
 assert.equal(h.messages.length,0);
 assert.equal(h.counts().refreshes,0);
});
