'use strict';
// T1.3 brand-specific product line regression. Source-level V8/Node checks only;
// not signed staging, independent UX, physical Android, or a live seller→buyer journey.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '../..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const editor = fs.readFileSync(path.join(root, 'listing-editor-classification.js'), 'utf8');

function sourceHelper(source, name, context = {}) {
 const start = source.indexOf('function ' + name + '(');
 assert.ok(start >= 0, 'Missing helper: ' + name);
 const end = source.indexOf('\\n}', start);
 assert.ok(end > start, 'Unterminated helper: ' + name);
 return vm.runInNewContext('(' + source.slice(start, end + 2) + ')', context);
}

function sellerListeners() {
 const fields = {
  sportsBrand: {value: 'Topps'}, sportsBrandCustom: {value: ''},
  sportsProductLine: {value: 'Chrome'}
 };
 const listeners = {};
 const document = {getElementById(id) {
  assert.ok(fields[id], 'Unexpected seller field ' + id);
  return {...fields[id], addEventListener(event, callback) {
   listeners[id + ':' + event] = callback;
  }, set value(next) {fields[id].value = next}, get value() {return fields[id].value}};
 }};
 let syncCalls = 0;
 const source = html.split('\n').filter(line =>
  line.includes('getElementById("sportsBrand").addEventListener("change"') ||
  line.includes('getElementById("sportsBrandCustom").addEventListener("change"')
 ).join('\n');
 assert.equal(source.split('\n').length, 2, 'Both seller brand change listeners must exist');
 vm.runInNewContext(source, {document, syncSportsBrandCustom: () => {syncCalls++}});
 return {fields, listeners, syncCalls: () => syncCalls};
}

function editorChange() {
 const block = editor.match(/  if\(id==='sportsBrand'\)\{[\s\S]*?\n  \}\n  if\(id==='sportsBrandCustom'\)\{[\s\S]*?\n  \}/)?.[0];
 assert.ok(block, 'Editor must clear line on both brand and custom brand changes');
 return vm.runInNewContext('(function(id,get,set,status){' + block + '})');
}

test('Tanner seller: changing Panini to Topps clears stale Prizm, not an unrelated field', () => {
 const {fields, listeners, syncCalls} = sellerListeners();
 assert.equal(fields.sportsProductLine.value, 'Chrome');
 fields.sportsBrand.value = 'Panini';
 listeners['sportsBrand:change']();
 assert.equal(fields.sportsProductLine.value, '');
 assert.equal(syncCalls(), 1);
 fields.sportsProductLine.value = 'Select';
 fields.sportsBrandCustom.value = 'Pacific';
 listeners['sportsBrandCustom:change']();
 assert.equal(fields.sportsProductLine.value, '');
 assert.equal(fields.sportsBrandCustom.value, 'Pacific');
});

test('Tanner editor: known and custom brand switches invalidate old product line', () => {
 const change = editorChange();
 const values = {sportsBrand:'Topps',sportsBrandCustom:'Old custom',sportsProductLine:'Prizm'};
 const get = id => values[id];
 const set = (id,value) => {values[id]=value};
 const status = {textContent:''};
 change('sportsBrand',get,set,status);
 assert.equal(values.sportsProductLine,'');
 assert.equal(values.sportsBrandCustom,'');
 assert.match(status.textContent,/Review the product line/);
 values.sportsBrand='Other / Unknown';
 values.sportsBrandCustom='Pro Set';
 values.sportsProductLine='Platinum';
 change('sportsBrandCustom',get,set,status);
 assert.equal(values.sportsProductLine,'');
 assert.equal(values.sportsBrandCustom,'Pro Set');
 values.sportsProductLine='Chrome';
 change('sportsYear',get,set,status);
 assert.equal(values.sportsProductLine,'Chrome');
});

test('Jayden buyer: latest brand and line are searchable; stale identity is not', () => {
 const buyer = sourceHelper(html,'listingBuyerSpecifics',{escapeHtml:value=>String(value).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')});
 const search = sourceHelper(html,'marketplaceCurrentSearchDescription');
 const sport = sourceHelper(html,'sportsListingDetail');
 const description = '[Sports Cards]\nSport: Football\nBrand: Panini\nYear: 2024\nPlayer: Rookie\nProduct line: Prizm\n[Listing classification]\nSports brand: Topps\nProduct line: Chrome\nYear: 2024\nPlayer: Rookie\n[End classification]';
 const item = {rawCategory:'trading_cards',game:'sports_cards',description};
 const htmlDetail = buyer(item);
 assert.match(htmlDetail,/Chrome/);
 assert.doesNotMatch(htmlDetail,/>Prizm<\/dd>/);
 assert.equal(sport(item,'Product line'),'chrome');
 assert.match(search(description),/Product line: Chrome/);
 assert.doesNotMatch(search(description),/Product line: Prizm/);
});

test('Eight listing types source guard: brand line only applies to sports cards', () => {
 const types = [...(html.match(/<select id="listingType">([\s\S]*?)<\/select>/)?.[1] || '').matchAll(/<option value="([^"]+)"/g)].map(m=>m[1]);
 assert.equal(types.join(','),'single,deck,lot,sealed,game,console,figure,other');
 assert.match(editor,/sports:cards&&get\('tcgGame'\)==='sports_cards'/);
 assert.match(html,/if\(!sports\)\{document\.getElementById\("sportsBrand"\)\.value="";document\.getElementById\("sportsProductLine"\)\.value=""/);
});
