"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");

const source=fs.readFileSync(path.resolve(__dirname,"../../index.html"),"utf8");
const from=source.indexOf("let lastListingSportsSport=");
const to=source.indexOf("function collectListingDraftValues()",from);
const helperFrom=source.indexOf("function listingExactCardChoice(");
const helperTo=source.indexOf("function listingSportsBrandValue(",helperFrom);
assert.ok(from>=0&&to>from&&helperFrom>=0&&helperTo>helperFrom,"T1 source helpers must exist");
const runtime="let applyingListingDraft=false;\n"+source.slice(from,to)+source.slice(helperFrom,helperTo);

function setup(){
 const ids=["tcgGame","tcgEra","tcgSet","tcgVariant","tcgCustomSet","tcgCustomVariant",
  "tcgCardNumber","tcgRarity","tcgEdition","gradingCompany","gradingScore","gradingCert","listingStatus","listingForm","sportsSport","sportsBrand","sportsBrandCustom","sportsProductLine","sportsYear","sportsPlayer"];
 const els=Object.fromEntries(ids.map(id=>[id,{value:"",listeners:{},addEventListener(event,fn){
  (this.listeners[event]??=[]).push(fn);
 }}]));
 const pending=[];
 const document={getElementById(id){assert.ok(els[id],id);return els[id]}};
 const api=new Function("document","queueMicrotask",runtime+
  ";return {choice:listingExactCardChoice,setDraft:value=>applyingListingDraft=value};")(document,fn=>pending.push(fn));
 return {els,api,change(id){for(const fn of els[id].listeners.change||[])fn()},
  reset(){for(const fn of els.listingForm.listeners.reset||[])fn();for(const fn of pending.splice(0))fn()}};
}
test("changing from Pokémon to One Piece clears stale card identity but explains it",()=>{
 const x=setup();x.els.tcgGame.value="pokemon";x.change("tcgGame");
 for(const id of ["tcgCustomSet","tcgCustomVariant","tcgCardNumber","tcgRarity","tcgEdition"])x.els[id].value="old";
 x.els.tcgGame.value="one_piece";x.change("tcgGame");
 for(const id of ["tcgCustomSet","tcgCustomVariant","tcgCardNumber","tcgRarity","tcgEdition"])assert.equal(x.els[id].value,"",id);
 assert.match(x.els.listingStatus.textContent,/Card game changed/);
});
test("switching card games clears prior slab identity without clearing first choice or draft restore",()=>{
 const x=setup();
 for(const id of ["gradingCompany","gradingScore","gradingCert"])x.els[id].value="saved";
 x.els.tcgGame.value="pokemon";x.change("tcgGame");
 for(const id of ["gradingCompany","gradingScore","gradingCert"])assert.equal(x.els[id].value,"saved","first selection "+id);
 x.els.tcgGame.value="one_piece";x.change("tcgGame");
 for(const id of ["gradingCompany","gradingScore","gradingCert"])assert.equal(x.els[id].value,"","game change "+id);
 assert.match(x.els.listingStatus.textContent,/grading details were cleared/i);
 const y=setup();y.api.setDraft(true);
 for(const id of ["gradingCompany","gradingScore","gradingCert"])y.els[id].value="restored";
 y.els.tcgGame.value="pokemon";y.change("tcgGame");
 y.els.tcgGame.value="one_piece";y.change("tcgGame");
 for(const id of ["gradingCompany","gradingScore","gradingCert"])assert.equal(y.els[id].value,"restored","draft "+id);
});
test("changing era or choosing a known set clears stale custom set",()=>{
 const x=setup();x.els.tcgCustomSet.value="old";x.els.tcgEra.value="Scarlet & Violet";x.change("tcgEra");
 assert.equal(x.els.tcgCustomSet.value,"");
 x.els.tcgCustomSet.value="old";x.els.tcgSet.value="151";x.change("tcgSet");
 assert.equal(x.els.tcgCustomSet.value,"");
 x.els.tcgCustomSet.value="Unlisted";x.els.tcgSet.value="Other / unknown";x.change("tcgSet");
 assert.equal(x.els.tcgCustomSet.value,"Unlisted");
});
test("choosing a known variant clears custom override; Other preserves it",()=>{
 const x=setup();x.els.tcgCustomVariant.value="old";x.els.tcgVariant.value="Regular";x.change("tcgVariant");
 assert.equal(x.els.tcgCustomVariant.value,"");
 x.els.tcgCustomVariant.value="Special";x.els.tcgVariant.value="Other";x.change("tcgVariant");
 assert.equal(x.els.tcgCustomVariant.value,"Special");
});
test("draft restoration preserves custom identity; a later real game switch clears it",()=>{
 const x=setup();x.api.setDraft(true);x.els.tcgCustomSet.value="Japanese promo";
 x.els.tcgGame.value="pokemon";x.change("tcgGame");
 x.els.tcgEra.value="Scarlet & Violet";x.change("tcgEra");
 x.els.tcgSet.value="151";x.change("tcgSet");
 assert.equal(x.els.tcgCustomSet.value,"Japanese promo");
 x.api.setDraft(false);x.els.tcgGame.value="one_piece";x.change("tcgGame");
 assert.equal(x.els.tcgCustomSet.value,"");
});
test("form reset avoids treating the next new listing as an old-game switch",()=>{
 const x=setup();x.els.tcgGame.value="pokemon";x.change("tcgGame");
 x.els.tcgGame.value="";x.reset();x.els.listingStatus.textContent="";
 x.els.tcgGame.value="one_piece";x.change("tcgGame");
 assert.equal(x.els.listingStatus.textContent,"");
});
test("unknown fallbacks are not advertised as exact set or variant",()=>{
 const {choice}=setup().api;
 assert.equal(choice("","Other / unknown"),"");
 assert.equal(choice("","Other"),"");
 assert.equal(choice("Custom promo","Other / unknown"),"Custom promo");
 assert.equal(choice("","151"),"151");
 assert.ok(source.includes('["Set",listingExactCardChoice('));
 assert.ok(source.includes('["Variant",listingExactCardChoice('));
});
