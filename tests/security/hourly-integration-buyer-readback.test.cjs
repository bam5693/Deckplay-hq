'use strict';
// Focused integration regression for latest seller edits in buyer filters/details.
// Local source execution only; no signed staging or mobile acceptance.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');
const source=readFileSync(join(__dirname,'../../index.html'),'utf8');
function extract(name){
 const match=source.match(new RegExp('function '+name+'\\([^]*?\\n\\}'));
 assert.ok(match,name+' must exist on integration source');
 return match[0];
}
const escapeHtml=value=>String(value).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const get=(name,context={})=>runInNewContext('('+extract(name)+')',context);
const sports=get('sportsListingDetail');
const specifics=get('listingBuyerSpecifics',{escapeHtml});
const currentSearch=get('marketplaceCurrentSearchDescription');
const currentPlatform=get('marketplaceCurrentPlatform');
const hockey='Sports brand: Fleer\nYear: 1981\nSeller note: carefully packed\n[Listing classification]\nSport: Hockey\nSports brand: Fleer\nYear: 1981\nPlayer: Wayne Gretzky\n[End classification]\n[Listing classification]\nSport: Hockey\nSports brand: O-Pee-Chee\nYear: 1983-84\nPlayer: Wayne Gretzky\n[End classification]';
const item={rawCategory:'trading_cards',game:'sports_cards',description:hockey};
test('Tanner: latest hockey brand and year drive buyer filters',()=>{
 assert.equal(sports(item,'Brand'),'o-pee-chee');
 assert.equal(sports(item,'Year'),'1983-84');
 const cleared={...item,description:hockey.replace('Sports brand: O-Pee-Chee','Sports brand: ')};
 assert.equal(sports(cleared,'Brand'),'');
});
test('Tanner: buyer details and search show current OPC identity, retain notes',()=>{
 const details=specifics(item),search=currentSearch(hockey);
 assert.ok(details.includes('O-Pee-Chee')&&details.includes('1983-84'));
 assert.ok(!details.includes('Fleer')&&!details.includes('1981'));
 assert.ok(search.includes('O-Pee-Chee')&&!search.includes('Fleer')&&!search.includes('1981'));
 assert.ok(search.includes('Seller note: carefully packed'));
});
test('Jayden: corrected Pokemon set/printing replace stale buyer metadata',()=>{
 const description='Set: Base Set\n[Listing classification]\nSet: Base Set\nCard number: 4/102\n[End classification]\n[Listing classification]\nSet: 151\nCard number: 199/165\n[End classification]';
 const details=specifics({rawCategory:'trading_cards',game:'pokemon',description});
 assert.ok(details.includes('151')&&details.includes('199/165'));
 assert.ok(!details.includes('Base Set')&&!details.includes('4/102'));
 assert.ok(!currentSearch(description).includes('Base Set'));
});
test('Jayden: corrected game platform wins, including intentionally cleared value',()=>{
 const description='Platform: PlayStation 4\n[Listing classification]\nPlatform: Nintendo Switch 2\n[End classification]';
 assert.equal(currentPlatform(description),'Nintendo Switch 2');
 assert.ok(!currentSearch(description).includes('PlayStation 4'));
 assert.equal(currentPlatform(description.replace('Platform: Nintendo Switch 2','Platform: ')),'');
});
test('Tanner and Jayden: legacy CRLF card condition remains visible to buyers',()=>{
 const legacy='Seller note: packed carefully\r\n[Card Condition]\r\nLightly Played\r\nSet: Base Set';
 const result=specifics({rawCategory:'trading_cards',game:'pokemon',description:legacy});
 assert.ok(result.includes('Card condition:</dt><dd')&&result.includes('Lightly Played'));
 assert.ok(result.includes('Base Set')&&result.includes('Seller-provided item details'));
 const sportsLegacy='[Card Condition]\r\nVery Good\r\nSport: Hockey\r\nSports brand: O-Pee-Chee';
 const hockeyDetails=specifics({rawCategory:'trading_cards',game:'sports_cards',description:sportsLegacy});
 assert.ok(hockeyDetails.includes('Very Good')&&hockeyDetails.includes('O-Pee-Chee'));
 const latest=legacy+'\r\n[Listing classification]\r\nCard condition: Near Mint\r\nSet: 151\r\n[End classification]';
 const updated=specifics({rawCategory:'trading_cards',game:'pokemon',description:latest});
 assert.ok(updated.includes('Near Mint')&&updated.includes('151'));
 assert.ok(!updated.includes('Lightly Played')&&!updated.includes('Base Set'));
});

test('Legacy descriptions and buyer wiring remain compatible',()=>{
 assert.equal(currentSearch('Seller notes only'),'Seller notes only');
 assert.equal(currentPlatform('Platform: Nintendo 64'),'Nintendo 64');
 assert.ok(source.includes('marketplaceCurrentSearchDescription(item.description)'));
 assert.ok(source.includes('platform:marketplaceCurrentPlatform(row.description)'));
 assert.ok(source.includes('function readableListingDescription(value){return marketplaceCurrentSearchDescription(value)'));
});

test('Tanner: CRLF buyer listing contents and current sports identity render without raw markers',()=>{
 const sourceLine=source.match(/^function readableListingDescription\(value\)\{[^\n]+\}$/m)?.[0];
 assert.ok(sourceLine,'buyer readable description must exist');
 const readable=runInNewContext('('+sourceLine+')',{marketplaceCurrentSearchDescription:currentSearch});
 const description='Seller note: carefully packed\r\n[Listing contents]\r\nQty: 4\r\n[End listing contents]\r\n[Listing classification]\r\nSports brand: Fleer\r\n[End classification]\r\n[Listing classification]\r\nSports brand: O-Pee-Chee\r\nYear: 1983-84\r\n[End classification]';
 const displayed=readable(description);
 assert.ok(displayed.includes('Included items\nQty: 4'));
 assert.ok(displayed.includes('Item details\nSports brand: O-Pee-Chee'));
 assert.ok(displayed.includes('Year: 1983-84'));
 assert.ok(displayed.includes('Seller note: carefully packed'));
 assert.ok(!displayed.includes('Fleer'));
 assert.ok(!displayed.includes('\r'));
 assert.doesNotMatch(displayed,/\[(?:Listing classification|End classification|Listing contents|End listing contents)\]/);
 assert.equal(readable('Seller notes only'),'Seller notes only');
});

test('Tanner and Jayden: superseded generated type headings never leak into buyer details',()=>{
 const readable=runInNewContext('('+source.match(/^function readableListingDescription\(value\)\{[^\n]+\}$/m)[0]+')',{marketplaceCurrentSearchDescription:currentSearch});
 const hockey=['Seller note: packed carefully','[Sports Cards]','Sport: Hockey','Brand: Fleer','Year: 1981','Player: Gretzky','[Graded Card]','Grader: PSA','Grade: 8','[Listing classification]','Sport: Hockey','Sports brand: O-Pee-Chee','Year: 1983-84','[End classification]'].join('\r\n');
 const displayed=readable(hockey);
 assert.ok(!displayed.includes('[Sports Cards]')&&!displayed.includes('[Graded Card]'));
 assert.ok(!displayed.includes('Fleer')&&!displayed.includes('1981'));
 assert.ok(displayed.includes('O-Pee-Chee')&&displayed.includes('1983-84'));
 assert.ok(displayed.includes('Seller note: packed carefully'));
 const game=['Seller note: tested','[Video Game]','Platform: PlayStation 4','[Listing classification]','Platform: Nintendo Switch 2','[End classification]'].join('\n');
 const updatedGame=readable(game);
 assert.ok(!updatedGame.includes('[Video Game]')&&!updatedGame.includes('PlayStation 4'));
 assert.ok(updatedGame.includes('Nintendo Switch 2')&&updatedGame.includes('Seller note: tested'));
 const hardware=['[Hardware: Controller]','Brand: Old brand','[Listing classification]','Hardware type: Controller','Brand: Current brand','[End classification]'].join('\n');
 assert.ok(!readable(hardware).includes('[Hardware: Controller]'));
 assert.equal(currentSearch('Unedited seller notes\n[Video Game]'),'Unedited seller notes\n[Video Game]');
});

test('Tanner: combined PR25 and PR30 sports brands survive seller selection and buyer readback',()=>{
 const options=source.match(/<select id="sportsBrand">([\s\S]*?)<\/select>/)?.[1]||'';
 for(const brand of ['O-Pee-Chee','Parkhurst','Leaf','Pro Set','Pacific','Press Pass']){
  assert.ok(options.includes('<option value="'+brand+'">'+brand+'</option>'),brand+' is a real seller choice');
  const legacy={rawCategory:'trading_cards',game:'sports_cards',description:'[Sports Cards]\nSport: Hockey\nBrand: '+brand+'\nYear: 1983-84\nPlayer: Wayne Gretzky'};
  assert.equal(sports(legacy,'Brand'),brand.toLowerCase());
  const revised={...legacy,description:legacy.description+'\n[Listing classification]\nSport: Hockey\nSports brand: '+brand+'\nYear: 1983-84\n[End classification]'};
  assert.equal(sports(revised,'Brand'),brand.toLowerCase());
  assert.ok(specifics(revised).includes(brand));
 }
 assert.ok(options.includes('<option value="Other / Unknown">Other / Unknown</option>'),'unlisted brand fallback stays');
});


test('Tanner: sports card buyer details expose seller-provided six exact identity fields',()=>{
 const description='Seller note: collector packed.\n[Listing classification]\nSport: Hockey\nSports brand: O-Pee-Chee\nSet: 1983-84 O-Pee-Chee\nCard number: 29\nVariant: Blue back\nEdition / printing: Canadian printing\nLanguage: French\nRarity: Short print\n[End classification]';
 const rendered=specifics({rawCategory:'trading_cards',game:'sports_cards',description});
 for(const [name,value] of [['Set','1983-84 O-Pee-Chee'],['Card number','29'],['Variant','Blue back'],['Edition / printing','Canadian printing'],['Language','French'],['Rarity','Short print']]){
  assert.ok(rendered.includes(name+':</dt>'),name+' label');
  assert.ok(rendered.includes(value),value+' seller disclosure');
 }
 const corrected=description+'\n[Listing classification]\nSport: Football\nSports brand: Panini\nSet: 2025 Prizm\nCard number: 100\nVariant: Silver\nEdition / printing: Retail\nLanguage: English\nRarity: Common\n[End classification]';
 const latest=specifics({rawCategory:'trading_cards',game:'sports_cards',description:corrected});
 for(const value of ['2025 Prizm','100','Silver','Retail','English','Common'])assert.ok(latest.includes(value));
 for(const stale of ['1983-84 O-Pee-Chee','Canadian printing','Blue back','Short print'])assert.ok(!latest.includes(stale));
});

test('Jayden: metadata-only edit preserves a legacy complete decklist in buyer search and detail',()=>{
 const old='[Complete Deck]\nDeck: Red Leader\nCards: 3\n\nFull decklist:\n2x Test Card A\n1x Test Card B\n\n[Card Condition]\nNear Mint';
 const description=old+'\n\n[Listing classification]\nSet: Current Release\n[End classification]\n\nSeller packed all cards';
 const readable=runInNewContext('('+source.match(/^function readableListingDescription\(value\)\{[^\n]+\}$/m)[0]+')',{marketplaceCurrentSearchDescription:currentSearch});
 for(const value of [currentSearch(description),readable(description)]){
  assert.match(value,/2x Test Card A/);
  assert.match(value,/1x Test Card B/);
  assert.match(value,/Seller packed all cards/);
  assert.match(value,/Current Release/);
 }
 const displayed=readable(description);
 assert.match(displayed,/Complete deck/);
 assert.doesNotMatch(displayed,/\[Complete Deck\]/);
 assert.ok(source.includes('escapeHtml(readableListingDescription(item.description||"No description provided."))'),'real buyer details render this path');
});

test('Jayden: an explicit newer full decklist replaces superseded cards in buyer readback',()=>{
 const old='[Complete Deck]\nDeck: Red Leader\nCards: 2\n\nFull decklist:\n2x Old Card\n\n[Card Condition]\nNear Mint';
 const description=old+'\n\n[Listing classification]\nDeck: Blue Leader\nCards: 2\nFull decklist:\n2x New Card\n[End classification]\n\nSleeved by seller';
 const readable=runInNewContext('('+source.match(/^function readableListingDescription\(value\)\{[^\n]+\}$/m)[0]+')',{marketplaceCurrentSearchDescription:currentSearch});
 for(const value of [currentSearch(description),readable(description)]){
  assert.match(value,/2x New Card/);
  assert.doesNotMatch(value,/2x Old Card/);
  assert.match(value,/Sleeved by seller/);
 }
 // An intentional type change is not a metadata-only edit: old deck contents must disappear.
 for(const type of ['Single item / card','Card lot / collection','Sealed box / packs / product']){
  const converted=old+'\n\n[Listing classification]\nListing type: '+type+'\nSet: Current Release\n[End classification]';
  for(const value of [currentSearch(converted),readable(converted)]){
   assert.doesNotMatch(value,/2x Old Card/);
   assert.match(value,/Current Release/);
  }
 }
});
