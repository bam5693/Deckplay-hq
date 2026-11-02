'use strict';
// Scoped integration regression: source-backed seller edit prose, no network or DB.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const source=readFileSync(join(__dirname,'../../listing-editor-classification.js'),'utf8');
const start=source.indexOf('function latestEditorClassification(description){');
const end=source.indexOf('function listingEditorLatestDeckList(description){',start);
assert.ok(start>=0&&end>start,'real seller classification helpers exist');
const {visible,preserve,latest}=new Function(source.slice(start,end)+
 'return {visible:listingEditorVisibleDescription,preserve:listingEditorPreserveDescription,latest:latestEditorClassification};')();
const oldBlock='[Listing classification]\nSet: Old Release\n[End classification]';
const newBlock='[Listing classification]\nSet: Current Release\n[End classification]';
const original=oldBlock+'\n\n'+newBlock+'\n\nSeller notes';
test('Tanner: reopening after repeated edits shows only seller notes, not old generated classification',()=>{
 assert.equal(visible(original),'Seller notes');
 assert.equal(latest(original),'Set: Current Release');
});
test('Jayden: changing prose retains newest classification only, never resurrects stale release',()=>{
 const result=preserve(original,'Updated seller notes');
 assert.equal((result.match(/\[Listing classification\]/g)||[]).length,1);
 assert.match(result,/Set: Current Release/);
 assert.doesNotMatch(result,/Set: Old Release/);
 assert.match(result,/Updated seller notes$/);
});
test('Tanner: unchanged notes do not rewrite an existing listing',()=>{
 assert.equal(preserve(original,'Seller notes'),original);
});
test('Tanner: preserve quantity disclosure and intentional seller notes',()=>{
 const quantity='[Listing contents]\nQuantity: 2\n[End listing contents]';
 const text=quantity+'\n\n'+newBlock+'\n\nSet: personally signed by artist';
 assert.equal(visible(text),'Set: personally signed by artist');
 const edited=preserve(text,'Set: personally signed by artist\nPhotos show both copies');
 assert.match(edited,/^\[Listing contents\]/);
 assert.match(edited,/Set: Current Release/);
 assert.match(edited,/Photos show both copies$/);
});
test('Jayden: old generated sports metadata is not repeated as seller prose',()=>{
 const text=newBlock+'\n\n[Sports Cards]\nSport: Hockey\nBrand: Old Brand\nYear: 1991\nPlayer: Example\n\nSeller note';
 assert.equal(visible(text),'Seller note');
});

test('Tanner: preserve a legacy decklist when newer metadata has no replacement',()=>{
 const legacy='[Complete Deck]\nDeck: Red Leader\nCards: 3\n\nFull decklist:\n2x Test Card A\n1x Test Card B\n\n[Card Condition]\nNear Mint';
 const record=legacy+'\n\n'+newBlock+'\n\nSeller packed all cards';
 const notes=visible(record);
 assert.match(notes,/\[Complete Deck\]/);
 assert.match(notes,/2x Test Card A/);
 assert.match(notes,/1x Test Card B/);
 const updated=preserve(record,notes+'\nSleeved together');
 assert.match(updated,/2x Test Card A/);
 assert.match(updated,/1x Test Card B/);
 assert.match(updated,/Set: Current Release/);
 assert.match(updated,/Sleeved together/);
});
test('Jayden: suppress an old generated decklist only when current classification supplies its replacement',()=>{
 const oldDeck='[Complete Deck]\nDeck: Old leader\nCards: 2\n\nFull decklist:\n2x Old Card\n\n[Card Condition]\nNear Mint';
 const current='[Listing classification]\nDeck: Current leader\nCards: 2\nFull decklist:\n2x Current Card\n[End classification]';
 const record=oldDeck+'\n\n'+current+'\n\nSleeved by seller';
 const notes=visible(record);
 assert.doesNotMatch(notes,/Old Card/);
 assert.equal(notes,'Sleeved by seller');
 const updated=preserve(record,'Sleeved by seller; binder included');
 assert.match(updated,/2x Current Card/);
 assert.doesNotMatch(updated,/Old Card/);
 assert.match(updated,/binder included/);
});
