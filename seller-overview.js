/* Aggregate only the signed-in seller's own marketplace records. */
window.sellerOverview=(()=>{
 const panel=document.getElementById('sellerOverview'),content=document.getElementById('sellerOverviewContent');let version=0;
 const OVERVIEW_TIMEOUT_MS=12000;
 // A stalled mobile request must offer Retry, not leave an indefinite spinner.
 async function boundedOverview(queries){
  let timer;
  try{return await Promise.race([Promise.all(queries),new Promise((_,reject)=>{
   timer=setTimeout(()=>reject(Error('Seller overview request timed out.')),OVERVIEW_TIMEOUT_MS);
  })]);}
  finally{if(timer!==undefined)clearTimeout(timer)}
 }
 // Null/blank is UNKNOWN, not zero; avoid misleading seller inventory figures.
 const hasMetric=value=>value!==null&&value!==undefined&&!(typeof value==='string'&&!value.trim());

 function reset(){version++;panel.open=false;content.replaceChildren()}
 async function refresh(){
  if(!panel.open||!currentUser)return;const request=++version,owner=currentUser.id,epoch=messageAccountVersion;content.textContent='Loading your seller overview…';
  const valid=()=>request===version&&currentUser?.id===owner&&messageAccountVersion===epoch;
  try{
   const [overview,pausedResult]=await boundedOverview([supabaseClient.rpc('get_my_seller_overview'),supabaseClient.from('listings').select('id',{count:'exact',head:true}).eq('seller_id',owner).eq('status','paused')]);if(!valid())return;const {data,error}=overview;if(error||!data||pausedResult.error)throw Error('Your overview could not load. Try again.');const pausedCount=Number(pausedResult.count);if(!hasMetric(pausedResult.count)||!Number.isSafeInteger(pausedCount)||pausedCount<0)throw Error('Your overview could not load. Try again.');
   const count=key=>{const value=Number(data[key]);if(!hasMetric(data[key])||!Number.isSafeInteger(value)||value<0)throw Error('Your overview could not load. Try again.');return value};
   const total=Number(data.active_asking_total);if(!hasMetric(data.active_asking_total)||!Number.isFinite(total)||total<0)throw Error('Your overview could not load. Try again.');
   const stat=(label,key)=>`<div><dt>${label}</dt><dd>${count(key).toLocaleString()}</dd></div>`;
   const priceReplies=count('price_replies'),tradeReplies=count('trade_replies'),reservedCount=count('reserved'),activeCount=count('active');
   const shortcut=(action,total,label)=>total?`<button type="button" class="ghost" data-seller-overview="${action}">Review ${total.toLocaleString()} ${label}${total===1?'':'s'}</button> `:'';
   content.innerHTML=`<dl class="seller-overview-stats">${stat('Active listings','active')}<div><dt>Paused listings</dt><dd>${pausedCount.toLocaleString()}</dd></div>${stat('Reserved listings','reserved')}${stat('Listings marked sold','sold')}${stat('Removed listings','removed')}${stat('Price offers awaiting you','price_replies')}${stat('Trade proposals awaiting you','trade_replies')}</dl><p class="seller-asking-total"><strong>${new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(total)}</strong> active asking total</p><p class="muted">Asking prices are not earnings. Buyer fees, tax and shipping are excluded. Sold counts reflect listing status, not verified payment or delivery. Deleted listings are excluded.</p><p>${activeCount?`<button type="button" class="ghost" data-seller-overview="active">Manage ${activeCount.toLocaleString()} active listing${activeCount===1?"":"s"}</button> `:""}${pausedCount?`<button type="button" class="ghost" data-seller-overview="paused">Manage ${pausedCount.toLocaleString()} paused listing${pausedCount===1?"":"s"}</button> `:""}${reservedCount?`<button type="button" class="ghost" data-seller-overview="reserved">Review ${reservedCount.toLocaleString()} reserved listing${reservedCount===1?"":"s"}</button> `:""}${shortcut("price",priceReplies,"price offer")}${shortcut("trade",tradeReplies,"trade proposal")}<button type="button" class="ghost" data-seller-overview="inbox">Open inbox</button> <button type="button" class="ghost" data-seller-overview="refresh">Refresh overview</button></p>`;
  }catch{if(valid())content.innerHTML='<p role="status">Your overview could not load. Try again.</p><button type="button" class="ghost" data-seller-overview="refresh">Retry overview</button>'}
 }
 panel.addEventListener('toggle',()=>{if(panel.open)void refresh();else version++});
 panel.addEventListener('click',e=>{const action=e.target.closest('[data-seller-overview]')?.dataset.sellerOverview;if(action==='refresh')void refresh();if(['active','paused','reserved'].includes(action)){const select=document.getElementById('inventoryStatus'),search=document.getElementById('inventorySearch'),category=document.getElementById('inventoryCategory');if(select){if(search)search.value='';if(category)category.value='all';select.value=action;select.dispatchEvent(new Event('change',{bubbles:true}));search?.focus()}}if(action==='inbox')void showInboxPage();if(action==='price'){openModal('priceOffersModal');void loadPriceOffers()}if(action==='trade'){openModal('tradesModal');void loadTradeOffers()}});
 return {reset,refresh};
})();
