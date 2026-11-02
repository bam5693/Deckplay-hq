"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const html = fs.readFileSync(path.join(__dirname, "../../index.html"), "utf8");

// Execute the actual seller form's classification and draft-restore functions.
// Only DOM events are simulated: a category/game change rebuilds dependent
// catalog options and would previously erase a restored set/variant.
function harness() {
 const start = html.indexOf("const listingTypeCategories=");
 const end = html.indexOf('document.getElementById("listingType").addEventListener("change"', start);
 const restore = html.indexOf("function applyListingDraftValues(values){");
 const restoreEnd = html.indexOf("function restoreListingDraft(){", restore);
 assert.ok(start > 0 && end > start && restore > end && restoreEnd > restore);
 const ids = ["listingType","category","consoleItemType","listingCategoryChoice",
  "listingDescriptionHelp","description","listingContentsHelp","listingQuantityUnit",
  "listingForm","tcgGame","tcgEra","tcgSet","tcgVariant","tcgCustomSet",
  "tcgCustomVariant","tcgCardNumber","gradingCert","item","price","photos"];
 const elements = {};
 let resets = 0;
 for (const id of ids) {
  elements[id] = {
   id, value:"", hidden:false,
   tagName:["listingType","category","consoleItemType","tcgGame","tcgEra","tcgSet","tcgVariant"].includes(id)?"SELECT":"INPUT",
   type:id==="photos"?"file":"text",
   dispatchEvent() {
    if (id==="category" || id==="tcgGame") {
     resets++;
     for (const child of ["tcgEra","tcgSet","tcgVariant"]) elements[child].value="";
    }
    if (id==="tcgEra") elements.tcgSet.value="";
   }
  };
 }
 elements.listingForm.elements = ids.filter(id=>!["listingCategoryChoice",
  "listingDescriptionHelp","description","listingContentsHelp","listingForm"].includes(id))
  .map(id=>elements[id]);
 const document = {getElementById:id=>elements[id]};
 const factory = new Function("document","Event","updateListingQuickSummary",
  "syncGradedCondition","updateDeckQuantityStatus","saveListingDraft",
  "let applyingListingDraft=false;"+html.slice(start,end)+"\n"+
  html.slice(restore,restoreEnd)+"\nreturn {applyListingDraftValues,syncListingClassification};");
 const api = factory(document,class Event {constructor(type,options){this.type=type;this.bubbles=options?.bubbles}},
  ()=>{},()=>{},()=>{},()=>{});
 return {elements,api,get resets(){return resets}};
}
const pokemon = {listingType:"single",category:"trading_cards",tcgGame:"pokemon",
 tcgEra:"Scarlet & Violet",tcgSet:"151",tcgVariant:"Special Illustration Rare",
 tcgCardNumber:"199/165",gradingCert:"PSA-111",item:"Charizard",price:"100"};
test("restoring Pokemon 151 draft preserves set, era, variant and card number",()=>{
 const x=harness();x.api.applyListingDraftValues(pokemon);
 for(const key of ["tcgGame","tcgEra","tcgSet","tcgVariant","tcgCardNumber","gradingCert","item","price"])
  assert.equal(x.elements[key].value,pokemon[key],key);
 assert.equal(x.resets,2,"no redundant category reset after child fields restore");
});
test("restoring One Piece OP-17 parallel retains exact seller classification",()=>{
 const x=harness(),draft={...pokemon,tcgGame:"one_piece",tcgEra:"Main booster sets",
  tcgSet:"OP-17",tcgVariant:"Parallel / Alternate Art",tcgCardNumber:"OP17-093"};
 x.api.applyListingDraftValues(draft);
 for(const key of ["tcgGame","tcgEra","tcgSet","tcgVariant","tcgCardNumber"])
  assert.equal(x.elements[key].value,draft[key],key);
});
test("custom unlisted set and variant survive draft restore",()=>{
 const x=harness(),draft={...pokemon,tcgSet:"Other / unknown",tcgVariant:"Other",
  tcgCustomSet:"Japanese tournament release",tcgCustomVariant:"Stamped /99"};
 x.api.applyListingDraftValues(draft);
 for(const key of ["tcgCustomSet","tcgCustomVariant"])assert.equal(x.elements[key].value,draft[key],key);
});
test("all eight listing types retain their category, title, price and exclude file restore",()=>{
 const types={single:"trading_cards",deck:"trading_cards",lot:"trading_cards",
  sealed:"trading_cards",game:"video_games",console:"consoles",figure:"collectibles",other:"other"};
 for(const [type,category]of Object.entries(types)){
  const x=harness();
  x.api.applyListingDraftValues({...pokemon,listingType:type,category,photos:"untrusted-photo"});
  assert.equal(x.elements.category.value,category,type);
  assert.equal(x.elements.item.value,"Charizard",type);
  assert.equal(x.elements.price.value,"100",type);
  assert.equal(x.elements.photos.value,"",type+" file inputs must never restore");
 }
});
test("ordinary classification change still refreshes dependent catalog controls",()=>{
 const x=harness();x.elements.listingType.value="single";x.elements.category.value="trading_cards";
 x.elements.tcgEra.value="Scarlet & Violet";x.elements.tcgSet.value="151";
 x.api.syncListingClassification();
 assert.equal(x.elements.tcgSet.value,"");
 assert.equal(x.resets,1);
});

test("incompatible legacy type/category draft normalizes and clears stale catalog choices",()=>{
 const x=harness();x.api.applyListingDraftValues({...pokemon,listingType:"game",category:"trading_cards"});
 assert.equal(x.elements.category.value,"video_games");
 assert.equal(x.elements.tcgSet.value,"");
 assert.equal(x.elements.tcgVariant.value,"");
 assert.equal(x.elements.item.value,"Charizard");
});
test("Other listing type with explicit trading-card category keeps its catalog",()=>{
 const x=harness();x.api.applyListingDraftValues({...pokemon,listingType:"other",category:"trading_cards"});
 assert.equal(x.elements.category.value,"trading_cards");
 assert.equal(x.elements.tcgSet.value,"151");
});
