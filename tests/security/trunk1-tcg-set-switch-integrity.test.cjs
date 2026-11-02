"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const html=fs.readFileSync(path.join(__dirname,"../../index.html"),"utf8"),editor=fs.readFileSync(path.join(__dirname,"../../listing-editor-classification.js"),"utf8");
const fields=["tcgCardNumber","tcgVariant","tcgCustomVariant","tcgRarity","tcgEdition","gradingCompany","gradingScore","gradingCert"];
function create(){
 const from=html.indexOf("let lastListingTcgGame="),to=html.indexOf("function collectListingDraftValues()",from);assert.ok(from>0&&to>from);
 const ids=["tcgGame","tcgEra","tcgSet","tcgVariant","tcgCustomSet","tcgCustomVariant","tcgCardNumber","tcgRarity","tcgEdition","tcgLanguage","gradingCompany","gradingScore","gradingCert","listingStatus","listingForm"];
 const els=Object.fromEntries(ids.map(id=>[id,{value:"",listeners:{},addEventListener(k,f){(this.listeners[k]??=[]).push(f)}}]));
 const pending=[],doc={getElementById:id=>els[id]};
 const api=new Function("document","queueMicrotask","let applyingListingDraft=false;"+html.slice(from,to)+";return {draft:v=>applyingListingDraft=v}")(doc,f=>pending.push(f));
 return {els,api,change(id,value){els[id].value=value;for(const f of els[id].listeners.change||[])f()},reset(){for(const f of els.listingForm.listeners.reset||[])f();for(const f of pending.splice(0))f()}};
}
function edit(initial={}){
 const from=editor.indexOf("  if(id==='listingType')"),to=editor.indexOf("  sync();\n });enabled",from);assert.ok(from>0&&to>from);
 const values={listingType:"single",category:"trading_cards",tcgGame:"pokemon",tcgEra:"Scarlet & Violet",tcgSet:"151",tcgCardNumber:"199/165",tcgVariant:"Special Illustration Rare",tcgCustomVariant:"",tcgRarity:"SIR",tcgEdition:"First Edition",tcgLanguage:"English",gradingCompany:"PSA",gradingScore:"10",gradingCert:"PSA-111",deckList:"4x Card",...initial};
 const status={textContent:""},controls=new Map([["tcgSet",{value:values.tcgSet}]]);
 const defaults={single:"trading_cards",deck:"trading_cards",lot:"trading_cards",sealed:"trading_cards",game:"video_games",console:"consoles",figure:"collectibles",other:"other"};
 const allowed={trading_cards:["single","deck","lot","sealed"],video_games:["game"],consoles:["console"],controllers:["console"],accessories:["console"],collectibles:["figure"],other:["other"]};
 const handler=new Function("get","set","sync","status","sets","deckplayFillOptions","controls","deckplaySets","allowed","defaults","start",`let lastSelectedGame=start.tcgGame,lastSelectedSport='',lastSelectedEra=start.tcgEra,lastSelectedSet=start.tcgSet;return function(id){${editor.slice(from,to)} sync();}`)(
 id=>values[id]||"",(id,v)=>{values[id]=v;if(controls.has(id))controls.get(id).value=v},()=>{},status,()=>{},el=>{el.value="";values.tcgSet=""},controls,{},allowed,defaults,{...values});
 return {values,status,change(id,v){values[id]=v;if(controls.has(id))controls.get(id).value=v;handler(id)}};
}
function fill(x){for(const id of fields)x[id].value="old";x.tcgLanguage.value="Japanese"}
test("seller established set switch clears card and grading, not language",()=>{const x=create();x.change("tcgSet","151");fill(x.els);x.change("tcgSet","Base Set");for(const id of fields)assert.equal(x.els[id].value,"",id);assert.equal(x.els.tcgLanguage.value,"Japanese");assert.match(x.els.listingStatus.textContent,/Set changed/)});
test("seller first set and same set preserve entered identity",()=>{const x=create();fill(x.els);x.change("tcgSet","151");x.change("tcgSet","151");assert.equal(x.els.gradingCert.value,"old")});
test("seller era change clears identity, draft replay preserves it",()=>{const x=create();x.api.draft(true);x.change("tcgEra","Scarlet & Violet");x.change("tcgSet","151");fill(x.els);x.api.draft(false);x.change("tcgSet","151");assert.equal(x.els.gradingCert.value,"old");x.change("tcgEra","Sword & Shield");for(const id of fields)assert.equal(x.els[id].value,"",id)});
test("editor set change clears exact card identity, same set does not",()=>{const x=edit();x.change("tcgSet","151");assert.equal(x.values.gradingCert,"PSA-111");x.change("tcgSet","Base Set");for(const id of fields)assert.equal(x.values[id]||"","",id);assert.equal(x.values.tcgLanguage,"English");assert.equal(x.values.deckList,"4x Card")});
test("editor era change after first selection clears stale identity",()=>{const x=edit({tcgEra:"",tcgSet:""});x.change("tcgEra","Scarlet & Violet");assert.equal(x.values.gradingCert,"PSA-111");x.change("tcgEra","Sword & Shield");assert.equal(x.values.gradingCert,"")});
test("eight listing types retain canonical category mapping",()=>{const types={single:"trading_cards",deck:"trading_cards",lot:"trading_cards",sealed:"trading_cards",game:"video_games",console:"consoles",figure:"collectibles",other:"other"};for(const [type,category]of Object.entries(types)){const x=edit();x.change("listingType",type);assert.equal(x.values.category,category,type);if(category==="trading_cards"){x.change("tcgSet","Base Set");assert.equal(x.values.tcgCardNumber,"",type)}else assert.equal(x.values.tcgCardNumber,"199/165",type)}});
