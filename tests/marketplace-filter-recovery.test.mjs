import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const html=fs.readFileSync('index.html','utf8');
function between(a,b){const i=html.indexOf(a),j=html.indexOf(b,i);assert.ok(i>=0&&j>i);return html.slice(i,j)}
const search=between('function marketplaceSearchText','function marketplaceCurrentSearchDescription');
test('exact set/card identifiers with whitespace and accents',()=>{
 const c=vm.createContext({});vm.runInContext(search,c);const norm=vm.runInContext('marketplaceSearchText',c),match=vm.runInContext('marketplaceSearchTermMatches',c);
 assert.equal(norm('OP - 17 – 093'),'op17-093');assert.equal(norm('Pokémon'),'pokemon');assert.equal(norm('O-Pee-Chee'),'opeechee');
 assert.equal(match('op17-093',norm('OP-17')),true);assert.equal(match('op170-093','op17'),false);assert.equal(match('shop17','op17'),false);assert.equal(match('op17-0930','op17-093'),false);
});
test('leaving sports resets hidden sports controls, unrelated category controls remain progressive',()=>{
 const map=new Map();const doc={getElementById(id){if(!map.has(id))map.set(id,{value:'old',hidden:false});return map.get(id)}};
 const c=vm.createContext({document:doc,cat:'Collectibles',game:'All'});vm.runInContext(between('function syncCollectibleFilter(){','document.getElementById("marketCategory").addEventListener'),c);vm.runInContext('syncCollectibleFilter()',c);
 assert.equal(map.get('marketSportsBranch').hidden,true);for(const id of ['marketSport','marketSportsBrand','marketSportsYear','marketSportsPlayer'])assert.equal(map.get(id).value,'');
 assert.equal(map.get('marketCollectibleWrap').hidden,false);assert.equal(map.get('marketPlatform').value,'All');assert.equal(map.get('marketHardwareType').value,'All');
});
