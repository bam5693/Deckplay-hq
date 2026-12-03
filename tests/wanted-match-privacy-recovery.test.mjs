import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const html=fs.readFileSync('index.html','utf8');
function part(a,b){const i=html.indexOf(a),j=html.indexOf(b,i);assert.ok(i>=0&&j>i);return html.slice(i,j)}
test('fresh Wanted block lookup filters exact matching sellers, not only old global set',()=>{
 const c=vm.createContext({items:[{id:'one',sellerId:'blocked',c:'Trading Cards',game:'onepiece',p:5,description:'A'},{id:'two',sellerId:'ok',c:'Trading Cards',game:'onepiece',p:5,description:'A'}],blockedCollectorIds:new Set(),wantedMetadata:()=>({cardNumber:'OP17-093'}),wantedListingField:()=> 'OP17-093'});
 vm.runInContext(part('function exactWantedMatches','let wantedPublishVersion'),c);const out=vm.runInContext('exactWantedMatches',c)({game:'onepiece',user_id:'buyer'},new Set(['blocked']));
 assert.equal(out.length,1);assert.equal(out[0].id,'two');
});
