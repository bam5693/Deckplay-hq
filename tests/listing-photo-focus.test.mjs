import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import vm from 'node:vm';

const source=readFileSync(resolve('listing-editor-photos.js'),'utf8');
class Element {
 constructor(tag,doc){this.tag=tag;this.doc=doc;this.children=[];this.dataset={};this.style={};this.disabled=false;this.value='';this.type='button';this.clicked=0;}
 append(...children){this.children.push(...children)}
 replaceChildren(...children){this.children=[...children];if(this.doc.activeElement&&this.doc.removedFocus){this.doc.activeElement=null}}
 focus(){if(!this.disabled)this.doc.activeElement=this}
 hasAttribute(name){return name==='data-edit-photo'&&this.dataset.editPhoto!==undefined}
 click(){this.clicked++}
}
function harness(urls=['https://cdn.example/first.jpg','https://cdn.example/second.jpg']){
 const doc={activeElement:null,removedFocus:true};
 const events={};const status={textContent:''};
 const previews=new Element('div',doc),count=new Element('p',doc);
 const add=new Element('button',doc),camera=new Element('button',doc);
 const inputs=Object.fromEntries(['editListingPhotoInput','editListingCameraInput','editListingReplaceInput'].map(id=>{
  const el=new Element('input',doc);el.type='file';el.id=id;el.files=[];return [id,el]
 }));
 const buttons=()=>previews.children.flatMap(tile=>tile.children.filter(x=>x.tag==='button'));
 const container={
  innerHTML:'',
  querySelector(sel){
   if(sel==='[data-edit-photo-previews]')return previews;
   if(sel==='[data-edit-photo-count]')return count;
   if(sel==='[data-edit-add]')return add;
   if(sel==='[data-edit-camera]')return camera;
   if(sel.startsWith('#'))return inputs[sel.slice(1)]||null;
   const found=sel.match(/^\[data-edit-photo="([^"]+)"\]\[data-photo-index="([^"]+)"\]$/);
   return found?buttons().find(el=>el.dataset.editPhoto===found[1]&&String(el.dataset.photoIndex)===found[2])||null:null;
  },
  querySelectorAll(sel){
   if(sel==='input')return Object.values(inputs);
   if(sel==='input,button')return [...Object.values(inputs),add,camera,...buttons()];
   return [];
  },
  addEventListener(name,handler){events[name]=handler;}
 };
 let uuid=0;
 const env={
  window:{},document:{createElement(tag){return new Element(tag,doc)}},
  URL:{createObjectURL(){return 'blob:'+ ++uuid},revokeObjectURL(){}},
  crypto:{randomUUID(){return 'fake-'+ ++uuid}},
  safeImageUrl(value){return value},
  supabaseClient:{},Array,JSON,Number
 };
 vm.runInNewContext(source,env,{filename:'listing-editor-photos.js'});
 const photos=env.window.createListingEditorPhotos(container,status);
 photos.reset(urls);
 function action(kind,index){
  const target=container.querySelector('[data-edit-photo="'+kind+'"][data-photo-index="'+index+'"]');
  assert.ok(target,'required action exists');
  target.focus();
  events.click({target:{closest(selector){return selector==='[data-edit-photo]'?target:null}}});
  return target;
 }
 function change(inputId,files){
  const target=inputs[inputId];target.files=files;
  events.change({target});
 }
 return {doc,status,inputs,previews,add,photos,action,change,container};
}

test('making the second photo the cover restores focus to its enabled replace control',()=>{
 const h=harness();
 h.action('cover',1);
 assert.deepEqual([...h.photos.urls()],['https://cdn.example/second.jpg','https://cdn.example/first.jpg']);
 assert.equal(h.doc.activeElement,h.container.querySelector('[data-edit-photo="replace"][data-photo-index="0"]'));
 assert.match(h.status.textContent,/Cover photo updated/);
});
test('removing first of two photos focuses the surviving remove action',()=>{
 const h=harness();
 h.action('remove',0);
 assert.deepEqual([...h.photos.urls()],['https://cdn.example/second.jpg']);
 assert.equal(h.doc.activeElement,h.container.querySelector('[data-edit-photo="remove"][data-photo-index="0"]'));
 assert.match(h.status.textContent,/Photo removed/);
});
test('removing last photo focuses Add photos and warns at least one is required',()=>{
 const h=harness(['https://cdn.example/only.jpg']);
 h.action('remove',0);
 assert.deepEqual([...h.photos.urls()],[]);
 assert.equal(h.doc.activeElement,h.add);
 assert.match(h.status.textContent,/Add at least one photo/);
});
test('opening Replace does not destroy focused tile before native picker returns',()=>{
 const h=harness();
 const target=h.action('replace',1);
 assert.equal(h.inputs.editListingReplaceInput.clicked,1);
 assert.equal(h.container.querySelector('[data-edit-photo="replace"][data-photo-index="1"]'),target);
 assert.equal(h.doc.activeElement,target);
});
test('completing Replace restores focus to the new tile and marks photo dirty',()=>{
 const h=harness();
 h.action('replace',0);
 h.change('editListingReplaceInput',[{type:'image/jpeg',size:1200}]);
 assert.equal(h.doc.activeElement,h.container.querySelector('[data-edit-photo="replace"][data-photo-index="0"]'));
 assert.equal(h.photos.dirty(),true);
 assert.match(h.status.textContent,/ready to save/);
});
test('busy editor ignores photo actions and maintains original order',()=>{
 const h=harness();h.photos.setBusy(true);
 h.action('cover',1);
 assert.deepEqual([...h.photos.urls()],['https://cdn.example/first.jpg','https://cdn.example/second.jpg']);
});
