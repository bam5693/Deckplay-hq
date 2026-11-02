'use strict';
// PR #39: hardware listing edits must keep the buyer category in sync with the seller's subtype.
// Source-backed synthetic controls; not an authenticated listing save or mobile-browser acceptance.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');
const source=readFileSync(join(__dirname,'../../listing-editor-classification.js'),'utf8');

function fixture(){
 const controls={},events={},status={textContent:''};
 function el(id){
  return {id,value:'',checked:false,disabled:false,hidden:false,required:false,
   options:id==='sportsBrand'?[{value:'O-Pee-Chee'}]:[],
   selectedOptions:[{textContent:id}],
   addEventListener(type,fn){events[id+':'+type]=fn},
   removeAttribute(){},cloneNode(){const copy=el(id);controls[id]=copy;return copy},
   checkValidity(){return true},focus(){},append(){},
   get labels(){return [{textContent:id}]}
  };
 }
 const fieldset=el('fieldset'),enabled=el('enabled'),details={open:false};
 const container={innerHTML:'',querySelector:q=>q==='fieldset'?fieldset:q==='#editClassificationEnabled'?enabled:details};
 const document={getElementById:id=>el(id),createElement:id=>el(id)};
 const context={window:{},document,deckplayFillOptions(){},deckplaySets:{},deckplayVariants:{},
  readListingContents:()=>({quantity:1,unit:'items',contents:''}),stripListingContents:x=>x,
  listingContentsBlock:()=>'',deckQuantitySummary:()=>({invalid:false,complete:true,total:0})};
 runInNewContext(source,context);
 const editor=context.window.createListingEditorClassification(container,status);
 return {controls,enabled,editor,change:id=>events['fieldset:change']({target:controls[id]})};
}
function row(category='consoles',subtype='Console'){
 return {category,product_type:'console',condition:'used',
  description:'[Listing classification]\\nHardware type: '+subtype+'\\n[End classification]'};
}

test('Tanner: edited Console / Controller / Accessory subtype determines buyer category',()=>{
 const f=fixture();f.editor.reset(row());f.enabled.checked=true;
 for(const [subtype,category] of [['Controller','controllers'],['Accessory','accessories'],['Console','consoles']]){
  f.controls.consoleItemType.value=subtype;f.change('consoleItemType');
  const saved=f.editor.values('Seller notes');
  assert.equal(saved.category,category);
  assert.equal(saved.product_type,'console');
  assert.match(saved.description,new RegExp('Hardware type: '+subtype));
 }
});

test('Jayden: reopening an existing Controller listing retains controller buyer discovery',()=>{
 const f=fixture();f.editor.reset(row('controllers','Controller'));f.enabled.checked=true;
 assert.equal(f.controls.consoleItemType.value,'Controller');
 const saved=f.editor.values('Notes');
 assert.equal(saved.category,'controllers');
 assert.equal(saved.product_type,'console');
});

test('Tanner: changing a video-game listing type to Console resets the hardware subtype',()=>{
 const f=fixture();f.editor.reset({category:'video_games',product_type:'game',condition:'used',description:'Notes'});
 f.enabled.checked=true;f.controls.listingType.value='console';f.change('listingType');
 assert.equal(f.controls.consoleItemType.value,'Console');
 assert.equal(f.editor.values('Notes').category,'consoles');
});

test('Jayden: editing an ordinary game platform does not turn it into hardware',()=>{
 const f=fixture();f.editor.reset({category:'video_games',product_type:'game',condition:'used',description:'Notes'});
 f.enabled.checked=true;f.controls.gamePlatform.value='Nintendo Switch';f.change('gamePlatform');
 assert.equal(f.editor.values('Notes').category,'video_games');
});
