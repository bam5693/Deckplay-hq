'use strict';
// Focused source-backed seller edit checks; not staging, browser or physical Android acceptance.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const source=readFileSync(join(__dirname,'../../listing-editor-classification.js'),'utf8');
function between(a,b){
 const start=source.indexOf(a),end=source.indexOf(b,start);
 assert.ok(start>=0&&end>start,'real editor source markers: '+a);
 return source.slice(start,end);
}
const syncSource=between(' function sync(){'," fields.addEventListener('change'");
const handler=between("  if(id==='listingType')","  sync();\n });enabled");
const valuesSource=between(' function values(description){',' reset();return {reset,values,strip,preserve');
// The value serializer now calls the exact-choice helper from the same editor module.
const exactChoiceSource=between('function listingEditorExactCardChoice(', '/* Independent editor controls');
const listingEditorExactCardChoice=new Function(exactChoiceSource+';return listingEditorExactCardChoice;')();
const defaults={single:'trading_cards',sealed:'trading_cards',game:'video_games'};
const allowed={trading_cards:['single','sealed'],video_games:['game']};
function seller(initial={}){
 const state={listingType:'single',category:'trading_cards',cardCondition:'graded',tcgGame:'pokemon',gradingCompany:'PSA',gradingScore:'10',gradingCert:'PSA-123',tcgSet:'',tcgEra:'',tcgVariant:'',sportsSport:'',...initial};
 const controls=new Map([['tcgSet',{value:''}]]),status={textContent:''};
 const get=id=>state[id]||'';
 const set=(id,value)=>{state[id]=value;if(controls.has(id))controls.get(id).value=value};
 const code="let lastSelectedSport='',lastSelectedGame='pokemon',lastSelectedEra='',lastSelectedSet='';return function(id){"+handler+"sync();}";
 const change=new Function('get','set','status','controls','defaults','allowed','deckplayFillOptions','deckplaySets','sets','sync',code)(get,set,status,controls,defaults,allowed,()=>{},{},()=>{},()=>{});
 return {state,status,change(type){state.listingType=type;change('listingType')}};
}
test('Tanner: changing a graded card to a sealed box clears slab and forces sealed condition',()=>{
 const s=seller();s.change('sealed');
 assert.equal(s.state.cardCondition,'sealed');
 for(const field of ['gradingCompany','gradingScore','gradingCert'])assert.equal(s.state[field],'');
 s.change('single');assert.equal(s.state.cardCondition,'near_mint');
});
test('Jayden: sealed editor hides raw condition and grading, retains TCG set fields',()=>{
 const state={category:'trading_cards',listingType:'sealed',cardCondition:'sealed',tcgGame:'pokemon'};
 const groups=new Map(),controls=new Map();
 for(const [id,group]of [['category','all'],['listingType','all'],['cardCondition','cards'],['tcgGame','cards'],['tcgSet','cards'],['gradingCompany','graded'],['gradingScore','graded']]){
  groups.set(id,{wrap:{hidden:false},group});controls.set(id,{disabled:false,required:false});
 }
 const enabled={checked:true,disabled:false},fields={disabled:false};
 new Function('get','groups','controls','enabled','fields','busy',syncSource+';sync();')(id=>state[id]||'',groups,controls,enabled,fields,false);
 assert.equal(groups.get('cardCondition').wrap.hidden,true);
 assert.equal(controls.get('cardCondition').disabled,true);
 assert.equal(controls.get('cardCondition').required,false);
 assert.equal(groups.get('gradingCompany').wrap.hidden,true);
 assert.equal(groups.get('tcgSet').wrap.hidden,false);
});
test('Tanner: a sealed listing saves as new despite stale raw-card condition',()=>{
 const definitions=source.slice(source.indexOf(' const definitions=['),source.indexOf(' for(const [source,label,group]of definitions)'));
 const ids=[...definitions.matchAll(/\['([^']+)','[^']+','(?:all|cards|sports|hardware|games|collectibles|general|graded|deck)'\]/g)].map(x=>x[1]);
 assert.ok(ids.includes('cardCondition'));
 const state={listingType:'sealed',category:'trading_cards',tcgGame:'pokemon',cardCondition:'near_mint',condition:'used'};
 const controls=new Map(ids.map(id=>[id,{value:state[id]||'',disabled:false,checkValidity:()=>true,selectedOptions:[{textContent:id==='listingType'?'Sealed':id==='category'?'Trading cards':id==='cardCondition'?'Near Mint':'Not specified'}]}]));
 const result=new Function('get','controls','enabled','sync','listingContentsBlock','strip','deckQuantitySummary','listingEditorExactCardChoice',valuesSource+';return values("seller notes");')(id=>state[id]||'',controls,{checked:true},()=>{},()=>'',x=>x,()=>({invalid:false,complete:true,total:0}),listingEditorExactCardChoice);
 assert.equal(result.product_type,'sealed');
 assert.equal(result.condition,'new');
 assert.ok(result.description.includes('Card condition: Sealed / Unopened'));
});
