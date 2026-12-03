import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const html=fs.readFileSync('index.html','utf8');
function part(a,b){const i=html.indexOf(a),j=html.indexOf(b,i);assert.ok(i>=0&&j>i);return html.slice(i,j)}
const searchCode=part('function marketplaceSearchText','// Keep active filters visible');
test('seller search indexes latest classification and normalizes exact card identifiers',()=>{
 const c=vm.createContext({});vm.runInContext(searchCode+part('function inventoryListingSearchText','function renderProfileCards'),c);
 const norm=vm.runInContext('inventoryListingSearchText',c);
 const text=norm({title:'Pokémon Card',tcg_game:'pokemon',description:'[Listing classification]\nSet: OP-16\n[End classification]\n[Listing classification]\nSet: OP-17\nCard number: OP-17-093\n[End classification]'});
 assert.match(text,/pokemon card/);assert.match(text,/op17-093/);assert.doesNotMatch(text,/op16/);
});
test('inventory search combines normalized whole terms with status and category',()=>{
 const cards=[{dataset:{inventorySearch:'pokemon op17-093',inventoryStatus:'active',inventoryCategory:'trading_cards'}},{dataset:{inventorySearch:'pokemon op170-093',inventoryStatus:'active',inventoryCategory:'trading_cards'}},{dataset:{inventorySearch:'pokemon op17-093',inventoryStatus:'reserved',inventoryCategory:'trading_cards'}}];
 const fields={'#inventorySearch':{value:'Pokémon OP-17'},'#inventoryStatus':{value:'active'},'#inventoryCategory':{value:'trading_cards'},'[data-inventory-summary]':{textContent:''}};
 const root={querySelector:s=>fields[s],querySelectorAll:()=>cards};
 const c=vm.createContext({profileInventoryFilter:{},document:{getElementById:()=>root}});vm.runInContext(searchCode+part('function filterProfileInventory','document.getElementById("profilePageContent").addEventListener("input"'),c);vm.runInContext('filterProfileInventory()',c);
 assert.deepEqual(cards.map(x=>x.hidden),[false,true,true]);assert.equal(fields['[data-inventory-summary]'].textContent,'1 of 3 listings shown');
});
test('reserved inventory no longer presents a destructive Delete control',()=>{
 const c=vm.createContext({escapeHtml:String,safeImageUrl:()=>''});vm.runInContext(searchCode+part('function inventoryListingSearchText','function renderProfileInventory'),c);
 const render=vm.runInContext('renderProfileCards',c);
 assert.doesNotMatch(render([{id:'reserved',title:'Card',status:'reserved',price:5}],true),/data-page-delete/);
 assert.match(render([{id:'active',title:'Card',status:'active',price:5}],true),/data-page-delete/);
});
