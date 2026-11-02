'use strict';
// Focused buyer discovery regression for O-Pee-Chee / OPC aliases.
// Runs against the actual integration index.html, with no staging or account writes.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');
const source=readFileSync(join(__dirname,'../../index.html'),'utf8');
function extract(name){
 const lines=source.split('\n');
 const start=lines.findIndex(line=>line.startsWith('function '+name+'('));
 assert.ok(start>=0,name+' must exist');
 const end=lines[start].endsWith('}')?start:lines.findIndex((line,i)=>i>start&&line==='}');
 assert.ok(end>=start,name+' must end');
 return runInNewContext('('+lines.slice(start,end+1).join('\n')+')');
}
const search=extract('marketplaceSearchText');
const detail=extract('sportsListingDetail');
const currentDescription=extract('marketplaceCurrentSearchDescription');
const hockey={rawCategory:'trading_cards',game:'sports_cards',description:
 '[Sports Cards]\nSport: Hockey\nBrand: Fleer\nYear: 1981\n'
 +'[Listing classification]\nSport: Hockey\nSports brand: O-Pee-Chee\n'
 +'Year: 1983-84\nPlayer: Wayne Gretzky\n[End classification]'};
test('Tanner: OPC shorthand finds current O-Pee-Chee buyer listing, not stale Fleer',()=>{
 const buyerText=search(currentDescription(hockey.description));
 assert.ok(buyerText.includes(search('OPC')));
 assert.ok(!buyerText.includes(search('Fleer')));
 assert.equal(detail(hockey,'Brand'),'o-pee-chee');
});
test('Tanner: sports brand filter matches both directions, latest edit wins',()=>{
 const matches=input=>search(detail(hockey,'Brand')).includes(search(input.trim()));
 assert.ok(matches('OPC'));
 assert.ok(matches('O Pee Chee'));
 assert.ok(matches('o-pee-chee'));
 assert.ok(!matches('Fleer'));
 const cleared={...hockey,description:hockey.description.replace('Sports brand: O-Pee-Chee','Sports brand: ')};
 assert.equal(detail(cleared,'Brand'),'');
 assert.equal(search(detail(cleared,'Brand')).includes(search('OPC')),false);
 assert.ok(source.includes('marketplaceSearchText(detail(item,"Brand")).includes(brand)'));
 assert.ok(source.includes('brand=marketplaceSearchText((document.getElementById("marketSportsBrand")'));
});
test('Jayden: card codes and unrelated sports brands retain their identity',()=>{
 for(const [left,right] of [['O-Pee-Chee','OPC'],['O Pee Chee','opc'],['O-Pee-Chee Premier','OPC Premier']])
  assert.equal(search(left),search(right));
 assert.notEqual(search('OP17-093'),search('OPC'));
 assert.notEqual(search('OP-17'),search('OPC'));
 for(const brand of ['Parkhurst','Leaf','Pro Set','Pacific','Press Pass','Panini'])
  assert.equal(search(brand),brand.toLowerCase());
});

test('Jayden: One Piece release-code aliases find exact edited buyer listings without colliding with OPC',()=>{
 const cases=[['OP17','OP-17'],['OP17-093','OP-17-093'],['EB05','EB-05'],['ST31','ST-31'],['PRB02','PRB-02'],['OP 17','OP-17']];
 for(const [typed,saved] of cases){
  assert.equal(search(typed),search(saved),typed+' must match '+saved);
  assert.ok(search('One Piece '+saved+' parallel').includes(search(typed)));
 }
 const corrected='Set: OP-16\\n[Listing classification]\\nSet: OP-17\\nCard number: OP-17-093\\n[End classification]';
 const current=search(currentDescription(corrected));
 assert.ok(current.includes(search('OP17-093')));
 assert.ok(!current.includes(search('OP16')),'superseded set must not match');
 assert.notEqual(search('OP17'),search('OP18'));
 assert.equal(search('PS-5'),'ps-5','unrelated product codes remain unchanged');
 assert.equal(search('OPC'),search('O-Pee-Chee'),'hockey alias must survive');
 assert.notEqual(search('OPC'),search('OP17'),'OPC must not collide with One Piece codes');
});

test('Jayden: release codes do not match neighboring releases or embedded identifiers',()=>{
 const matches=extract('marketplaceSearchTermMatches');
 const cases=[
  ['OP17','OP-17-093',true],
  ['OP17','OP170',false],
  ['OP17','SHOP17',false],
  ['OP17-093','OP17-0930',false],
  ['OP17-093','OP17-093a',false],
  ['EB05','EB050',false],
  ['ST31','ST310',false],
  ['PRB02','PRB020',false],
  ['OP17','OP18',false],
  ['OPC','O-Pee-Chee',true],
  ['Fleer','Fleer',true],
 ];
 for(const [typed,listing,expected] of cases)
  assert.equal(matches(search(listing),search(typed)),expected,typed+' vs '+listing);
 assert.ok(source.includes('terms.every(term=>marketplaceSearchTermMatches(marketplaceSearchText('),
  'marketplace buyer search must use token-aware matching');
});
