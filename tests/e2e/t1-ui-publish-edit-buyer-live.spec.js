'use strict';
const {test,expect,devices}=require('@playwright/test');
const jpeg=require('jpeg-js');
const {signIn,cleanup,marker,seedListing}=require('../helpers/staging.cjs');

// Exactly one staging-only, disposable REAL UI publish/edit/buyer readback.
// The protected private-staging runner supplies staging-only credentials.
test('T1 signed UI publish and edit reaches a separate mobile buyer',async({page,browser})=>{
 test.setTimeout(115000);
 await signIn(page,'SELLER');
 const title=marker();
 let buyerContext=null;
 const expectedOrigin='https://deckplay-hq-staging.cstivers56.workers.dev';
 const project='https://prrrzeelltmyugssqnzk.supabase.co';
 const photo={name:'synthetic-card.jpg',mimeType:'image/jpeg',buffer:jpeg.encode({data:Buffer.alloc(16*16*4,255),width:16,height:16},80).data};
 try{
  const guard=await page.evaluate(()=>({origin:location.origin,project:SUPABASE_URL,email:currentUser?.email}));
  expect(guard).toEqual({origin:expectedOrigin,project,email:'deckplay-seller@deckplay.test'});
  await page.evaluate(()=>openSell());
  await expect(page.locator('#sellModal')).toHaveClass(/open/);
  await page.locator('#listingType').selectOption('single');
  await page.locator('#tcgGame').selectOption('pokemon');
  await page.locator('#item').fill(title);
  await page.locator('#price').fill('25');
  await page.locator('#description').fill('TEST ONLY exact sealed sleeve notes. No major surface damage.');
  await page.locator('#tcgEra').selectOption('Scarlet & Violet');
  await page.locator('#tcgSet').selectOption('151');
  await page.locator('#tcgCardNumber').fill('199/165');
  await page.locator('#photos').setInputFiles(photo);
  await page.locator('#listingForm').evaluate(form=>form.requestSubmit());
  await expect(page.locator('#sellModal')).not.toHaveClass(/open/,{timeout:25000});
  const created=await page.evaluate(async title=>{
   const {data,error}=await supabaseClient.from('listings').select('id,seller_id,title,category,tcg_game,description,price,status,image_urls')
     .eq('title',title).eq('seller_id',currentUser.id).single();
   if(error)throw Error(error.message);return data;
  },title);
  expect(created.title).toBe(title);
  expect(created.status).toBe('active');
  expect(created.tcg_game).toBe('pokemon');
  expect(created.image_urls).toHaveLength(1);
  expect(created.description).toContain('Set: 151');
  expect(created.description).toContain('Card number: 199/165');

  await page.evaluate(id=>listingEditor.open(id),created.id);
  await expect(page.locator('#editListingTitle')).toHaveValue(title);
  await page.locator('#editListingClassification summary').click();
  await page.locator('#editClassificationEnabled').check();
  // Confirm the actual saved set reopens in the dropdown (not custom text).
  await expect(page.locator('#editAttribute_tcgSet')).toHaveValue('151');
  await expect(page.locator('#editAttribute_tcgCustomSet')).toHaveValue('');
  await page.locator('#editAttribute_tcgSet').selectOption('Paldea Evolved');
  await page.locator('#editAttribute_tcgCardNumber').fill('42/193');
  await page.locator('#editListingDescription').fill('TEST ONLY exact edited Pokémon details. Tiny corner nick disclosed.');
  await page.locator('#saveListingEdits').click();
  await expect(page.locator('#editListingModal')).not.toHaveClass(/open/,{timeout:25000});
  const edited=await page.evaluate(async id=>{
   const {data,error}=await supabaseClient.from('listings').select('id,description,price,image_urls')
     .eq('id',id).eq('seller_id',currentUser.id).single();
   if(error)throw Error(error.message);return data;
  },created.id);
  expect(edited.description).toContain('Set: Paldea Evolved');
  expect(edited.description).toContain('Card number: 42/193');
  expect(edited.description).not.toContain('Set: 151');
  expect(edited.description).not.toContain('199/165');
  expect(edited.description).toContain('Tiny corner nick');
  expect(edited.image_urls).toHaveLength(1);

  buyerContext=await browser.newContext({
   ...devices['Pixel 7'],baseURL:process.env.DECKPLAY_STAGING_URL,
   httpCredentials:{username:'deckplay',password:process.env.DECKPLAY_STAGING_ACCESS_PASSWORD},
   ignoreHTTPSErrors:!!process.env.CODEX_NETWORK_PROXY_ACTIVE
  });
  const buyer=await buyerContext.newPage();
  await signIn(buyer,'BUYER');
  expect(await buyer.evaluate(()=>({origin:location.origin,project:SUPABASE_URL,email:currentUser?.email})))
   .toEqual({origin:expectedOrigin,project,email:'deckplay-buyer@deckplay.test'});
  await buyer.evaluate(async()=>{showMainMarketplace();await loadListings()});
  await buyer.locator('#search').fill(title);
  const card=buyer.locator('#grid .card').filter({has:buyer.locator('[data-view="'+created.id+'"]')});
  await expect(card).toHaveCount(1,{timeout:16000});
  await card.locator('[data-view]').click();
  await expect(buyer.locator('#detailTitle')).toHaveText(title);
  const details=buyer.locator('#detailContent');
  for(const value of ['Paldea Evolved','42/193','Tiny corner nick'])await expect(details).toContainText(value);
  await expect(details).not.toContainText('Set: 151');
  await expect(details).not.toContainText('199/165');
  const denied=await buyer.evaluate(async id=>{
   const {data,error}=await supabaseClient.from('listings').update({price:0.01}).eq('id',id).select('id');
   return {updated:data?.length||0,denied:!!error};
  },created.id);
  expect(denied.updated).toBe(0);
  const actual=await page.evaluate(async id=>{
   const {data,error}=await supabaseClient.from('listings').select('price').eq('id',id).single();
   if(error)throw Error(error.message);return Number(data.price);
  },created.id);
  expect(actual).toBe(25);
 }finally{
  if(buyerContext)await buyerContext.close();
  await page.evaluate(()=>listingEditor.reset());
  await cleanup(page,title);
 }
});


test('T1 malformed itemized lot is not presented as a confident quantity',async({page,browser})=>{
 test.setTimeout(90000);
 const title=marker();let buyerContext=null;
 const expectedOrigin='https://deckplay-hq-staging.cstivers56.workers.dev';
 const project='https://prrrzeelltmyugssqnzk.supabase.co';
 try{
  await signIn(page,'SELLER');
  expect(await page.evaluate(()=>({origin:location.origin,project:SUPABASE_URL,email:currentUser?.email})))
   .toEqual({origin:expectedOrigin,project,email:'deckplay-seller@deckplay.test'});
  const malformed='TEST ONLY lot disclosure check.\\n[Listing contents]\\nQuantity included: 4\\nUnit: cards\\nSold together for the listing price.\\nContents:\\n3x One Piece card\\n[End listing contents]';
  const id=await seedListing(page,title,{description:malformed,tcg_game:'one_piece'});
  buyerContext=await browser.newContext({
   ...devices['Pixel 7'],baseURL:process.env.DECKPLAY_STAGING_URL,
   httpCredentials:{username:'deckplay',password:process.env.DECKPLAY_STAGING_ACCESS_PASSWORD},
   ignoreHTTPSErrors:!!process.env.CODEX_NETWORK_PROXY_ACTIVE
  });
  const buyer=await buyerContext.newPage();await signIn(buyer,'BUYER');
  expect(await buyer.evaluate(()=>({origin:location.origin,project:SUPABASE_URL,email:currentUser?.email})))
   .toEqual({origin:expectedOrigin,project,email:'deckplay-buyer@deckplay.test'});
  await buyer.evaluate(async()=>{showMainMarketplace();await loadListings()});
  await buyer.locator('#search').fill(title);
  const card=buyer.locator('#grid .card').filter({has:buyer.locator('[data-view="'+id+'"]')});
  await expect(card).toHaveCount(1,{timeout:16000});
  await expect(card).not.toContainText('4 cards · lot price');
  await card.locator('[data-view]').click();
  await expect(buyer.locator('#detailTitle')).toHaveText(title);
  await expect(buyer.locator('#detailContent .detail-price-scope'))
   .toHaveText('Asking price for this listing. Check the description for what is included.');
  await expect(buyer.locator('#detailContent')).not.toContainText('4 cards · lot price');
 }finally{
  if(buyerContext)await buyerContext.close();
  await cleanup(page,title);
 }
});
