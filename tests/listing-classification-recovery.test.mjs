import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

// Offline regression tests for recovered seller listing editor helpers.
// These do not create listings, use a browser, or contact production.
const source=readFileSync(new URL('../listing-editor-classification.js',import.meta.url),'utf8');
const ctx={window:{}};
runInNewContext(source,ctx,{timeout:1000});
// Test the new staging-only fix without mutating or treating the production snapshot as deployable.
const stagingSource=readFileSync(new URL('../listing-editor-classification.js',import.meta.url),'utf8');
const stagingCtx={window:{}};
runInNewContext(stagingSource,stagingCtx,{timeout:1000});

test('exact catalog selection wins over stale custom fallback',()=>{
 assert.equal(ctx.listingEditorExactCardChoice('OP-17','Old set'),'OP-17');
});
test('Other is never treated as an exact card release',()=>{
 assert.equal(ctx.listingEditorExactCardChoice('Other',''),'');
 assert.equal(ctx.listingEditorExactCardChoice('Other / unknown','OP-16'),'OP-16');
});
test('restore known catalog choice as selected, not custom',()=>{
 const x=ctx.listingEditorRestoreCatalogChoice([{value:'OP-17'}],'OP-17');
 assert.equal(x.selected,'OP-17');assert.equal(x.custom,'');
});
test('restore unknown exact catalog value as custom',()=>{
 const x=ctx.listingEditorRestoreCatalogChoice([{value:'OP-17'}],'OP-16');
 assert.equal(x.selected,'');assert.equal(x.custom,'OP-16');
});
test('legacy Other placeholder is not resurrected',()=>{
 const x=ctx.listingEditorRestoreCatalogChoice([], 'Other / unknown');
 assert.equal(x.selected,'');assert.equal(x.custom,'');
});
test('latest classification wins over previous edits',()=>{
 const d='[Listing classification]\nSet: Old\n[End classification]\n[Listing classification]\nSet: New\n[End classification]';
 assert.equal(ctx.listingEditorClassificationField(d,ctx.latestEditorClassification(d),'Set'),'New');
});
test('seller notes survive removal of generated classification',()=>{
 const d='[Listing classification]\nSet: OP-17\n[End classification]\n\nSeller note: clean corners';
 assert.equal(ctx.listingEditorVisibleDescription(d),'Seller note: clean corners');
});
test('unchanged visible description preserves original metadata exactly',()=>{
 const d='[Listing classification]\nSet: OP-17\n[End classification]\n\nSeller note';
 assert.equal(ctx.listingEditorPreserveDescription(d,'Seller note'),d);
});
test('edited seller notes retain latest classification',()=>{
 const d='[Listing classification]\nSet: OP-17\n[End classification]\n\nOld note';
 const result=ctx.listingEditorPreserveDescription(d,'New note');
 assert.match(result,/Set: OP-17/);assert.match(result,/New note/);assert.doesNotMatch(result,/Old note/);
});
test('blank lines in latest decklist are preserved',()=>{
 const d='[Listing classification]\nFull decklist:\n4x Card A\n\n4x Card B\n[End classification]';
 assert.equal(ctx.listingEditorLatestDeckList(d),'4x Card A\n\n4x Card B');
});

test('changing card games clears the old decklist and leader without changing listing contents',()=>{
 const fields={deckLeader:'Sabo',deckCardCount:'50',deckList:'4x One Piece Card',tcgSet:'OP-17',tcgCardNumber:'001',sportsPlayer:'Other',listingIncludedQuantity:'1',listingContentsList:'Factory included'};
 stagingCtx.listingEditorClearGameIdentity(id=>{fields[id]='';});
 for(const id of ['deckLeader','deckCardCount','deckList','tcgSet','tcgCardNumber','sportsPlayer'])assert.equal(fields[id],'',id);
 assert.equal(fields.listingIncludedQuantity,'1');
 assert.equal(fields.listingContentsList,'Factory included');
});


test('card-game reset clears grading, set and deck fields without erasing included-item disclosures',()=>{
 const resetIds=[];
 stagingCtx.listingEditorClearGameIdentity(id=>resetIds.push(id));
 for(const id of ['tcgEra','tcgSet','tcgCardNumber','tcgLanguage','gradingCompany','gradingScore','deckLeader','deckCardCount','deckList'])assert.ok(resetIds.includes(id),id);
 for(const id of ['listingIncludedQuantity','listingQuantityUnit','listingContentsList','listingType','category'])assert.ok(!resetIds.includes(id),id);
 assert.equal(new Set(resetIds).size,resetIds.length,'no duplicate resets');
});

test('card-game change calls the identity reset in the staging editor',()=>{
 assert.match(stagingSource,/if\(id==='tcgGame'\)\{[\s\S]*?if\(previous&&previous!==next\)\{[\s\S]*?listingEditorClearGameIdentity\(field=>set\(field,''\)\)/);
});
