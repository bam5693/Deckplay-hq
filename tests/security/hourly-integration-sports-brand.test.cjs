'use strict';
// PR #39 integration: exact sports brand and product-line create -> buyer readback.
// Local source execution only; no auth, staging writes, or physical Android claim.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');
const source=readFileSync(join(__dirname,'../../index.html'),'utf8');
const lines=source.split('\n');
function extract(name,context={}){
 const start=lines.findIndex(line=>line.startsWith('function '+name+'('));
 assert.ok(start>=0,name+' missing');
 const end=lines[start].endsWith('}')?start:lines.findIndex((line,i)=>i>start&&line==='}');
 assert.ok(end>=start,name+' has no end');
 return runInNewContext('('+lines.slice(start,end+1).join('\n')+')',context);
}
function fields(){
 const ids=['category','tcgGame','sportsBrandWrap','sportsSport','sportsBrand','sportsYear','sportsPlayer','sportsProductLine','sportsBrandCustom','sportsBrandCustomWrap'];
 const all=Object.fromEntries(ids.map(id=>[id,{value:'',hidden:false,disabled:false,required:false,events:{},addEventListener(type,fn){this.events[type]=fn}}]));
 return {all,document:{getElementById:id=>{assert.ok(all[id],'unknown '+id);return all[id]}}};
}
const brand=extract('listingSportsBrandValue');
test('Tanner: exact unlisted brand and line are selectable without losing known hockey brands',()=>{
 assert.match(source,/<div id="sportsBrandCustomWrap" hidden>/);
 assert.match(source,/<input id="sportsProductLine" maxlength="100"/);
 for(const known of ['O-Pee-Chee','Parkhurst','Leaf','Pro Set','Pacific','Press Pass'])
  assert.ok(source.includes('<option value="'+known+'">'+known+'</option>'),known);
 assert.equal(brand('Other / Unknown','Wild Card'),'Wild Card');
 assert.equal(brand('O-Pee-Chee','Ignored'),'O-Pee-Chee');
 assert.equal(brand('Other / Unknown',''),'');
});
test('Tanner: switching brand clears stale product line; draft replay does not erase it',()=>{
 const {all,document}=fields();
 const sync=extract('syncSportsBrandCustom',{document});
 const context={document,syncSportsBrandCustom:sync,applyingListingDraft:false};
 const event=lines.find(line=>line.startsWith('document.getElementById("sportsBrand").addEventListener("change"'));
 assert.ok(event);
 runInNewContext(event,context);
 all.sportsBrand.value='Other / Unknown';all.sportsProductLine.value='Prizm';
 all.sportsBrand.events.change();
 assert.equal(all.sportsProductLine.value,'');
 assert.equal(all.sportsBrandCustomWrap.hidden,false);
 assert.equal(all.sportsBrandCustom.disabled,false);
 all.sportsProductLine.value='Crown Royale';
 context.applyingListingDraft=true;
 all.sportsBrand.events.change();
 assert.equal(all.sportsProductLine.value,'Crown Royale');
 context.applyingListingDraft=false;
 all.sportsBrand.value='O-Pee-Chee';all.sportsBrandCustom.value='Wild Card';
 all.sportsBrand.events.change();
 assert.equal(all.sportsBrandCustomWrap.hidden,true);
 assert.equal(all.sportsBrandCustom.disabled,true);
 assert.equal(all.sportsBrandCustom.value,'');
});
test('Jayden: leaving sports category removes hidden stale custom fields',()=>{
 const {all,document}=fields();
 const sync=extract('syncSportsBrandCustom',{document});
 const toggle=extract('toggleSportsBrand',{document,syncSportsBrandCustom:sync});
 all.category.value='trading_cards';all.tcgGame.value='sports_cards';
 all.sportsBrand.value='Other / Unknown';all.sportsBrandCustom.value='Wild Card';all.sportsProductLine.value='Platinum';
 toggle();assert.equal(all.sportsBrandWrap.hidden,false);
 all.tcgGame.value='one_piece';toggle();
 assert.equal(all.sportsBrandWrap.hidden,true);
 assert.equal(all.sportsBrand.value,'');
 assert.equal(all.sportsBrandCustom.value,'');
 assert.equal(all.sportsProductLine.value,'');
});
test('Tanner and Jayden: published exact brand/line appear in buyer details and search',()=>{
 const {all,document}=fields();
 all.category.value='trading_cards';all.tcgGame.value='sports_cards';
 all.sportsSport.value='Hockey';all.sportsBrand.value='Other / Unknown';
 all.sportsBrandCustom.value='Wild Card';all.sportsProductLine.value='Platinum';
 all.sportsYear.value='1991';all.sportsPlayer.value='Wayne Gretzky';
 const detailLine=lines.find(line=>line.trimStart().startsWith('const sportsBrandDetails='));
 assert.ok(detailLine,'publish sports block missing');
 const published=runInNewContext('(()=>{const sportsBrand=listingSportsBrandValue(document.getElementById("sportsBrand").value,document.getElementById("sportsBrandCustom").value);'+detailLine+';return sportsBrandDetails})()',{document,listingSportsBrandValue:brand});
 assert.match(published,/Brand: Wild Card/);
 assert.match(published,/Product line: Platinum/);
 assert.doesNotMatch(published,/Other \/ Unknown/);
 const item={rawCategory:'trading_cards',game:'sports_cards',description:published};
 const escapeHtml=value=>String(value).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
 const buyer=extract('listingBuyerSpecifics',{escapeHtml})(item);
 assert.ok(buyer.includes('Wild Card')&&buyer.includes('Platinum'));
 assert.equal(extract('sportsListingDetail')(item,'Brand'),'wild card');
 const search=extract('marketplaceCurrentSearchDescription')(published);
 assert.ok(search.includes('Wild Card')&&search.includes('Platinum'));
});
