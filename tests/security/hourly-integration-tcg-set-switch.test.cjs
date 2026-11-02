'use strict';
// Source-backed editor integration regression. No staging writes or mock success claims.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const source=readFileSync(join(__dirname,'../../listing-editor-classification.js'),'utf8');
const start=source.indexOf("  if(id==='listingType')");
const end=source.indexOf("  sync();\n });enabled",start);
assert.ok(start>=0&&end>start,'real seller edit handler must exist');
assert.match(source,/lastSelectedSet=get\('tcgSet'\)\|\|get\('tcgCustomSet'\)/,'saved release must initialize change tracking');
const handler=source.slice(start,end);
function edit(initial={}){
 const values={listingType:'single',category:'trading_cards',tcgGame:'pokemon',tcgEra:'Scarlet & Violet',tcgSet:'151',tcgCustomSet:'',tcgCardNumber:'199/165',tcgVariant:'SIR',tcgCustomVariant:'',tcgRarity:'SIR',tcgEdition:'First Edition',tcgLanguage:'Japanese',gradingCompany:'PSA',gradingScore:'10',gradingCert:'123',sportsSport:'',sportsBrand:'',...initial};
 const status={textContent:''},controls=new Map([['tcgSet',{value:values.tcgSet}]]);
 const defaults={single:'trading_cards',deck:'trading_cards',lot:'trading_cards',sealed:'trading_cards',game:'video_games',console:'consoles',figure:'collectibles',other:'other'};
 const allowed={trading_cards:['single','deck','lot','sealed'],video_games:['game'],consoles:['console'],controllers:['console'],accessories:['console'],collectibles:['figure'],other:['other']};
 const change=new Function('get','set','status','controls','defaults','allowed','deckplayFillOptions','deckplaySets','sets','sync','initial',`let lastSelectedSport=initial.sportsSport,lastSelectedGame=initial.tcgGame,lastSelectedEra=initial.tcgEra,lastSelectedSet=initial.tcgSet||initial.tcgCustomSet;return function(id){${handler}sync();}`)(
 id=>values[id]||'',(id,v)=>{values[id]=v;if(controls.has(id))controls.get(id).value=v},status,controls,defaults,allowed,()=>{values.tcgSet='';controls.get('tcgSet').value=''}, {},()=>{values.tcgSet='';values.tcgVariant=''},()=>{},values);
 return {values,status,change(id,value){values[id]=value;if(controls.has(id))controls.get(id).value=value;change(id)}};
}
const identity=['tcgCardNumber','tcgVariant','tcgCustomVariant','tcgRarity','tcgEdition','gradingCompany','gradingScore','gradingCert'];
test('Jayden: switching from Pokemon 151 to Base Set clears previous card and PSA identity',()=>{
 const x=edit();x.change('tcgSet','Base Set');
 for(const id of identity)assert.equal(x.values[id]||'','',id);
 assert.equal(x.values.tcgLanguage,'Japanese');assert.match(x.status.textContent,/Set changed/);
});
test('Tanner: reselecting the same set retains the existing card and grading',()=>{
 const x=edit();x.change('tcgSet','151');assert.equal(x.values.tcgCardNumber,'199/165');assert.equal(x.values.gradingCert,'123');
});
test('Jayden: changing an established era clears stale card identity and old custom set',()=>{
 const x=edit({tcgCustomSet:'151'});x.change('tcgEra','Sword & Shield');
 assert.equal(x.values.tcgCardNumber,'');assert.equal(x.values.gradingCert,'');assert.equal(x.values.tcgCustomSet,'');
});
test('Jayden: first era choice after restoring a custom release still clears old identity',()=>{
 const x=edit({tcgEra:'',tcgSet:'',tcgCustomSet:'151'});x.change('tcgEra','Sword & Shield');
 assert.equal(x.values.tcgCardNumber,'');assert.equal(x.values.gradingCert,'');
});
test('Tanner: changing a restored custom set to a known release clears custom override and slab',()=>{
 const x=edit({tcgEra:'',tcgSet:'',tcgCustomSet:'151'});x.change('tcgSet','Base Set');
 assert.equal(x.values.tcgCustomSet,'');assert.equal(x.values.gradingCert,'');
});
test('Tanner: editing an existing custom release cannot retain its previous certification',()=>{
 const x=edit({tcgSet:'Other / unknown',tcgCustomSet:'151'});x.change('tcgCustomSet','Base Set');
 assert.equal(x.values.gradingCert,'');assert.match(x.status.textContent,/Set changed/);
});
test('Jayden: switching games still clears the previous game identity',()=>{
 const x=edit();x.change('tcgGame','one_piece');assert.equal(x.values.tcgCardNumber,'');assert.equal(x.values.gradingCert,'');
});
test('Tanner: choosing a known variant removes the previous custom variant override',()=>{
 const x=edit({tcgCustomVariant:'Old promo'});x.change('tcgVariant','Regular');assert.equal(x.values.tcgCustomVariant,'');
});
