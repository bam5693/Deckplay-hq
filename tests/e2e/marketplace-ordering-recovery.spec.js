const {test,expect}=require('@playwright/test');

test.beforeEach(async({page})=>{
 await page.route('https://challenges.cloudflare.com/**',route=>route.abort());
 await page.route('https://prrrzeelltmyugssqnzk.supabase.co/rest/v1/**',route=>route.fulfill({json:[]}));
});

async function ready(page){
 await page.goto('/');
 await page.waitForLoadState('networkidle');
}

test('current listing timestamps control oldest and newest order',async({page})=>{
 await ready(page);
 await page.evaluate(async()=>{
  await supabaseClient.auth.getSession();
  const data=[
   {id:'new',title:'New listing',seller_id:'fixture-seller',created_at:'2026-10-20',price:25,category:'trading_cards'},
   {id:'old',title:'Old listing',seller_id:'fixture-seller',created_at:'2026-09-01',price:25,category:'trading_cards'}
  ];
  supabaseClient.from=table=>{
   const q={then:resolve=>Promise.resolve({data:table==='listings'?data:[],error:null}).then(resolve)};
   for(const key of ['select','eq','order','in'])q[key]=()=>q;
   return q;
  };
  await loadListings();
  showMainMarketplace();
 });
 await page.locator('#marketSort').selectOption('oldest');
 await expect(page.locator('#grid h3').first()).toHaveText('Old listing');
 await page.locator('#marketSort').selectOption('newest');
 await expect(page.locator('#grid h3').first()).toHaveText('New listing');
});

test('late stale listing responses cannot replace current marketplace results',async({page})=>{
 await ready(page);
 await page.evaluate(async()=>{
  await supabaseClient.auth.getSession();
  window.pendingListingLoads=[];
  // Valid rows include seller_id so the real blocked-seller guard remains active.
  supabaseClient.from=table=>{
   const q=table==='profiles'
    ?{then:resolve=>Promise.resolve({data:[],error:null}).then(resolve)}
    :{then:(resolve,reject)=>new Promise(done=>pendingListingLoads.push(done)).then(resolve,reject)};
   for(const key of ['select','eq','order','in'])q[key]=()=>q;
   return q;
  };
  window.oldListingLoad=loadListings();
  window.newListingLoad=loadListings();
 });
 await expect.poll(()=>page.evaluate(()=>pendingListingLoads.length)).toBe(2);
 await page.evaluate(async()=>{
  pendingListingLoads[1]({data:[{id:'current',title:'Current listing',seller_id:'fixture-seller',category:'trading_cards',price:10,created_at:'2026-10-27'}],error:null});
  await newListingLoad;
  showMainMarketplace();
 });
 await expect(page.locator('#grid h3')).toHaveText(['Current listing']);
 await page.evaluate(async()=>{
  pendingListingLoads[0]({data:[{id:'stale',title:'Stale listing',seller_id:'fixture-seller',category:'trading_cards',price:20,created_at:'2026-10-26'}],error:null});
  await oldListingLoad;
 });
 await expect(page.locator('#grid h3')).toHaveText(['Current listing']);
});
