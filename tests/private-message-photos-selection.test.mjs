import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

// Offline, event-driven tests of the recovered staging private message photo
// composer. No network, storage calls, Supabase credentials, or messages sent.
const source=readFileSync(new URL('../private-message-photos.js',import.meta.url),'utf8');

function makeComposer(){
 const handlers=new Map();
 const status={textContent:''},previews={innerHTML:''},textarea={value:''},submit={disabled:false,textContent:''},discard={hidden:true};
 const form={
  dataset:{chatRecipient:'other-collector'},
  querySelector(selector){
   if(selector==='.chat-send-status')return status;
   if(selector==='.chat-photo-drafts')return previews;
   if(selector==='textarea')return textarea;
   if(selector==='[type="submit"]')return submit;
   if(selector==='[data-photo-discard]')return discard;
   throw Error('Unexpected selector: '+selector);
  },
  querySelectorAll(){return [];},
  setAttribute(){}
 };
 const root={addEventListener(type,handler){handlers.set(type,handler);}};
 let conversions=0,urls=0,ids=0;
 const document={
  getElementById(id){assert.equal(id,'messageInbox');return root;},
  querySelector(selector){if(selector==='#messageInbox .chat-composer')return form;throw Error(selector);},
  createElement(tag){
   assert.equal(tag,'canvas');
   return {width:0,height:0,getContext(){return {fillRect(){},drawImage(){}};},
    toBlob(callback){callback({size:100,type:'image/jpeg'});}};
  }
 };
 const context={
  window:{},document,currentUser:{id:'sender'},inboxSending:new Set(),
  SUPABASE_URL:'https://prrrzeelltmyugssqnzk.supabase.co',
  URL:{createObjectURL(){return 'blob:test/'+(++urls);},revokeObjectURL(){}},
  crypto:{randomUUID(){return 'photo-'+(++ids);}},
  async createImageBitmap(file){
   conversions++;
   if(file.bad)throw Error('Could not decode selected photo');
   return {width:600,height:400,close(){}};
  }
 };
 runInNewContext(source,context,{timeout:1000});
 const count=()=>((previews.innerHTML.match(/<img /g))||[]).length;
 async function pick(files){
  const input={type:'file',files,value:'picked',closest(){return form;},matches(selector){return selector==='[data-photo-input]';}};
  handlers.get('change')({target:input});
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(input.value,'','file input should reset');
 }
 const photo=(bad=false)=>({type:'image/jpeg',size:1024,bad});
 return {pick,photo,count,status,conversions:()=>conversions,photos:context.window.privateMessagePhotos};
}

test('over-limit batch is rejected before conversion without partially adding photos',async()=>{
 const e=makeComposer();
 await e.pick([e.photo(),e.photo()]);
 assert.equal(e.count(),2);
 const before=e.conversions();
 await e.pick([e.photo(),e.photo()]);
 assert.equal(e.count(),2);
 assert.equal(e.conversions(),before,'rejected batch must do no decoding');
 assert.match(e.status.textContent,/up to three photos/);
});

test('failed decoding leaves the previous photo draft untouched',async()=>{
 const e=makeComposer();
 await e.pick([e.photo()]);
 assert.equal(e.count(),1);
 await e.pick([e.photo(),e.photo(true)]);
 assert.equal(e.count(),1,'valid first photo from failed batch must not be retained');
 assert.match(e.status.textContent,/Could not decode selected photo/);
});

test('exactly three valid photos can be staged together',async()=>{
 const e=makeComposer();
 await e.pick([e.photo(),e.photo(),e.photo()]);
 assert.equal(e.count(),3);
 assert.equal(e.photos.has('other-collector'),true);
 assert.match(e.status.textContent,/Photos stay on this device/);
});
