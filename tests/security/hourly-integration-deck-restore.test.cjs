'use strict';
// Focused PR #39 integration: restore the latest edited decklist without
// silently losing card groups. Source-only; no signed staging or Android claim.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');
const source=readFileSync(join(__dirname,'../../listing-editor-classification.js'),'utf8');
const start=source.indexOf('function latestEditorClassification(');
const end=source.indexOf('/* Independent editor controls',start);
assert.ok(start>=0&&end>start,'integrated Trunk 1 helpers are present');
const restore=runInNewContext(source.slice(start,end)+'\nlistingEditorLatestDeckList');
assert.match(source,/set\('deckList',listingEditorLatestDeckList\(description\)\)/);

test('Tanner: reopening a corrected deck restores the latest list, not superseded cards',()=>{
 const description='[Listing classification]\nFull decklist:\n4x OLD\n[End classification]\n[Listing classification]\nFull decklist:\n4x NEW\n2x SECOND\n[End classification]';
 assert.equal(restore(description),'4x NEW\n2x SECOND');
});
test('Jayden: blank lines separating card groups survive seller reentry',()=>{
 const description='[Listing classification]\nFull decklist:\n4x OP16-097 Yamato\n\n4x OP16-081 Otama\n[End classification]';
 assert.equal(restore(description),'4x OP16-097 Yamato\n\n4x OP16-081 Otama');
});
test('Tanner: latest CRLF classification is authoritative',()=>{
 const description='[Listing classification]\r\nFull decklist:\r\n4x OLD\r\n[End classification]\r\n[Listing classification]\r\nFull decklist:\r\n4x NEW\r\n[End classification]';
 assert.equal(restore(description),'4x NEW');
});
test('Legacy decklist stops at generated condition block; empty remains empty',()=>{
 assert.equal(restore('Full decklist:\n4x A\n\n[Card Condition]\nNear Mint'),'4x A');
 assert.equal(restore('Seller notes only'),'');
});
