/* Owner-only detail edits. Existing reservation state stays server-owned. */
window.listingEditor=(()=>{
 document.body.insertAdjacentHTML('beforeend',`<div class="modal" id="editListingModal" role="dialog" aria-modal="true" aria-labelledby="editListingHeading"><div class="dialog"><button class="close" type="button" data-close-editor aria-label="Close listing editor">×</button><h2 id="editListingHeading">Edit listing details</h2><p class="muted">Update your title, exact disclosures, asking price and offer preferences. Add, replace, reorder or remove listing photos. Reserved or sold items cannot be edited here.</p><form id="editListingForm"><label for="editListingTitle">Item name</label><input id="editListingTitle" required maxlength="120"><label for="editListingDescription">Description / exact item details</label><textarea id="editListingDescription" maxlength="12000" rows="7"></textarea><p class="file-help">Describe the exact version, everything included, its condition and any flaws. Existing offers may need a new proposal after details change.</p><label for="editListingPrice">Asking price for everything included ($)</label><input id="editListingPrice" type="number" min="0.01" max="100000" step="0.01" required aria-describedby="editListingPriceScopeHelp"><p id="editListingPriceScopeHelp" class="file-help" role="note">One price for the entire listing, not per item. Shipping, taxes and fees are not calculated.</p><label class="check-row"><input id="editListingOffers" type="checkbox"> Allow price offers</label><label class="check-row"><input id="editListingTrades" type="checkbox"> Open to trade offers</label><div id="editListingClassification"></div><div id="editListingPhotos"></div><p id="editListingStatus" class="status" role="status" aria-live="polite"></p><div class="dialog-actions"><button class="primary" type="submit" id="saveListingEdits">Save changes</button><button class="ghost" type="button" data-close-editor>Cancel</button></div></form></div></div>`);
 const modal=document.getElementById('editListingModal'),form=document.getElementById('editListingForm'),status=document.getElementById('editListingStatus');
 const classification=createListingEditorClassification(document.getElementById('editListingClassification'),status);
 const photos=createListingEditorPhotos(document.getElementById('editListingPhotos'),status);
 let version=0,record=null,busy=false,cleanSnapshot="",saveUnconfirmed=false,saveAttempt=0;
 // A request timeout does not prove the server canceled an in-flight write.
 async function boundedListingRequest(request,ms,label){
  let timer;
  try{return await Promise.race([Promise.resolve(request),new Promise((_,reject)=>{
   timer=setTimeout(()=>reject(Object.assign(Error(label+' timed out'),{code:'DECKPLAY_REQUEST_TIMEOUT'})),ms);
  })]);}
  finally{if(timer!==undefined)clearTimeout(timer)}
 }
 const unknownSaveMessage='Save status is unconfirmed. Some photos or edits may have been saved. Copy your changes, close this editor, and reopen the listing to verify before trying again.';
 // Read the saved disclosure until classification editing is enabled; never
 // announce an unvalidated quantity as fact.
 function updatePriceScope(){
  const help=document.getElementById('editListingPriceScopeHelp');
  if(!help)return;
  let disclosed=null;
  if(document.getElementById('editClassificationEnabled')?.checked){
   const value=id=>document.getElementById('editAttribute_'+id)?.value||'';
   try{
    const details=listingContentsValues(value('listingIncludedQuantity'),value('listingQuantityUnit'),value('listingContentsList'));
    disclosed={amount:details.quantity,unit:details.unit};
   }catch{help.textContent='One price for the entire listing, not per item. Review the included quantity before saving. Shipping, taxes and fees are not calculated.';return}
  }else if(record)disclosed=listingDisclosedQuantity(record.description);
  const included=disclosed&&disclosed.amount>1?' ('+disclosed.amount+' '+disclosed.unit+' included)':'';
  help.textContent='One asking price for the entire listing'+included+', not per item. Shipping, taxes and fees are not calculated. To change quantities, expand Classification and item details.';
 }
 form.addEventListener('input',e=>{if(e.target.id?.startsWith('editAttribute_listing'))updatePriceScope()});
 form.addEventListener('change',e=>{if(e.target.id==='editClassificationEnabled'||e.target.id?.startsWith('editAttribute_listing'))updatePriceScope()});
 // FormData omits nameless controls, so compare all actual seller-edit fields.
 // Photo changes live in a separate stateful editor and must be checked too.
 const formSnapshot=()=>JSON.stringify([...form.elements].filter(el=>el.id&&
  !['button','submit','file'].includes(el.type)).map(el=>[
   el.id,el.type==='checkbox'||el.type==='radio'?el.checked:el.value
  ]));
 const hasUnsavedChanges=()=>!!record&&(formSnapshot()!==cleanSnapshot||photos.dirty());
 function requestClose(){
  if(busy&&record){status.textContent='Saving your listing. Keep this editor open until the save finishes.';return;}
  if(!busy&&hasUnsavedChanges()&&!window.confirm('Discard your unsaved listing changes?'))return;
  reset();
 }
 const discardEditorState=()=>{
  version++;saveAttempt++;saveUnconfirmed=false;record=null;cleanSnapshot='';form.reset();
  photos.reset();classification.reset();status.textContent='';lock(false);
 };
 // The central page history handler must call this BEFORE closing the
 // modal; a separate popstate listener is too late on Android/PWA.
 function confirmHistoryClose(){
  if(busy&&record){status.textContent='Saving your listing. Keep this editor open until the save finishes.';return false;}
  if(hasUnsavedChanges()&&!window.confirm('Discard your unsaved listing changes?'))return false;
  discardEditorState();
  return true;
 }
 const lock=value=>{busy=value;for(const el of form.elements)el.disabled=value;document.getElementById('saveListingEdits').textContent=value?'Saving…':'Save changes';photos.setBusy(value);classification.setBusy(value)};
 function reset(){discardEditorState();closeModal('editListingModal')}
 async function open(id){
  if(!currentUser)return;const owner=currentUser.id,epoch=listingAccountVersion,request=++version;
  const valid=()=>currentUser?.id===owner&&listingAccountVersion===epoch&&version===request;
  saveAttempt++;saveUnconfirmed=false;record=null;form.reset();photos.reset();classification.reset();lock(true);status.textContent='Loading current listing…';openModal('editListingModal')
  try{
   const {data,error}=await boundedListingRequest(supabaseClient.from('listings').select('id,seller_id,title,description,price,accepts_trades,accepts_price_offers,updated_at,status,image_urls,category,tcg_game,collectible_subcategory,product_type,condition').eq('id',id).eq('seller_id',owner).eq('status','active').maybeSingle(),12000,'Loading listing');
   if(!valid())return;if(error)throw error;if(!data||data.seller_id!==owner||data.status!=='active'||!data.updated_at)throw Error('This listing is no longer available to edit. Refresh your listings.');
   record={...data,owner,epoch};photos.reset(data.image_urls||[]);classification.reset(data);document.getElementById('editListingTitle').value=data.title;document.getElementById('editListingDescription').value=classification.strip(data.description);document.getElementById('editListingPrice').value=Number(data.price).toFixed(2);document.getElementById('editListingOffers').checked=data.accepts_price_offers!==false;document.getElementById('editListingTrades').checked=!!data.accepts_trades;updatePriceScope();status.textContent='';lock(false);cleanSnapshot=formSnapshot();document.getElementById('editListingTitle').focus();
  }catch(error){if(valid()){status.textContent=error?.code==='DECKPLAY_REQUEST_TIMEOUT'?'Listing could not be loaded in time. Close this editor and try again.':error.message||'Could not load this listing. Close and try again.';document.querySelectorAll('[data-close-editor]').forEach(el=>el.disabled=false)}}
 }
 // Capture first so the global backdrop handler cannot silently close this editor.
 modal.addEventListener('click',e=>{
  if(e.target.closest('[data-close-editor]')||e.target===modal){
   e.preventDefault();e.stopImmediatePropagation();requestClose();
  }
 },true);
 // Global Escape handling is registered on the base page. Intercept only when
 // this editor is the topmost open dialog; never trap Escape for nested dialogs.
 document.addEventListener('keydown',e=>{
  if(e.key!=='Escape'||!modal.classList.contains('open'))return;
  const opened=[...document.querySelectorAll('.modal.open')];
  if(opened.at(-1)!==modal)return;
  e.preventDefault();e.stopImmediatePropagation();requestClose();
 },true);
 document.getElementById('grid').addEventListener('click',e=>{const edit=e.target.closest('[data-edit-listing]');if(edit){const item=items.find(x=>x.id===edit.dataset.editListing);if(item?.sellerId===currentUser?.id&&item.databaseId)void open(item.databaseId)}});
 form.addEventListener('submit',async e=>{
  e.preventDefault();if(busy||!record||!currentUser)return;
  if(saveUnconfirmed){status.textContent=unknownSaveMessage;return;}
  const saved=record,request=version,attempt=++saveAttempt;
  const sessionValid=()=>currentUser?.id===saved.owner&&listingAccountVersion===saved.epoch&&version===request&&saveAttempt===attempt;
  const valid=()=>sessionValid()&&!saveUnconfirmed;
  if(!valid())return;
  const price=listingPriceAmount(document.getElementById('editListingPrice').value),title=document.getElementById('editListingTitle').value.trim();
  if(!title||price===null){status.textContent='Enter an item name and a price with no more than two decimal places.';return}
  const changes={updated_at:new Date().toISOString(),title,description:document.getElementById('editListingDescription').value.trim()||null,price,accepts_price_offers:document.getElementById('editListingOffers').checked,accepts_trades:document.getElementById('editListingTrades').checked};
  try{const attributes=classification.values(document.getElementById('editListingDescription').value);if(attributes)Object.assign(changes,attributes);else changes.description=classification.preserve(saved.description,changes.description)}catch(error){status.textContent=error.message;return}
  lock(true);status.textContent='Saving listing…';
  try{
   const uploaded=await boundedListingRequest(photos.upload(saved.owner,valid),30000,'Uploading listing photos');if(!valid())return;if(uploaded)changes.image_urls=uploaded;
   let update=supabaseClient.from('listings').update(changes).eq('id',saved.id).eq('seller_id',saved.owner).eq('status','active').eq('updated_at',saved.updated_at);
   for(const key of ['title','description','price','accepts_price_offers','accepts_trades','category','tcg_game','collectible_subcategory','product_type','condition'])if(saved[key]!==undefined)update=saved[key]==null?update.is(key,null):update.eq(key,saved[key]);
   if(saved.image_urls)update=update.eq('image_urls','{'+saved.image_urls.map(url=>JSON.stringify(url)).join(',')+'}');
   const {data,error}=await boundedListingRequest(update.select('id').maybeSingle(),20000,'Saving listing');
   if(!valid())return;if(error)throw error;if(!data)throw Error('This listing changed or was reserved. Your edits are kept here; copy them, then reopen the listing to review the latest details.');
   reset();toast('Listing details updated');await loadListings();if(!document.getElementById('collectorPage').hidden&&profileTab==='listings')await showCollectorPage('listings');else void window.sellerOverview?.refresh();
  }catch(error){
   if(sessionValid()){
    if(error?.code==='DECKPLAY_REQUEST_TIMEOUT'){
     saveUnconfirmed=true;status.textContent=unknownSaveMessage;
    }else status.textContent=error.message||'Save could not be confirmed. Your edits are kept. Reopen the listing before trying again.';
   }
  }
  finally{if(sessionValid())lock(false)}
 });
 return {open,reset,confirmHistoryClose};
})();
