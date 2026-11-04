'use strict';
// Scoped seller-edit regression: no database, browser or physical-device acceptance.
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../../listing-editor-classification.js'),'utf8');

function mount(description,game='pokemon',category='trading_cards',type='single'){
 const catalog={
  pokemon:{'Scarlet & Violet':['151','Paldea Evolved','Other / unknown']},
  one_piece:{'Main booster sets':['OP-17','Other / unknown']}
 };
 const variants={
  pokemon:['Regular','Special Illustration Rare','Other'],
  one_piece:['Regular','Manga Rare','Other']
 };
 const optionsFor=id=>({
  category:[['trading_cards','Trading cards'],['video_games','Video games'],['other','Other']],
  listingType:[['single','Single trading card'],['other','Other']],
  tcgGame:[['pokemon','Pokémon'],['one_piece','One Piece']],
  cardCondition:[['lightly_played','Lightly Played'],['near_mint','Near Mint']],
  condition:[['used','Used']],
  tcgSet:[['','Not specified']],
  tcgVariant:[['','Not specified']]
 }[id]||[]).map(([value,textContent])=>({value,textContent}));
 const make=(id='')=>({
  id,value:'',options:optionsFor(id),children:[],disabled:false,required:false,hidden:false,
  cloneNode(){const c=make(id);c.options=this.options.map(x=>({...x}));return c},
  removeAttribute(){},append(...children){this.children.push(...children)},
  checkValidity(){return true},
  get selectedOptions(){return [this.options.find(o=>o.value===this.value)||{value:this.value,textContent:this.value}]}
 });
 const fields=make('fieldset'),enabled=make('enabled'),details=make('details');
 fields.addEventListener=(name,fn)=>{if(name==='change')fields.change=fn};
 enabled.addEventListener=(name,fn)=>{if(name==='change')enabled.change=fn};
 const nodes=new Map();
 const doc={
  getElementById(id){if(!nodes.has(id))nodes.set(id,make(id));return nodes.get(id)},
  createElement(){return make()}
 };
 const container={
  set innerHTML(value){this.html=value},
  querySelector(selector){return selector==='fieldset'?fields:selector==='#editClassificationEnabled'?enabled:details}
 };
 const ctx={window:{},document:doc,deckplaySets:catalog,deckplayVariants:variants,
  deckplayFillOptions(el,values,placeholder){el.options=[{value:'',textContent:placeholder},...values.map(value=>({value,textContent:value}))];el.value=''},
  listingContentsBlock(){return ''},readListingContents(){return {quantity:'',unit:'',contents:''}},deckQuantitySummary(){return {complete:true,invalid:false,total:0}},
  listingSportsBrandValue(selected,custom){return selected==='Other / Unknown'?custom:selected}
 };
 // Load the real shared publication helper instead of stubbing its semantics.
 const html=fs.readFileSync(path.join(__dirname,'../../index.html'),'utf8');
 const exactHelper=html.match(/function listingExactCardChoice\(custom,selected\)\{[\s\S]*?\n\}/)?.[0];
 assert.ok(exactHelper,'shared exact-choice helper is required');
 vm.runInNewContext(exactHelper+'; this.listingExactCardChoice=listingExactCardChoice;',ctx);
 vm.runInNewContext(source,ctx);
 const status={textContent:''};
 const editor=ctx.window.createListingEditorClassification(container,status);
 editor.reset({category,product_type:type,tcg_game:game,description,condition:'used'});
 enabled.checked=true;enabled.change();
 const control=id=>fields.children.map(w=>w.children[1]).find(el=>el.id==='editAttribute_'+id);
 const change=(id,value)=>{const el=control(id);el.value=value;fields.change({target:el})};
 return {editor,control,change,status};
}
const block=lines=>'[Listing classification]\n'+lines.join('\n')+'\n[End classification]';

test('Jayden: known Pokémon set and variant reopen as selects, not hidden custom overrides',()=>{
 const ui=mount(block(['Era: Scarlet & Violet','Set: 151','Variant: Special Illustration Rare']));
 assert.equal(ui.control('tcgSet').value,'151');
 assert.equal(ui.control('tcgCustomSet').value,'');
 assert.equal(ui.control('tcgVariant').value,'Special Illustration Rare');
 assert.equal(ui.control('tcgCustomVariant').value,'');
 ui.change('tcgSet','Paldea Evolved');ui.change('tcgVariant','Regular');
 const saved=ui.editor.values('Original sleeve notes').description;
 assert.match(saved,/Set: Paldea Evolved/);
 assert.match(saved,/Variant: Regular/);
 assert.doesNotMatch(saved,/Set: 151|Variant: Special Illustration Rare/);
});

test('Jayden: unlisted Japanese promo stays editable and a new selected set replaces it',()=>{
 const ui=mount(block(['Era: Scarlet & Violet','Set: Japanese event promo','Variant: Textured foil']));
 assert.equal(ui.control('tcgSet').value,'');
 assert.equal(ui.control('tcgCustomSet').value,'Japanese event promo');
 assert.equal(ui.control('tcgCustomVariant').value,'Textured foil');
 ui.change('tcgSet','151');ui.change('tcgVariant','Regular');
 assert.equal(ui.control('tcgCustomSet').value,'');
 assert.equal(ui.control('tcgCustomVariant').value,'');
 assert.match(ui.editor.values('Original sleeve notes').description,/Set: 151/);
});

test('Jayden: switching games and eras clears unrelated hidden custom metadata',()=>{
 const ui=mount(block(['Era: Scarlet & Violet','Set: Japanese event promo','Variant: Textured foil']));
 ui.change('tcgGame','one_piece');
 assert.equal(ui.control('tcgCustomSet').value,'');
 assert.equal(ui.control('tcgCustomVariant').value,'');
 ui.change('tcgEra','Main booster sets');
 ui.change('tcgSet','OP-17');ui.change('tcgVariant','Manga Rare');
 const saved=ui.editor.values('One Piece card notes').description;
 assert.match(saved,/Set: OP-17/);
 assert.match(saved,/Variant: Manga Rare/);
 assert.doesNotMatch(saved,/Japanese event promo|Textured foil|151/);
});

test('Tanner: explicit Other set/variant preserves seller-entered exact printing',()=>{
 const ui=mount(block(['Era: Scarlet & Violet','Set: 151','Variant: Regular']));
 ui.change('tcgSet','Other / unknown');
 ui.control('tcgCustomSet').value='Limited Pokémon Center promo';
 ui.change('tcgVariant','Other');
 ui.control('tcgCustomVariant').value='Stamped holo';
 const saved=ui.editor.values('Factory sealed sleeve').description;
 assert.match(saved,/Set: Limited Pokémon Center promo/);
 assert.match(saved,/Variant: Stamped holo/);
 ui.change('tcgSet','Paldea Evolved');ui.change('tcgVariant','Regular');
 const updated=ui.editor.values('Factory sealed sleeve').description;
 assert.doesNotMatch(updated,/Limited Pokémon Center promo|Stamped holo/);
});

test('Reopen after corrected edit restores new set, variant and authored notes',()=>{
 const ui=mount(block(['Era: Scarlet & Violet','Set: 151','Variant: Regular']));
 ui.change('tcgSet','Paldea Evolved');ui.change('tcgVariant','Special Illustration Rare');
 const updated=ui.editor.values('Small edge mark').description;
 const reopened=mount(updated);
 assert.equal(reopened.control('tcgSet').value,'Paldea Evolved');
 assert.equal(reopened.control('tcgVariant').value,'Special Illustration Rare');
 assert.equal(reopened.editor.strip(updated),'Small edge mark');
});

test('Tanner: sport change while editing clears vintage brand, player, year, product line and slab identity',()=>{
 const ui=mount(block(['Sport: Hockey','Sports brand: O-Pee-Chee','Product line: Premier','Year: 1984','Player: Gretzky','Grader: PSA','Grade: 10','Certification: 12345']),'sports_cards');
 assert.equal(ui.control('sportsBrandCustom').value,'O-Pee-Chee');
 ui.change('sportsSport','Football');
 for(const id of ['sportsBrand','sportsBrandCustom','sportsProductLine','sportsYear','sportsPlayer','gradingCompany','gradingScore','gradingCert'])assert.equal(ui.control(id).value,'',id);
 assert.match(ui.status.textContent,/Sport changed/);
 ui.change('sportsSport','Football');
 ui.control('sportsBrand').value='Panini';
 ui.control('sportsYear').value='2025';
 ui.control('sportsPlayer').value='New player';
 const saved=ui.editor.values('Fresh football card').description;
 assert.match(saved,/Sport: Football/);
 assert.match(saved,/Sports brand: Panini/);
 assert.doesNotMatch(saved,/O-Pee-Chee|Gretzky|1984|Premier|12345/);
});

test('Jayden: switching an edited Pokémon slab to One Piece clears old number, printing and certificate',()=>{
 const ui=mount(block(['Era: Scarlet & Violet','Set: 151','Card number: 4/102','Rarity: Rare','Edition / printing: First Edition','Grader: PSA','Grade: 10','Certification: 98765']),'pokemon');
 ui.change('tcgGame','pokemon');
 assert.equal(ui.control('tcgCardNumber').value,'4/102','same-game event must not erase saved card');
 ui.change('tcgGame','one_piece');
 for(const id of ['tcgEra','tcgCardNumber','tcgRarity','tcgEdition','gradingCompany','gradingScore','gradingCert'])assert.equal(ui.control(id).value,'',id);
 assert.match(ui.status.textContent,/Card game changed/);
 ui.change('tcgEra','Main booster sets');
 ui.change('tcgSet','OP-17');
 const saved=ui.editor.values('One Piece card').description;
 assert.match(saved,/Set: OP-17/);
 assert.doesNotMatch(saved,/151|4\/102|First Edition|98765|PSA/);
});

test('eight listing types: editing only exposes relevant card, deck, game, hardware and collectible controls',()=>{
 const matrix=[
  ['single','trading_cards'],['deck','trading_cards'],['lot','trading_cards'],
  ['sealed','trading_cards'],['game','video_games'],['console','consoles'],
  ['figure','collectibles'],['other','other']
 ];
 for(const [type,category] of matrix){
  const ui=mount('', 'pokemon',category,type);
  assert.equal(ui.control('tcgGame').disabled,category!=='trading_cards',type+' card controls');
  assert.equal(ui.control('deckList').disabled,type!=='deck',type+' deck controls');
  assert.equal(ui.control('gamePlatform').disabled,category!=='video_games',type+' game controls');
  assert.equal(ui.control('consoleModel').disabled,category!=='consoles',type+' hardware controls');
  assert.equal(ui.control('collectibleSubcategory').disabled,category!=='collectibles',type+' collectible controls');
 }
});

test('editing video games and hardware does not show irrelevant card-only help',()=>{
 const editor=fs.readFileSync(path.join(__dirname,'../../listing-editor.js'),'utf8');
 assert.match(editor,/Describe the exact version, everything included, its condition and any flaws/);
 assert.doesNotMatch(editor,/Keep card numbers, decklists, printing, condition and flaws accurate/);
});


test('Jayden: optional unknown set and variant do not publish invented exact identity',()=>{
 const ui=mount(block(['Era: Scarlet & Violet','Set: 151','Variant: Regular']));
 ui.change('tcgSet','Other / unknown');ui.change('tcgVariant','Other');
 const saved=ui.editor.values('A genuine seller note').description;
 assert.doesNotMatch(saved,/^Set: Other \/ unknown$/m);
 assert.doesNotMatch(saved,/^Variant: Other$/m);
 assert.doesNotMatch(saved,/^Set: /m);
 assert.doesNotMatch(saved,/^Variant: /m);
 assert.match(saved,/A genuine seller note/);
 const reopened=mount(saved);
 assert.equal(reopened.control('tcgCustomSet').value,'');
 assert.equal(reopened.control('tcgCustomVariant').value,'');
});

test('Tanner: unknown sports brand is not an exact brand, but named vintage brand is',()=>{
 const ui=mount(block(['Sport: Hockey','Sports brand: O-Pee-Chee','Year: 1984']),'sports_cards');
 ui.change('sportsBrand','Other / Unknown');
 ui.control('sportsBrandCustom').value='';
 const unknown=ui.editor.values('Vintage card, publisher unverified').description;
 assert.doesNotMatch(unknown,/^Sports brand:/m);
 assert.match(unknown,/Vintage card, publisher unverified/);
 ui.control('sportsBrandCustom').value='O-Pee-Chee';
 const exact=ui.editor.values('Vintage card, publisher verified').description;
 assert.match(exact,/^Sports brand: O-Pee-Chee$/m);
 assert.doesNotMatch(exact,/Upper Deck/);
});


test('Jayden: legacy unknown placeholders cannot return as custom exact releases on first edit',()=>{
 const ui=mount(block(['Set: Other / unknown','Variant: Other']));
 assert.equal(ui.control('tcgCustomSet').value,'');
 assert.equal(ui.control('tcgCustomVariant').value,'');
 const saved=ui.editor.values('Actual seller description').description;
 assert.doesNotMatch(saved,/^Set: /m);
 assert.doesNotMatch(saved,/^Variant: /m);
 assert.match(saved,/Actual seller description/);
});

test('Tanner: legacy unknown sports publisher stays unknown, not a custom exact brand',()=>{
 const ui=mount(block(['Sport: Hockey','Sports brand: Other / Unknown','Year: 1984']),'sports_cards');
 assert.equal(ui.control('sportsBrandCustom').value,'');
 const saved=ui.editor.values('Publisher not confirmed').description;
 assert.doesNotMatch(saved,/^Sports brand:/m);
 assert.match(saved,/Publisher not confirmed/);
});
