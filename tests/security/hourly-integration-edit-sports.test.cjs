'use strict';
// Focused PR #39 seller-edit sports identity regression. Source/simulated controls only.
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
   options:id==='sportsBrand'?[{value:'O-Pee-Chee'},{value:'Other / Unknown'},{value:'Panini'}]:
    id==='cardCondition'?[{value:'near_mint',textContent:'Near Mint'},{value:'lightly_played',textContent:'Lightly Played'}]:[],
   selectedOptions:[{textContent:id}],
   addEventListener(type,fn){events[id+':'+type]=fn},
   removeAttribute(){},cloneNode(){const copy=el(id);controls[id]=copy;return copy},
   checkValidity(){return true},focus(){},append(){},get labels(){return [{textContent:id}]}
  };
 }
 const fieldset=el('fieldset'),enabled=el('enabled'),details={open:false};
 const container={innerHTML:'',querySelector(q){return q==='fieldset'?fieldset:q==='#editClassificationEnabled'?enabled:details}};
 const document={getElementById:id=>el(id),createElement:id=>el(id)};
 const context={window:{},document,deckplayFillOptions(){},deckplaySets:{},deckplayVariants:{},
  readListingContents:()=>({quantity:1,unit:'items',contents:''}),stripListingContents:x=>x,
  listingContentsBlock:()=>'',deckQuantitySummary:()=>({invalid:false,complete:true,total:0})};
 runInNewContext(source,context);
 const editor=context.window.createListingEditorClassification(container,status);
 const change=id=>events['fieldset:change']({target:controls[id]});
 return {controls,enabled,status,editor,change};
}
function listing(description){
 return {category:'trading_cards',product_type:'single',tcg_game:'sports_cards',condition:'used',description};
}
test('Tanner: latest sports edit restores custom brand, line and current condition, not stale legacy',()=>{
 const f=fixture();
 f.editor.reset(listing('[Card Condition]\\r\\nNear Mint\\r\\nSports brand: Fleer\\r\\n[Listing classification]\\r\\nSport: Hockey\\r\\nSports brand: Wild Card\\r\\nProduct line: Platinum\\r\\nYear: 1991\\r\\nCard condition: Lightly Played\\r\\n[End classification]'));
 assert.equal(f.controls.sportsBrand.value,'Other / Unknown');
 assert.equal(f.controls.sportsBrandCustom.value,'Wild Card');
 assert.equal(f.controls.sportsProductLine.value,'Platinum');
 assert.equal(f.controls.cardCondition.value,'lightly_played');
 f.enabled.checked=true;
 const updated=f.editor.values('Seller note').description;
 assert.match(updated,/Sports brand: Wild Card/);
 assert.match(updated,/Product line: Platinum/);
 assert.doesNotMatch(updated,/Sports brand: Fleer|Sports brand: Other \/ Unknown/);
});
test('Tanner: known brand replaces custom brand, resets its line, and serializes buyer identity',()=>{
 const f=fixture();f.editor.reset(listing('[Listing classification]\\nSport: Hockey\\nSports brand: Wild Card\\nProduct line: Platinum\\n[End classification]'));
 f.enabled.checked=true;
 f.controls.sportsBrand.value='O-Pee-Chee';f.change('sportsBrand');
 assert.equal(f.controls.sportsBrandCustom.value,'');
 assert.equal(f.controls.sportsProductLine.value,'');
 assert.match(f.status.textContent,/Review the product line/);
 const updated=f.editor.values('Notes').description;
 assert.match(updated,/Sports brand: O-Pee-Chee/);
 assert.doesNotMatch(updated,/Sports brand: Wild Card|Product line: Platinum/);
});
test('Tanner and Jayden: switching sport removes stale manufacturer, line, year and grading',()=>{
 const f=fixture();f.editor.reset(listing('[Listing classification]\\nSport: Hockey\\nSports brand: O-Pee-Chee\\nProduct line: Premier\\nYear: 1984\\nPlayer: Gretzky\\nGrader: PSA\\nGrade: 9\\nCertification: 123\\n[End classification]'));
 f.enabled.checked=true;
 f.controls.sportsSport.value='Football';f.change('sportsSport');
 for(const id of ['sportsBrand','sportsBrandCustom','sportsProductLine','sportsYear','sportsPlayer','gradingCompany','gradingScore','gradingCert'])assert.equal(f.controls[id].value,'',id);
 assert.match(f.status.textContent,/Sport changed/);
 const updated=f.editor.values('Notes').description;
 assert.doesNotMatch(updated,/O-Pee-Chee|Premier|Gretzky|PSA|Certification: 123/);
});
test('Tanner: Other / Unknown without exact brand is not presented to buyers as a publisher',()=>{
 const f=fixture();f.editor.reset(listing('[Listing classification]\\nSport: Hockey\\nSports brand: Other / Unknown\\n[End classification]'));
 f.enabled.checked=true;
 const updated=f.editor.values('Notes').description;
 assert.doesNotMatch(updated,/Sports brand: Other \/ Unknown/);
});
