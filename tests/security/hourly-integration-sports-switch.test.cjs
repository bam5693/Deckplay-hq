'use strict';
// Focused PR #39 integration guard: sport-specific seller metadata cannot
// leak across sports; draft replay and reset must preserve their own state.
// Source execution only. No browser, signed staging, or Android claim.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const html=fs.readFileSync(path.join(__dirname,'../../index.html'),'utf8');
function fixture(){
 const start=html.indexOf('let lastListingSportsSport=');
 const end=html.indexOf('function collectListingDraftValues()',start);
 assert.ok(start>=0&&end>start,'integrated sports parent-change listener exists');
 const ids=['sportsSport','sportsBrand','sportsBrandCustom','sportsProductLine','sportsYear','sportsPlayer','gradingCompany','gradingScore','gradingCert','listingStatus','listingForm'];
 const fields=Object.fromEntries(ids.map(id=>[id,{value:'',textContent:'',events:{},addEventListener(type,fn){this.events[type]=fn}}]));
 const document={getElementById(id){assert.ok(fields[id],'unknown field '+id);return fields[id]}};
 const microtasks=[];let syncCount=0;
 const context=vm.createContext({document,syncSportsBrandCustom:()=>syncCount++,queueMicrotask:fn=>microtasks.push(fn)});
 vm.runInContext('let applyingListingDraft=false;\n'+html.slice(start,end),context);
 return {fields,context,syncCount:()=>syncCount,flush:()=>{while(microtasks.length)microtasks.shift()()}};
}
test('Tanner: changing hockey to football clears previous brand, line, player, year and grading',()=>{
 const f=fixture(),v=f.fields;
 v.sportsSport.value='Hockey';v.sportsSport.events.change();
 Object.assign(v.sportsBrand,{value:'O-Pee-Chee'});
 v.sportsBrandCustom.value='Old publisher';
 v.sportsProductLine.value='Premier';v.sportsYear.value='1984';v.sportsPlayer.value='Gretzky';
 v.gradingCompany.value='PSA';v.gradingScore.value='9';v.gradingCert.value='123';
 v.sportsSport.value='Football';v.sportsSport.events.change();
 for(const id of ['sportsBrand','sportsBrandCustom','sportsProductLine','sportsYear','sportsPlayer','gradingCompany','gradingScore','gradingCert'])assert.equal(v[id].value,'',id);
 assert.match(v.listingStatus.textContent,/Sport changed.*cleared/);
 assert.equal(f.syncCount(),1);
 v.sportsBrand.value='Panini';v.sportsSport.events.change();
 assert.equal(v.sportsBrand.value,'Panini','same sport should not discard edits');
});
test('Tanner: draft restoration preserves exact saved line; subsequent real sport change clears it',()=>{
 const f=fixture(),v=f.fields;
 v.sportsSport.value='Hockey';v.sportsSport.events.change();
 vm.runInContext('applyingListingDraft=true',f.context);
 v.sportsSport.value='Baseball';v.sportsBrand.value='Topps';v.sportsProductLine.value='Chrome';
 v.sportsSport.events.change();
 assert.equal(v.sportsProductLine.value,'Chrome');
 vm.runInContext('applyingListingDraft=false',f.context);
 v.sportsSport.value='Football';v.sportsSport.events.change();
 assert.equal(v.sportsBrand.value,'');assert.equal(v.sportsProductLine.value,'');
});
test('Jayden: form reset re-arms sport choice without retaining prior seller identity',()=>{
 const f=fixture(),v=f.fields;
 v.sportsSport.value='Hockey';v.sportsSport.events.change();
 v.sportsSport.value='';v.listingForm.events.reset();f.flush();
 v.sportsSport.value='Hockey';v.sportsSport.events.change();
 v.sportsBrand.value='O-Pee-Chee';v.sportsProductLine.value='Premier';
 v.sportsSport.value='Basketball';v.sportsSport.events.change();
 assert.equal(v.sportsBrand.value,'');assert.equal(v.sportsProductLine.value,'');
 assert.equal(f.syncCount(),1);
});
