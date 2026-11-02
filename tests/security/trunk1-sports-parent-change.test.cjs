"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");

const html=fs.readFileSync(path.join(__dirname,"../../index.html"),"utf8");
const brandSource=html.match(/function listingSportsBrandValue\(selected,custom\)\{[^\n]+\}/)?.[0];
assert.ok(brandSource,"sports brand helper exists");
const brand=vm.runInNewContext(brandSource+";listingSportsBrandValue");

function sportFixture(){
 const names=["sportsSport","sportsBrand","sportsBrandCustom","sportsProductLine","sportsYear","sportsPlayer","listingStatus"];
 const fields=Object.fromEntries(names.map(id=>[id,{value:"",textContent:""}]));
 const listeners={};
 const document={getElementById(id){
  assert.ok(fields[id],"unexpected field "+id);
  return {
   get value(){return fields[id].value},set value(v){fields[id].value=v},
   get textContent(){return fields[id].textContent},set textContent(v){fields[id].textContent=v},
   addEventListener(event,fn){listeners[id+":"+event]=fn}
  };
 }};
 let syncs=0;
 const start=html.indexOf("// Changing sports invalidates");
 const end=html.indexOf("let lastListingTcgGame=",start);
 assert.ok(start>0&&end>start,"sports parent-change handler exists");
 const context=vm.createContext({document,syncSportsBrandCustom:()=>syncs++});
 vm.runInContext("let applyingListingDraft=false;\n"+html.slice(start,end),context);
 return {fields,listeners,context,syncCount:()=>syncs};
}

test("unknown brand is not presented as an exact publisher; custom and named brands survive",()=>{
 assert.equal(brand("Other / Unknown",""),"");
 assert.equal(brand("Other / Unknown","O-Pee-Chee"),"O-Pee-Chee");
 assert.equal(brand("Panini","stale custom"),"Panini");
});

test("changing from hockey to football clears all stale sports identity and warns seller",()=>{
 const f=sportFixture();
 Object.assign(f.fields.sportsSport,{value:"Hockey"});
 Object.assign(f.fields.sportsBrand,{value:"Other / Unknown"});
 Object.assign(f.fields.sportsBrandCustom,{value:"O-Pee-Chee"});
 Object.assign(f.fields.sportsProductLine,{value:"Premier"});
 Object.assign(f.fields.sportsYear,{value:"1984"});
 Object.assign(f.fields.sportsPlayer,{value:"Gretzky"});
 // Listener was registered while sport was empty; establish the prior choice.
 f.fields.sportsSport.value="Hockey";f.listeners["sportsSport:change"]();
 f.fields.sportsBrand.value="Other / Unknown";f.fields.sportsBrandCustom.value="O-Pee-Chee";
 f.fields.sportsProductLine.value="Premier";f.fields.sportsYear.value="1984";f.fields.sportsPlayer.value="Gretzky";
 f.fields.sportsSport.value="Football";f.listeners["sportsSport:change"]();
 for(const id of ["sportsBrand","sportsBrandCustom","sportsProductLine","sportsYear","sportsPlayer"])assert.equal(f.fields[id].value,"",id);
 assert.match(f.fields.listingStatus.textContent,/Sport changed/);
 assert.equal(f.syncCount(),1);
});

test("same sport preserves edits; draft restore does not erase values",()=>{
 const f=sportFixture();
 f.fields.sportsSport.value="Football";f.listeners["sportsSport:change"]();
 f.fields.sportsBrand.value="Panini";f.listeners["sportsSport:change"]();
 assert.equal(f.fields.sportsBrand.value,"Panini");
 vm.runInContext("applyingListingDraft=true",f.context);
 f.fields.sportsSport.value="Baseball";f.fields.sportsBrand.value="Fleer";f.listeners["sportsSport:change"]();
 assert.equal(f.fields.sportsBrand.value,"Fleer");
 vm.runInContext("applyingListingDraft=false",f.context);
 f.fields.sportsSport.value="Hockey";f.listeners["sportsSport:change"]();
 assert.equal(f.fields.sportsBrand.value,"");
});

test("published sports description and buyer readback omit unknown brand, preserve exact vintage brand",()=>{
 const detailLine=html.split("\n").find(line=>line.includes("const sportsBrandDetails="));
 assert.ok(detailLine);
 const detailExpression=detailLine.trim().replace(/^const sportsBrandDetails=/,"").replace(/;$/,"");
 const publish=vm.runInNewContext("(function(document,sportsBrand){return "+detailExpression+"})");
 const fields={category:"trading_cards",tcgGame:"sports_cards",sportsSport:"Hockey",sportsYear:"1984",sportsPlayer:"Gretzky",sportsProductLine:"Premier"};
 const document={getElementById(id){return {value:fields[id]||""}}};
 const unknown=publish(document,brand("Other / Unknown",""));
 const vintage=publish(document,brand("Other / Unknown","O-Pee-Chee"));
 assert.doesNotMatch(unknown,/Brand:/);
 assert.match(vintage,/Brand: O-Pee-Chee/);
 const start=html.indexOf("function listingBuyerSpecifics(item){"),end=html.indexOf("function showDetails(item){",start);
 assert.ok(start>0&&end>start);
 const buyer=vm.runInNewContext(html.slice(start,end)+";listingBuyerSpecifics",{escapeHtml:value=>String(value)});
 const base={rawCategory:"trading_cards",game:"sports_cards"};
 assert.doesNotMatch(buyer({...base,description:unknown}),/O-Pee-Chee|Other \/ Unknown/);
 assert.match(buyer({...base,description:vintage}),/O-Pee-Chee/);
 assert.match(buyer({...base,description:vintage}),/Premier/);
});

test("reset synchronizes tracked sport; unrelated listing types keep existing flow",()=>{
 assert.match(html,/lastListingSportsSport=document\.getElementById\("sportsSport"\)\.value;\n\}\)\);/);
 assert.match(html,/const sportsBrandDetails=document\.getElementById\("category"\)\.value==="trading_cards"&&/);
});
