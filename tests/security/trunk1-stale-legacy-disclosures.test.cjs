// T1.3: stale original generated disclosures must not mislead buyer after edit.
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.resolve(__dirname,'../..');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const editor=fs.readFileSync(path.join(root,'listing-editor-classification.js'),'utf8');
const start=html.indexOf('function marketplaceCurrentSearchDescription(value){');
const end=html.indexOf('// Keep active filters visible on mobile',start);
const editorEnd=editor.indexOf('/* Independent editor controls');
assert.ok(start>=0&&end>start&&editorEnd>0);
const f=vm.runInNewContext(html.slice(start,end)+'\n'+editor.slice(0,editorEnd)+'\n({marketplaceCurrentSearchDescription,listingEditorVisibleDescription,listingEditorPreserveDescription})');
const buyer=f.marketplaceCurrentSearchDescription,seller=f.listingEditorVisibleDescription;
const hardware="[Hardware: Console]\nBrand: Nintendo\nModel: Switch OLED\nStorage/version: 64 GB\n\nOriginal box included.\n\n[Listing classification]\nCategory: Consoles\nListing type: Console\nHardware type: Controller\nBrand: Nintendo\nModel: Pro Controller\nStorage / version: Wireless\n[End classification]";
const sports="[Sports Cards]\nSport: Hockey\nBrand: O-Pee-Chee\nYear: 1984\nPlayer: Wayne Gretzky\n\nMinor corner wear.\n\n[Listing classification]\nCategory: Video Games\nListing type: Game\nPlatform: Nintendo Switch\n[End classification]";
const graded="[Graded Card]\nGrader: PSA\nGrade: 10\nCertification: 12345\n\nGreat binder card.\n\n[Listing classification]\nCategory: Trading Cards\nListing type: Single\nCard condition: Near Mint\n[End classification]";
const lot="[Card Lot / Collection]\n\nA mixed lot.\n\n[Listing classification]\nCategory: Video Games\nListing type: Game\nPlatform: PlayStation 5\n[End classification]";
test('buyer sees latest controller, not old console identity',()=>{assert.ok(!buyer(hardware).includes('[Hardware: Console]'));assert.ok(!buyer(hardware).includes('Switch OLED'));assert.ok(buyer(hardware).includes('Pro Controller'))});
test('seller editor preserves ambiguous hardware prose and seller notes',()=>{assert.ok(seller(hardware).includes('Switch OLED'));assert.ok(seller(hardware).includes('Original box included.'))});
test('hockey to video game does not display obsolete brand header',()=>{assert.ok(!buyer(sports).includes('[Sports Cards]'));assert.ok(!buyer(sports).includes('O-Pee-Chee'));assert.ok(buyer(sports).includes('Nintendo Switch'))});
test('graded to raw does not display obsolete slab header',()=>{assert.ok(!buyer(graded).includes('[Graded Card]'));assert.ok(!buyer(graded).includes('PSA'));assert.ok(buyer(graded).includes('Near Mint'))});
test('lot to game does not retain original lot header',()=>{assert.ok(!buyer(lot).includes('[Card Lot / Collection]'));assert.ok(seller(lot).includes('[Card Lot / Collection]'));assert.ok(buyer(lot).includes('A mixed lot.'))});
test('original unedited listing retains historical disclosure',()=>{assert.ok(buyer('[Hardware: Console]\nBrand: Nintendo').includes('[Hardware: Console]'))});
test('new seller notes persist without obsolete generated block',()=>{const saved=f.listingEditorPreserveDescription(hardware,seller(hardware)+'\nNew condition note.');assert.ok(saved.includes('[Hardware: Console]'));assert.ok(saved.includes('Hardware type: Controller'));assert.ok(saved.includes('Original box included.'));assert.ok(saved.includes('New condition note.'))});
test('seller custom bracketed notes remain',()=>{const text='[Hardware: Fantasy]\nCustom item.\n\n[Listing classification]\nCategory: Other\n[End classification]';assert.ok(buyer(text).includes('[Hardware: Fantasy]'))});

test('seller-authored matching hardware and lot paragraphs survive edit',()=>{
 const note='[Hardware: Console]\\nBrand: Nintendo\\nModel: Switch OLED\\nStorage/version: 64 GB\\n\\n[Card Lot / Collection]\\nMy own comparison.';
 const raw=note+'\\n\\n[Listing classification]\\nCategory: Consoles\\nListing type: Console\\nHardware type: Controller\\nModel: Pro Controller\\n[End classification]';
 assert.ok(seller(raw).includes('[Hardware: Console]'));
 assert.ok(seller(raw).includes('[Card Lot / Collection]'));
 const saved=f.listingEditorPreserveDescription(raw,seller(raw)+'\\nAdded seller note.');
 assert.ok(saved.includes(note));
 assert.ok(saved.includes('Added seller note.'));
 assert.ok(buyer(saved).includes('Pro Controller'));
});
