'use strict';
// PR #39: exact card identity must not survive a different TCG game. Synthetic source-backed controls only.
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

function pokemonRow(){return {category:'trading_cards',product_type:'single',tcg_game:'pokemon',condition:'used',description:"[Listing classification]\nCard number: 199/165\nRarity: SIR\nEdition / printing: First Edition\nGrader: PSA\nGrade: 10\nCertification: 123\n[End classification]"};}
test('Jayden: changing Pokemon to One Piece clears previous card identity and slab',()=>{
 const f=fixture();f.editor.reset(pokemonRow());f.enabled.checked=true;
 assert.equal(f.controls.tcgCardNumber.value,'199/165','precondition: original card must restore');
 f.controls.tcgGame.value='one_piece';f.change('tcgGame');
 for(const id of ['tcgCardNumber','tcgRarity','tcgEdition','gradingCompany','gradingScore','gradingCert'])assert.equal(f.controls[id].value,'',id);
 assert.match(f.status.textContent,/Card game changed/);
 const saved=f.editor.values('Seller notes');
 assert.equal(saved.tcg_game,'one_piece');
 assert.doesNotMatch(saved.description,/199\/165|SIR|First Edition|PSA|Certification: 123/);
});
test('Tanner: unchanged game does not erase metadata',()=>{
 const f=fixture();f.editor.reset(pokemonRow());f.enabled.checked=true;
 f.change('tcgGame');
 assert.equal(f.controls.tcgCardNumber.value,'199/165');
 assert.equal(f.controls.gradingCert.value,'123');
});
test('Tanner: reopening an existing listing restores its details after an earlier game switch',()=>{
 const f=fixture();f.editor.reset(pokemonRow());f.enabled.checked=true;
 f.controls.tcgGame.value='one_piece';f.change('tcgGame');
 f.editor.reset(pokemonRow());f.enabled.checked=true;
 assert.equal(f.controls.tcgCardNumber.value,'199/165');
 assert.equal(f.controls.gradingCert.value,'123');
});
test('Jayden: switching from sports cards clears old sport, manufacturer and player',()=>{
 const f=fixture();f.editor.reset({category:'trading_cards',product_type:'single',tcg_game:'sports_cards',condition:'used',description:"[Listing classification]\nSport: Hockey\nSports brand: O-Pee-Chee\nYear: 1984\nPlayer: Gretzky\nGrader: PSA\nGrade: 9\n[End classification]"});
 f.enabled.checked=true;assert.equal(f.controls.sportsPlayer.value,'Gretzky');
 f.controls.tcgGame.value='one_piece';f.change('tcgGame');
 for(const id of ['sportsSport','sportsBrand','sportsYear','sportsPlayer','gradingCompany','gradingScore'])assert.equal(f.controls[id].value,'',id);
 const saved=f.editor.values('Notes');
 assert.doesNotMatch(saved.description,/Gretzky|O-Pee-Chee|PSA/);
});
