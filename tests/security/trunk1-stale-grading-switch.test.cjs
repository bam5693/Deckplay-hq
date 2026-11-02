"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");

const html=fs.readFileSync(path.join(__dirname,"../../index.html"),"utf8");
const editor=fs.readFileSync(path.join(__dirname,"../../listing-editor-classification.js"),"utf8");

function createForm(draft=false){
 const start=html.indexOf("function syncGradedCondition(){");
 const stop=html.indexOf("syncGradedCondition();",start);
 assert.ok(start>=0&&stop>start,"real create-form grading handlers found");
 const listeners={},fields={};
 for(const id of ["category","cardCondition","gradingCompany","gradingScore","gradingCert","gradingFields","condition","cardConditionWrap"]){
  fields[id]={value:"",required:false,hidden:false,disabled:false,
   addEventListener(event,fn){(listeners[id+":"+event]??=[]).push(fn)},
   parentElement:{querySelector(){return {hidden:false}}}};
 }
 Object.assign(fields.category,{value:"trading_cards"});
 Object.assign(fields.cardCondition,{value:"graded"});
 Object.assign(fields.gradingCompany,{value:"PSA"});
 Object.assign(fields.gradingScore,{value:"10"});
 Object.assign(fields.gradingCert,{value:"PSA-12345"});
 const document={getElementById:id=>fields[id]};
 new Function("document","applyingListingDraft",html.slice(start,stop))(document,draft);
 return {fields,change(id,value){fields[id].value=value;for(const fn of listeners[id+":change"]||[])fn()}};
}

function editForm(){
 const start=editor.indexOf("  if(id==='listingType')");
 const stop=editor.indexOf("  sync();\n });enabled",start);
 assert.ok(start>=0&&stop>start,"real edit-form change handler found");
 const handle=new Function("id","get","set","sync","status","lastSelectedGame","lastSelectedSport","sets","deckplayFillOptions","controls","deckplaySets","allowed","defaults",editor.slice(start,stop)+"  sync();");
 const values={category:"trading_cards",listingType:"single",cardCondition:"graded",gradingCompany:"PSA",gradingScore:"10",gradingCert:"PSA-12345",tcgCardNumber:"OP17-001"};
 const status={textContent:""};
 const defaults={single:"trading_cards",deck:"trading_cards",lot:"trading_cards",sealed:"trading_cards",game:"video_games",console:"consoles",figure:"collectibles",other:"other"};
 const allowed={trading_cards:["single","deck","lot","sealed"],video_games:["game"],consoles:["console"],controllers:["console"],accessories:["console"],collectibles:["figure"],other:["other"]};
 return {values,status,change(id,value){values[id]=value;handle(id,key=>values[key]||"",(key,v)=>values[key]=v,()=>{},status,"","",()=>{},()=>{},{},{},allowed,defaults)}};
}

test("new listing clears stale slab identity on graded to raw and does not restore it",()=>{
 const f=createForm();
 f.change("cardCondition","near_mint");
 for(const id of ["gradingCompany","gradingScore","gradingCert"])assert.equal(f.fields[id].value,"",id);
 f.change("cardCondition","graded");
 assert.equal(f.fields.gradingCert.value,"");
});

test("new listing clears stale grading when switching from cards to video games",()=>{
 const f=createForm();
 f.change("category","video_games");
 assert.equal(f.fields.gradingCert.value,"");
 assert.equal(f.fields.gradingScore.value,"");
});

test("account draft restoration does not erase saved grading fields during select replay",()=>{
 const f=createForm(true);
 f.change("cardCondition","near_mint");
 assert.equal(f.fields.gradingCert.value,"PSA-12345");
});

test("editor clears old grade/certificate on raw switch without wiping unrelated card identity",()=>{
 const f=editForm();
 f.change("cardCondition","lightly_played");
 for(const id of ["gradingCompany","gradingScore","gradingCert"])assert.equal(f.values[id],"",id);
 assert.equal(f.values.tcgCardNumber,"OP17-001");
 assert.match(f.status.textContent,/grading details cleared/i);
});

test("editor clears old grade when category switches to game; new graded entry stays empty",()=>{
 const f=editForm();
 f.change("listingType","game");
 assert.equal(f.values.gradingCert,"");
 assert.equal(f.values.gradingScore,"");
 assert.equal(f.values.tcgCardNumber,"OP17-001");
});

test("unrelated editor condition changes do not erase a valid graded slab",()=>{
 const f=editForm();
 f.change("sportsBrand","Panini");
 assert.equal(f.values.gradingCert,"PSA-12345");
});

test("eight listing types do not carry a card slab into non-card categories",()=>{
 const cases=[
  ["single","trading_cards",true],["deck","trading_cards",true],
  ["lot","trading_cards",true],["sealed","trading_cards",true],
  ["game","video_games",false],["console","consoles",false],
  ["figure","collectibles",false],["other","other",false]
 ];
 for(const [type,category,card] of cases){
  const f=editForm();
  f.change("listingType",type);
  assert.equal(f.values.category,category,type+" category");
  assert.equal(f.values.gradingCert,card?"PSA-12345":"",type+" grading scope");
  // New-listing creation derives its category from the same eight choices.
  const create=createForm();
  create.change("category",category);
  assert.equal(create.fields.gradingCert.value,card?"PSA-12345":"",type+" create scope");
 }
});
