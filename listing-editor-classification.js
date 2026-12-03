/* Integration of Trunk 1's latest-decklist recovery; original worker branch untouched. */
function listingEditorClassificationField(description,latest,label){
 const source=String(latest??description??"");
 const aliases=label==="Storage / version"?["Storage / version","Storage/version"]:[label];
 for(const alias of aliases){
  const match=source.match(new RegExp('(?:^|\\n)'+alias+': ([^\\n]*)'));
  if(match)return match[1];
 }
 return "";
}
function latestEditorClassification(description){
 const edits=[...String(description||"").matchAll(/(?:^|\n)\[Listing classification\]\r?\n([\s\S]*?)\r?\n\[End classification\]/g)];
 return edits.length?edits[edits.length-1][1]:null;
}

// Generated classification belongs in structured controls, not duplicate
// free-text notes after multiple seller edits.
function listingEditorVisibleDescription(description){
 const withoutContents=String(description||"").replace(/\r\n/g,"\n").replace(/^\[Listing contents\]\r?\n[\s\S]*?\r?\n\[End listing contents\]\r?\n*/,"");
 const withoutEdits=withoutContents.replace(/(?:^|\r?\n)\[Listing classification\]\r?\n[\s\S]*?\r?\n\[End classification\](?=\r?\n|$)/g,"\n");
 // A first-time listing may contain these old, app-generated blocks alongside
 // the newer authoritative classification. Never put stale sport/platform or
 // card-condition metadata back into editable seller prose.
 const withoutLegacy=latestEditorClassification(description)===null?withoutEdits:withoutEdits
  // A published deck has an app-generated original list before [Card Condition].
  // On later edits the current classification is authoritative; never put the
  // superseded list back into the seller notes. Keep unmarked seller prose.
  .replace(/(?:^|\n)\[Complete Deck\]\r?\nDeck:[^\n]*\r?\nCards:[^\n]*\r?\n\r?\nFull decklist:\r?\n[\s\S]*?(?=\r?\n\r?\n\[Card Condition\]\r?\n)/g,match=>/(?:^|\n)Full decklist:\s*\n/.test(latestEditorClassification(description)||"")?"\n":match)
  .replace(/(?:^|\n)\[Sports Cards\]\nSport:[^\n]*\nBrand:[^\n]*\nYear:[^\n]*\nPlayer:[^\n]*(?:\nProduct line:[^\n]*)?/g,"\n")
  .replace(/(?:^|\n)\[Video Game\]\nPlatform:[^\n]*/g,"\n")
  // The original seller form put unmarked TCG set/variant lines immediately
  // after [Card Condition]. When a later classification exists, remove only
  // an entire recognizable multi-field generated paragraph. A lone "Set:"
  // line may be the seller's own note and must not be silently discarded.
  .replace(/(^|\n)\[Card Condition\]\n[^\n]*(?:\n\n([^\n]+(?:\n[^\n]+)*))?/g,(match,lead,paragraph)=>{
   const lines=String(paragraph||"").split("\n");
   const generated=lines.length>=2&&lines.every(line=>/^(?:Era|Set|Card number|Variant|Rarity|Edition \/ printing|Language):\s*\S/.test(line));
   return lead+(generated?"":paragraph?"\n\n"+paragraph:"");
  })
  // Grading details were another generated legacy block. The newer
  // classification is authoritative; keep only actual seller prose.
  .replace(/(?:^|\n)\[Graded Card\]\nGrader:[^\n]*\nGrade:[^\n]*(?:\nCertification:[^\n]*)?/g,"\n");
 return withoutLegacy.replace(/^\n+|\n+$/g,"").replace(/\n{3,}/g,"\n\n");
}

// Preserve the current public classification and quantity disclosure when
// editing prose, without reintroducing superseded generated identity blocks.
function listingEditorPreserveDescription(original,edited){
 const raw=String(original||""),notes=String(edited||"");
 if(listingEditorVisibleDescription(raw).trim()===notes.trim())return original;
 const contents=raw.match(/^\[Listing contents\]\r?\n[\s\S]*?\r?\n\[End listing contents\]/)?.[0]||"";
 const latest=latestEditorClassification(raw);
 const classification=latest===null?"":"[Listing classification]\n"+latest+"\n[End classification]";
 return [contents,classification,notes.trim()].filter(Boolean).join("\n\n")||null;
}

function listingEditorLatestDeckList(description){
 const latest=latestEditorClassification(description);
 const source=(latest??String(description||"")).replace(/\r\n?/g,"\n");
 const match=source.match(/(?:^|\n)Full decklist:\n([\s\S]*)/);
 if(!match)return "";
 if(latest!==null){
  // Older edits appended Set/Variant AFTER the decklist, and blank lines
  // inside a decklist are meaningful separators, not an end marker.
  return match[1].replace(/(?:\n(?:Set|Variant):[^\n]*)+\s*$/,"").trim();
 }
 // A published deck can contain blank lines between groups of cards.
 // Stop only at the next app-generated disclosure marker, not the first
 // blank line; otherwise the first edit silently loses later card groups.
 const boundary=match[1].search(/\n\n\[(?:Card Condition|Graded Card)\]\n/);
 if(boundary>=0)return match[1].slice(0,boundary).trim();
 // For malformed/older unmarked descriptions, retain the conservative
 // legacy fallback rather than consuming arbitrary seller-authored prose.
 return match[1].split(/\n\n/)[0].trim();
}

// A saved custom fallback must not override a newly selected exact release.
// "Other" is an editor affordance, never a verified set or card variant.
function listingEditorExactCardChoice(selected,custom){
 const choice=String(selected||'').trim(),override=String(custom||'').trim();
 const placeholder=value=>/^Other(?:\s*\/\s*unknown)?$/i.test(value);
 if(choice&&!placeholder(choice))return choice;
 return override&&!placeholder(override)?override:'';
}
function listingEditorRestoreCatalogChoice(options,saved){
 const value=String(saved||'').trim();
 // Do not resurrect historical placeholder text as a custom exact release.
 if(/^Other(?:\s*\/\s*unknown)?$/i.test(value))return {selected:'',custom:''};
 const known=value&&Array.from(options||[]).some(option=>option.value===value);
 return {selected:known?value:'',custom:known?'':value};
}
// Changing a card game invalidates its deck, card and grading identity,
// but must never erase the seller's actual included-item quantities or contents.
function listingEditorClearGameIdentity(clear){
 for(const field of ['tcgEra','tcgSet','tcgCustomSet','tcgCardNumber','tcgVariant','tcgCustomVariant','tcgRarity','tcgEdition','tcgLanguage','sportsSport','sportsBrand','sportsBrandCustom','sportsProductLine','sportsYear','sportsPlayer','gradingCompany','gradingScore','gradingCert','deckLeader','deckCardCount','deckList'])clear(field);
}
/* Independent editor controls clone the real seller catalog, without touching creation drafts. */
window.createListingEditorClassification=(container,status)=>{
 container.innerHTML='<details><summary>Category, condition and item details</summary><label class="check-row"><input type="checkbox" id="editClassificationEnabled"> Change classification and item details</label><p class="file-help">Review your description when changing category. Your existing disclosures are preserved.</p><fieldset id="editClassificationFields" disabled style="border:0;padding:0;min-width:0;max-width:100%"></fieldset></details>';
 const fields=container.querySelector('fieldset'),enabled=container.querySelector('#editClassificationEnabled'),groups=new Map(),controls=new Map();let busy=false,lastSelectedSport='',lastSelectedGame='',lastSelectedEra='',lastSelectedSet='';
 const definitions=[['listingIncludedQuantity','Quantity included','all'],['listingQuantityUnit','Quantity unit','all'],['listingContentsList','Item-by-item contents','all'],['listingType','Listing type','all'],['category','Category','all'],['tcgGame','Game / series','cards'],['collectibleSubcategory','Collectible type','collectibles'],['gamePlatform','Game platform','games'],['consoleItemType','Hardware type','hardware'],['consoleBrand','Brand','hardware'],['consoleModel','Model','hardware'],['consoleStorage','Storage / version','hardware'],['condition','Condition','general'],['cardCondition','Card condition','cards'],['sportsSport','Sport','sports'],['sportsBrand','Sports card brand','sports'],['sportsBrandCustom','Brand not listed (optional)','sports'],['sportsProductLine','Product line (optional)','sports'],['sportsYear','Card year','sports'],['sportsPlayer','Player or subject','sports'],['gradingCompany','Grading company','graded'],['gradingScore','Grade','graded'],['gradingCert','Certification','graded'],['tcgEra','Era (optional)','cards'],['tcgSet','Set (optional)','cards'],['tcgCustomSet','Custom set','cards'],['tcgCardNumber','Card number','cards'],['tcgVariant','Variant','cards'],['tcgCustomVariant','Custom variant','cards'],['tcgRarity','Rarity','cards'],['tcgEdition','Edition / printing','cards'],['tcgLanguage','Language','cards'],['deckLeader','Deck name / leader','deck'],['deckCardCount','Number of cards','deck'],['deckList','Full decklist','deck']];
 for(const [source,label,group]of definitions){const el=document.getElementById(source).cloneNode(true);el.id='editAttribute_'+source;el.removeAttribute('aria-describedby');el.required=false;el.disabled=false;el.hidden=false;el.value='';const wrap=document.createElement('div'),heading=document.createElement('label');heading.htmlFor=el.id;heading.textContent=label;wrap.append(heading,el);fields.append(wrap);controls.set(source,el);groups.set(source,{wrap,group})}
 const get=id=>controls.get(id).value;
 const set=(id,value)=>{const el=controls.get(id);el.value=value??''};
 const defaults={single:'trading_cards',deck:'trading_cards',lot:'trading_cards',sealed:'trading_cards',game:'video_games',console:'consoles',figure:'collectibles',other:'other'};
 const allowed={trading_cards:['single','deck','lot','sealed'],video_games:['game'],consoles:['console'],controllers:['console'],accessories:['console'],collectibles:['figure'],other:['other']};
 function sets(){deckplayFillOptions(controls.get('tcgEra'),Object.keys(deckplaySets[get('tcgGame')]||{}),'Not specified');deckplayFillOptions(controls.get('tcgSet'),[],'Not specified');deckplayFillOptions(controls.get('tcgVariant'),deckplayVariants[get('tcgGame')]||['Regular','Holo','Foil','Alternate Art','Promo','Other'],'Not specified')}
 function sync(){
  const category=get('category'),cards=category==='trading_cards',sealed=cards&&get('listingType')==='sealed',hardware=['consoles','controllers','accessories'].includes(category);
  const visible={all:true,cards,hardware,collectibles:category==='collectibles',games:category==='video_games',general:!cards,sports:cards&&get('tcgGame')==='sports_cards',graded:cards&&!sealed&&get('cardCondition')==='graded',deck:get('listingType')==='deck'};
  const required=new Set(['category','listingType','tcgGame','collectibleSubcategory','gamePlatform','consoleItemType','consoleBrand','consoleModel','condition','cardCondition','sportsSport','sportsBrand','sportsYear','sportsPlayer','gradingCompany','gradingScore','deckLeader','deckCardCount','deckList']);
  for(const [id,{wrap,group}]of groups){const active=visible[group]&&!(id==='cardCondition'&&sealed);wrap.hidden=!active||(id==='category'&&get('listingType')!=='other')||(id==='sportsBrandCustom'&&get('sportsBrand')!=='Other / Unknown');controls.get(id).disabled=busy||!enabled.checked||!active||(id==='sportsBrandCustom'&&get('sportsBrand')!=='Other / Unknown');controls.get(id).required=enabled.checked&&active&&required.has(id)}
  fields.disabled=busy||!enabled.checked;enabled.disabled=busy;
 }
 fields.addEventListener('change',e=>{
  const id=[...controls].find(([,el])=>el===e.target)?.[0];
  if(id==='listingType'){
   set('category',defaults[get(id)]||'other');
   if(get(id)==='console')set('consoleItemType','Console');
   // Sealed products are not graded singles; never inherit a previous card's slab.
   if(get(id)==='sealed'){
    set('cardCondition','sealed');
    for(const field of ['gradingCompany','gradingScore','gradingCert'])set(field,'');
   }else if(get('cardCondition')==='sealed')set('cardCondition','near_mint');
  }
  // Hardware subtype is the buyer-facing category, not a second seller question.
  if(id==='consoleItemType'&&get('listingType')==='console')set('category',({Console:'consoles',Controller:'controllers',Accessory:'accessories'})[get(id)]||'consoles');
  // The explicit category for an Other listing must not silently turn it into a Single/Game.
   if(id==='category'&&get('listingType')!=='other'&&!allowed[get(id)]?.includes(get('listingType')))set('listingType',allowed[get(id)]?.[0]||'other');
  if(id==='tcgGame'){
   const previous=lastSelectedGame,next=get('tcgGame');lastSelectedGame=next;
   sets();
   if(previous&&previous!==next){
    lastSelectedEra='';lastSelectedSet='';
    // A card from another game must not inherit its old set, printing or slab.
    listingEditorClearGameIdentity(field=>set(field,''));
    lastSelectedSport='';
    status.textContent='Card game changed. Previous deck, set, card number, printing and grading cleared. Review before saving.';
   }
  }
  if(id==='sportsBrand'){
   set('sportsProductLine','');if(get(id)!=='Other / Unknown')set('sportsBrandCustom','');
   status.textContent='Sports brand changed. Review the product line before saving.';
  }
  if(id==='sportsBrandCustom'){
   set('sportsProductLine','');status.textContent='Custom sports brand changed. Review the product line before saving.';
  }
  if(id==='sportsSport'&&get(id)!==lastSelectedSport){
   const previous=lastSelectedSport;lastSelectedSport=get(id);
   if(previous){
    for(const field of ['sportsBrand','sportsBrandCustom','sportsProductLine','sportsYear','sportsPlayer','gradingCompany','gradingScore','gradingCert'])set(field,'');
    status.textContent='Sport changed. Previous brand, line, player, year and grading cleared. Review before saving.';
   }
  }
  // A newly selected release cannot keep another set's number, printing or slab.
  const clearChangedSetIdentity=()=>{
   for(const field of ['tcgCardNumber','tcgVariant','tcgCustomVariant','tcgRarity','tcgEdition','gradingCompany','gradingScore','gradingCert'])set(field,'');
   status.textContent='Set changed. Recheck card number, printing and grading before saving.';
  };
  if(id==='tcgEra'){
   const previous=lastSelectedEra,previousSet=lastSelectedSet,next=get('tcgEra');
   lastSelectedEra=next;lastSelectedSet='';
   deckplayFillOptions(controls.get('tcgSet'),deckplaySets[get('tcgGame')]?.[next]||[],'Not specified');
   set('tcgCustomSet','');
   if((previous&&previous!==next)||(!previous&&previousSet&&next))clearChangedSetIdentity();
  }
  if(id==='tcgSet'){
   const previous=lastSelectedSet,next=get('tcgSet');
   lastSelectedSet=next;
   if(next!=='Other / unknown')set('tcgCustomSet','');
   if(previous&&previous!==next)clearChangedSetIdentity();
  }
  if(id==='tcgCustomSet'){
   const previous=lastSelectedSet,next=get('tcgCustomSet').trim();
   lastSelectedSet=next;
   if(previous&&previous!==next)clearChangedSetIdentity();
  }
  if(id==='tcgVariant'&&get('tcgVariant')!=='Other')set('tcgCustomVariant','');
  if(id==='category'&&['consoles','controllers','accessories'].includes(get(id)))set('consoleItemType',{consoles:'Console',controllers:'Controller',accessories:'Accessory'}[get(id)]);
  sync();
 });enabled.addEventListener('change',sync);
 const strip=listingEditorVisibleDescription;
 function reset(row={}){
  for(const [id,el]of controls){el.value='';if(id==='condition')el.value='used';if(id==='cardCondition')el.value='lightly_played'}
  enabled.checked=false;container.querySelector('details').open=false;busy=false;
  set('category',row.category||'trading_cards');set('listingType',row.product_type||allowed[get('category')]?.[0]||'single');set('tcgGame',row.tcg_game);sets();set('collectibleSubcategory',row.collectible_subcategory);set('condition',row.condition||'used');
  const contents=readListingContents(row.description);set('listingIncludedQuantity',contents.quantity);set('listingQuantityUnit',contents.unit);set('listingContentsList',contents.contents);
  const description=String(row.description||'').replace(/\r\n/g,'\n');
  // The latest edited classification controls the actual item identity.
  const latest=latestEditorClassification(description);
  const line=label=>listingEditorClassificationField(description,latest,label);
  for(const [id,label]of [['gamePlatform','Platform'],['consoleItemType','Hardware type'],['consoleBrand','Brand'],['consoleModel','Model'],['consoleStorage','Storage / version'],['sportsSport','Sport'],['sportsBrand','Sports brand'],['sportsProductLine','Product line'],['sportsYear','Year'],['sportsPlayer','Player'],['gradingCompany','Grader'],['gradingScore','Grade'],['gradingCert','Certification'],['tcgCardNumber','Card number'],['tcgRarity','Rarity'],['tcgEdition','Edition / printing'],['tcgLanguage','Language'],['deckLeader','Deck'],['deckCardCount','Cards']])set(id,line(label));
  // Restore the saved era first: the catalog's set choices depend on it.
  set('tcgEra',line('Era'));
  deckplayFillOptions(controls.get('tcgSet'),deckplaySets[get('tcgGame')]?.[get('tcgEra')]||[],'Not specified');
  const restoredSet=listingEditorRestoreCatalogChoice(controls.get('tcgSet').options,line('Set'));
  set('tcgSet',restoredSet.selected);set('tcgCustomSet',restoredSet.custom);
  const restoredVariant=listingEditorRestoreCatalogChoice(controls.get('tcgVariant').options,line('Variant'));
  set('tcgVariant',restoredVariant.selected);set('tcgCustomVariant',restoredVariant.custom);
  if(get('tcgGame')==='sports_cards'){
   const exact=line('Sports brand')||line('Brand');
   if(exact){
    const placeholder=/^Other(?:\s*\/\s*unknown)?$/i.test(exact);
    const known=[...controls.get('sportsBrand').options].some(o=>o.value===exact);
    set('sportsBrand',known?exact:'Other / Unknown');
    set('sportsBrandCustom',known||placeholder?'':exact);
   }else if(get('sportsBrand')==='Other / Unknown')set('sportsBrandCustom','');
  }
  const conditionLine=line('Card condition');const option=[...controls.get('cardCondition').options].find(o=>o.textContent.trim()===conditionLine||(!latest&&description.includes('[Card Condition]\n'+o.textContent.trim())));
  if(option)set('cardCondition',option.value);else if(row.condition==='graded')set('cardCondition','graded');else if(row.condition==='new')set('cardCondition','sealed');
  // A restored sealed box must never reopen as a raw/graded single, even with legacy disclosures.
  if(get('listingType')==='sealed'&&get('category')==='trading_cards')set('cardCondition','sealed');
  set('deckList',listingEditorLatestDeckList(description));
  if(!get('consoleItemType'))set('consoleItemType',{consoles:'Console',controllers:'Controller',accessories:'Accessory'}[get('category')]);lastSelectedSport=get('sportsSport');lastSelectedGame=get('tcgGame');lastSelectedEra=get('tcgEra');lastSelectedSet=get('tcgSet')||get('tcgCustomSet');sync();
 }
 function values(description){
  if(!enabled.checked)return null;sync();const invalid=[...controls.values()].find(el=>!el.disabled&&!el.checkValidity());if(invalid){invalid.focus();throw Error('Review '+invalid.labels?.[0]?.textContent+' before saving.')}
  const contentsBlock=listingContentsBlock({quantity:get('listingIncludedQuantity'),unit:get('listingQuantityUnit'),contents:get('listingContentsList')});
  const category=get('category'),type=get('listingType'),cards=category==='trading_cards';
  if(type==='deck'){const q=deckQuantitySummary(get('deckList')),declared=Number(get('deckCardCount'));if(q.invalid||!q.complete)throw Error('Every decklist line needs a valid quantity, such as 4x Card name, so the included card count can be verified.');if(q.total!==declared)throw Error('Deck quantities total '+q.total+' cards but the stated total is '+declared+'. Correct the decklist or card count before saving.')}
  if(type==='lot'&&!strip(description).trim())throw Error('Describe every item, quantity and condition included in the lot.');
  const lines=['Category: '+controls.get('category').selectedOptions[0].textContent,'Listing type: '+controls.get('listingType').selectedOptions[0].textContent];
  const labels={tcgEra:'Era',gamePlatform:'Platform',consoleItemType:'Hardware type',consoleBrand:'Brand',consoleModel:'Model',consoleStorage:'Storage / version',sportsSport:'Sport',sportsBrand:'Sports brand',sportsProductLine:'Product line',sportsYear:'Year',sportsPlayer:'Player',gradingCompany:'Grader',gradingScore:'Grade',gradingCert:'Certification',tcgCardNumber:'Card number',tcgRarity:'Rarity',tcgEdition:'Edition / printing',tcgLanguage:'Language',deckLeader:'Deck',deckCardCount:'Cards'};
  if(cards)lines.push('Card condition: '+(type==='sealed'?'Sealed / Unopened':controls.get('cardCondition').selectedOptions[0].textContent));
  for(const [id,label]of Object.entries(labels))if(!controls.get(id).disabled&&get(id).trim()){
   const exact=id==='sportsBrand'&&get(id)==='Other / Unknown'?get('sportsBrandCustom').trim():get(id).trim();
   if(exact)lines.push(label+(id==='deckList'?':\n':': ')+exact);
  }
  if(cards){const setName=listingEditorExactCardChoice(get('tcgSet'),get('tcgCustomSet')),variant=listingEditorExactCardChoice(get('tcgVariant'),get('tcgCustomVariant'));if(setName)lines.push('Set: '+setName);if(variant)lines.push('Variant: '+variant)}
  // Keep full decklist after card metadata, so subsequent edits never
  // mistake a set/variant disclosure for a card or truncate grouped rows.
  if(type==='deck'&&get('deckList').trim())lines.push('Full decklist:\n'+get('deckList').trim());
  return {category,product_type:type,tcg_game:cards?get('tcgGame'):null,collectible_subcategory:category==='collectibles'?get('collectibleSubcategory'):null,condition:cards?(type==='sealed'?'new':({near_mint:'like_new',lightly_played:'used',moderately_played:'used',heavily_played:'damaged',damaged:'damaged',sealed:'new',graded:'graded'})[get('cardCondition')]):get('condition'),description:(contentsBlock?contentsBlock+'\n\n':'')+'[Listing classification]\n'+lines.join('\n')+'\n[End classification]\n\n'+strip(description)};
 }
 reset();return {reset,values,strip,preserve:listingEditorPreserveDescription,setBusy(value){busy=value;sync()}};
};
