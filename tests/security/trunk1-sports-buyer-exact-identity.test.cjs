'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const html=fs.readFileSync(require('node:path').join(__dirname,'../../index.html'),'utf8');
const start=html.indexOf('function listingBuyerSpecifics(item){');
const end=html.indexOf('\nfunction showDetails(item){',start);
assert.ok(start>=0&&end>start,'buyer details function exists');
const escapeHtml=x=>String(x).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const render=vm.runInNewContext(html.slice(start,end)+'\nlistingBuyerSpecifics;', {escapeHtml});
const sports=description=>({rawCategory:'trading_cards',game:'sports_cards',description});
test('vintage sports card exposes exact number, variant, printing, language, rarity and set alongside brand',()=>{
 const output=render(sports('[Sports Cards]\nSport: Hockey\nBrand: O-Pee-Chee\nYear: 1984\nPlayer: Wayne Gretzky\nProduct line: Premier\n\n[Card Condition]\nNear Mint\n\nSet: 1984 O-Pee-Chee\nCard number: 42\nVariant: Blue Parallel\nEdition / printing: First Edition\nLanguage: English\nRarity: Rare\nGrader: PSA\nGrade: 9\nCertification: 12345678'));
 for(const field of ['Sport:','Brand:','Product line:','Year:','Player:','Set:','Card number:','Variant:','Edition / printing:','Language:','Rarity:','Grader:','Grade:','Certification:'])assert.ok(output.includes('>'+field+'</dt>'),field+' missing');
 assert.match(output,/O-Pee-Chee/);assert.match(output,/Blue Parallel/);
});
test('latest seller edit wins without leaking stale vintage fields',()=>{
 const output=render(sports('[Sports Cards]\nSport: Hockey\nBrand: O-Pee-Chee\nCard number: 42\nVariant: Blue Parallel\n\n[Listing classification]\nSport: Football\nSports brand: Panini\nYear: 2024\nPlayer: Lamar Jackson\nCard number: 7\nVariant: Silver Prizm\nEdition \/ printing: Prizm\n[End classification]'));
 assert.match(output,/Silver Prizm/);assert.match(output,/Panini/);assert.doesNotMatch(output,/O-Pee-Chee|Blue Parallel|>42</);
});
test('non-sports TCG set and card number remain unchanged',()=>{
 const output=render({rawCategory:'trading_cards',game:'pokemon',description:'Set: Base Set\nCard number: 4/102\nVariant: Holo'});
 assert.match(output,/Base Set/);assert.match(output,/4\/102/);assert.match(output,/Holo/);
});
test('malicious seller metadata is escaped and unknown set not advertised as exact',()=>{
 const output=render(sports('Sport: Hockey\nSet: Other / unknown\nCard number: <img src=x onerror=alert(1)>'));
 assert.doesNotMatch(output,/<img/);assert.match(output,/&lt;img/);assert.doesNotMatch(output,/>Other \/ unknown</);
});
