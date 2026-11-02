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
