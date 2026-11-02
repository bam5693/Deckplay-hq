'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');

const source=fs.readFileSync(path.join(__dirname,'../../index.html'),'utf8');
const start=source.indexOf('let lastListingSportsSport=');
const end=source.indexOf('let lastListingTcgGame=',start);
assert.ok(start>=0&&end>start,'sport-switch handler exists in committed seller form');
const handler=source.slice(start,end);
const staleIds=['sportsBrand','sportsBrandCustom','sportsProductLine','sportsYear','sportsPlayer','tcgEra','tcgSet','tcgCustomSet','tcgCardNumber','tcgVariant','tcgCustomVariant','tcgRarity','tcgEdition','gradingCompany','gradingScore','gradingCert'];
const allIds=[...staleIds,'sportsSport','tcgLanguage','description','listingStatus'];

function switchSport(before,after,{restoringDraft=false}={}){
 const fields=Object.fromEntries(allIds.map(id=>[id,{value:id==='tcgLanguage'?'English':id==='description'?'Seller note':id+'-old',addEventListener(event,listener){assert.equal(event,'change');this.onChange=listener;}}]));
 fields.sportsSport.value=before;
 let brandSyncs=0;
 const doc={getElementById(id){assert.ok(fields[id],id+' must be an available form field');return fields[id];}};
 new Function('document','syncSportsBrandCustom','restoringDraft','let applyingListingDraft=restoringDraft;'+handler)(doc,()=>{brandSyncs++;},restoringDraft);
 fields.sportsSport.value=after;
 fields.sportsSport.onChange();
 return {fields,brandSyncs};
}

test('switching Hockey to Football clears old exact card identity and slab',()=>{
 const {fields,brandSyncs}=switchSport('Hockey','Football');
 for(const id of staleIds)assert.equal(fields[id].value,'',id+' must not be published for a different sport');
 assert.equal(fields.tcgLanguage.value,'English');
 assert.equal(fields.description.value,'Seller note');
 assert.match(fields.listingStatus.textContent,/card number, variant and grading/);
 assert.equal(brandSyncs,1);
});
test('first sport selection does not erase an in-progress listing',()=>{
 const {fields}=switchSport('','Hockey');
 for(const id of staleIds)assert.equal(fields[id].value,id+'-old');
});
test('selecting the same sport does not discard details',()=>{
 const {fields}=switchSport('Hockey','Hockey');
 for(const id of staleIds)assert.equal(fields[id].value,id+'-old');
});
test('saved-draft restoration does not erase stored identity',()=>{
 const {fields}=switchSport('Hockey','Football',{restoringDraft:true});
 for(const id of staleIds)assert.equal(fields[id].value,id+'-old');
});
