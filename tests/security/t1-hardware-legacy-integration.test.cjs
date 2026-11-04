'use strict';
// Focused T1.3 hardware publish/edit/buyer metadata regression; no DB writes.
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.join(__dirname,'../..');
const editor=fs.readFileSync(path.join(root,'listing-editor-classification.js'),'utf8');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const fieldStart=editor.indexOf('function listingEditorClassificationField(');
const fieldEnd=editor.indexOf('function latestEditorClassification(',fieldStart);
assert.ok(fieldStart>=0&&fieldEnd>fieldStart,'shared seller edit field parser exists');
assert.match(editor,/const line=label=>listingEditorClassificationField\(description,latest,label\)/,'editor reset uses the legacy-aware parser');
const field=vm.runInNewContext(editor.slice(fieldStart,fieldEnd)+'\nlistingEditorClassificationField;');
const buyerStart=html.indexOf('function listingBuyerSpecifics(item){');
const buyerEnd=html.indexOf('\nfunction showDetails(item){',buyerStart);
assert.ok(buyerStart>=0&&buyerEnd>buyerStart,'buyer details renderer exists');
const escapeHtml=x=>String(x).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const buyer=vm.runInNewContext(html.slice(buyerStart,buyerEnd)+'\nlistingBuyerSpecifics;',{escapeHtml});
const original='[Hardware: Console]\nBrand: Nintendo\nModel: Switch OLED\nStorage/version: 64 GB\n\nIncludes dock and cables.';
const latest='Hardware type: Controller\nBrand: Nintendo\nModel: Pro Controller\nStorage / version: Wireless';
test('legacy console subtype and storage/version survive first edit',()=>{
 assert.equal(field(original,null,'Storage / version'),'64 GB');
 assert.equal(field(original,null,'Brand'),'Nintendo');
 const output=buyer({rawCategory:'consoles',description:original});
 assert.match(output,/Hardware type:<\/dt><dd[^>]*>Console<\/dd>/);
 assert.match(output,/Switch OLED/);
 assert.match(output,/64 GB/);
});
test('latest seller classification overrides original hardware identity',()=>{
 const description=original+'\n\n[Listing classification]\n'+latest+'\n[End classification]';
 assert.equal(field(description,latest,'Storage / version'),'Wireless');
 const output=buyer({rawCategory:'controllers',description});
 assert.match(output,/Controller/);
 assert.match(output,/Pro Controller/);
 assert.match(output,/Wireless/);
 assert.doesNotMatch(output,/Switch OLED|64 GB|>Console<\/dd>/);
});
test('intentionally blank latest storage does not resurrect old console storage',()=>{
 const updated='Hardware type: Controller\nBrand: Nintendo\nModel: Pro Controller';
 assert.equal(field(original,updated,'Storage / version'),'');
 const output=buyer({rawCategory:'controllers',description:original+'\n\n[Listing classification]\n'+updated+'\n[End classification]'});
 assert.doesNotMatch(output,/Storage \/ version:|64 GB/);
});
test('hardware details stay escaped and do not appear as game-card help',()=>{
 const malicious='[Hardware: Console]\nBrand: <img src=x onerror=alert(1)>\nModel: Switch OLED\nStorage/version: 64 GB';
 const output=buyer({rawCategory:'consoles',description:malicious});
 assert.doesNotMatch(output,/<img/);
 assert.match(output,/&lt;img/);
 assert.equal(buyer({rawCategory:'video_games',description:malicious}),'');
});
