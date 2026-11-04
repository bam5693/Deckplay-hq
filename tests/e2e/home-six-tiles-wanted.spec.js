const {test,expect}=require('@playwright/test');

async function setup(page,viewer='buyer'){
 await page.route('https://challenges.cloudflare.com/**',r=>r.abort());
 await page.route('https://prrrzeelltmyugssqnzk.supabase.co/**',r=>r.fulfill({json:[]}));
 await page.goto('/');
 await page.waitForLoadState('networkidle');
 await page.evaluate(async viewer=>{
  await supabaseClient.auth.getSession();
  currentUser=viewer?{id:viewer}:null;
  blockedCollectorIds.clear();
  window.wantedFixture=[
   {id:'own-1',user_id:'buyer',title:'My Black Yamato',game:'one_piece',details:'ST-31',offer_type:'buy',budget:30},
   {id:'other-1',user_id:'seller',title:'Community Charizard',game:'pokemon',details:'Looking for holo',offer_type:'either',budget:45}
  ];
  window.wantedDeletes=[];window.wantedPublishes=[];window.wantedBlockRows=[];
  supabaseClient.from=table=>{
   const filters=[];let removing=false,inserting=null;
   const query={
    select(){return this},
    order(){return this},
    limit(){return this},
    eq(k,v){filters.push({k,v,op:'eq'});return this},
    neq(k,v){filters.push({k,v,op:'neq'});return this},
    in(k,v){filters.push({k,v,op:'in'});return this},
    maybeSingle(){return Promise.resolve({data:table==='profiles'?{id:'buyer',username:'Buyer'}:null,error:null})},
    delete(){removing=true;return this},
    insert(payload){inserting=payload;return this},
    then(resolve,reject){
     if(inserting){
      window.wantedPublishes.push(inserting);
      window.wantedFixture.push({id:'new-2',...inserting});
      return Promise.resolve({data:null,error:null}).then(resolve,reject);
     }
     if(removing){
      wantedDeletes.push(Object.fromEntries(filters.map(f=>[f.k,f.v])));
      window.wantedFixture=window.wantedFixture.filter(p=>!filters.every(f=>p[f.k]===f.v));
      return Promise.resolve({error:null}).then(resolve,reject);
     }
     let data=table==='wanted_posts'?window.wantedFixture:table==='user_blocks'?window.wantedBlockRows:table==='profiles'?
      [{id:'buyer',username:'Buyer'},{id:'seller',username:'Seller'}]:[];
     for(const f of filters)data=data.filter(p=>f.op==='in'?f.v.includes(p[f.k]):f.op==='eq'?p[f.k]===f.v:p[f.k]!==f.v);
     return Promise.resolve({data,error:null}).then(resolve,reject);
    }
   };
   return query;
  };
 },viewer);
}

test('six distinct homepage destinations retain a two-column phone layout',async({page},testInfo)=>{
 await setup(page);
 const tiles=page.locator('.photo-categories.elegant-tiles > button');
 await expect(tiles).toHaveCount(6);
 await expect(tiles.nth(4)).toContainText('Wanted Board');
 await expect(tiles.nth(5)).toContainText('All marketplace');
 const columns=await page.locator('.photo-categories.elegant-tiles').evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length);
 expect(columns).toBe(testInfo.project.name==='local-mobile'?2:3);
 await page.locator('#homeWantedBoard').click();
 await expect(page.locator('#wantedSection')).toHaveClass(/is-open/);
 await expect(page.locator('#homeWantedBoard')).toHaveAttribute('aria-expanded','true');
 await page.locator('#closeWanted').click();
 await expect(page.locator('#wantedSection')).not.toHaveClass(/is-open/);
 await expect(page.locator('#homeWantedBoard')).toHaveAttribute('aria-expanded','false');
});

test('buyer switches between community and own posts, then deletes only their own',async({page})=>{
 await setup(page);
 await page.locator('#homeWantedBoard').click();
 const grid=page.locator('#wantedGrid');
 await expect(grid).toContainText('Community Charizard');
 await expect(grid).not.toContainText('My Black Yamato');
 await expect(page.locator('#wantedCommunityTab')).toHaveAttribute('aria-pressed','true');
 await page.locator('#wantedMineTab').click();
 await expect(grid).toContainText('My Black Yamato');
 await expect(grid).not.toContainText('Community Charizard');
 await expect(page.locator('#wantedMineTab')).toHaveAttribute('aria-pressed','true');
 page.on('dialog',dialog=>dialog.accept());
 await grid.locator('[data-delete-wanted="own-1"]').click();
 await expect(grid).toContainText('You have no wanted posts yet');
 expect(await page.evaluate(()=>wantedDeletes)).toEqual([{id:'own-1',user_id:'buyer'}]);
 await page.locator('#wantedCommunityTab').click();
 await expect(grid).toContainText('Community Charizard');
});


test('Wanted hides community posts until block response is validated',async({page})=>{
 await setup(page);
 await page.evaluate(()=>{wantedBlockRows=[{blocker_id:'buyer'}]});
 await page.locator('#homeWantedBoard').click();
 await expect(page.locator('#wantedGrid')).toContainText('Could not verify blocked collectors.');
 await expect(page.locator('#wantedGrid')).not.toContainText('Community Charizard');
});
test('signed-out collector gets sign-in guidance rather than another account posts',async({page})=>{
 await setup(page,null);
 await page.locator('#homeWantedBoard').click();
 await page.locator('#wantedMineTab').click();
 const grid=page.locator('#wantedGrid');
 await expect(grid).toContainText('Sign in to view and manage');
 await expect(grid).not.toContainText('My Black Yamato');
 await grid.locator('[data-wanted-signin]').click();
 await expect(page.locator('#authModal')).toHaveClass(/open/);
});

test('reopening Wanted Board resets to Community without exposing another account posts',async({page})=>{
 await setup(page);
 await page.locator('#homeWantedBoard').click();
 await page.locator('#wantedMineTab').click();
 await expect(page.locator('#wantedGrid')).toContainText('My Black Yamato');
 await page.locator('#closeWanted').click();
 await page.evaluate(()=>{currentUser={id:'seller'}});
 await page.locator('#homeWantedBoard').click();
 await expect(page.locator('#wantedCommunityTab')).toHaveAttribute('aria-pressed','true');
 await expect(page.locator('#wantedGrid')).toContainText('My Black Yamato');
 await expect(page.locator('#wantedGrid')).not.toContainText('Community Charizard');
 await page.locator('#wantedMineTab').click();
 await expect(page.locator('#wantedGrid')).toContainText('Community Charizard');
 await expect(page.locator('#wantedGrid')).not.toContainText('My Black Yamato');
});

test('publishing a wanted item opens My Wanted and exposes owner-scoped deletion',async({page})=>{
 await setup(page);
 await page.locator('#homeWantedBoard').click();
 await page.locator('#postWanted').click();
 await expect(page.locator('#wantedModal')).toHaveClass(/open/);
 await page.locator('#wantedItem').fill('Looking for Lugia');
 await page.locator('#wantedGame').selectOption('pokemon');
 await page.locator('#wantedOffer').selectOption('buy');
 await page.locator('#wantedBudget').fill('20');
 await page.locator('#wantedDetails').fill('English holo');
 await page.locator('#wantedForm button[type="submit"]').click();
 await expect(page.locator('#wantedModal')).not.toHaveClass(/open/);
 await expect(page.locator('#wantedMineTab')).toHaveAttribute('aria-pressed','true');
 await expect(page.locator('#wantedGrid')).toContainText('Looking for Lugia');
 const published=await page.evaluate(()=>window.wantedPublishes);
 expect(published).toHaveLength(1);
 await expect(page.locator('#wantedGrid [data-delete-wanted="'+published[0].id+'"]')).toHaveCount(1);
 expect(published[0]).toEqual(expect.objectContaining({user_id:'buyer',title:'Looking for Lugia',game:'pokemon',budget:20,offer_type:'buy'}));
});

test('own collector profile Wanted tab includes owner-scoped Delete and refreshes after deletion',async({page})=>{
 await setup(page);
 await page.evaluate(()=>{
  sellerRatingHtml=async()=>''; // isolate unrelated rating API from this owner UI test
 });
 await page.evaluate(()=>showCollectorPage('wanted'));
 const root=page.locator('#profilePageContent');
 await expect(root).toContainText('My Black Yamato');
 await expect(root).not.toContainText('Community Charizard');
 await expect(root.locator('[data-own-wanted-delete="own-1"]')).toHaveCount(1);
 page.on('dialog',dialog=>dialog.accept());
 await root.locator('[data-own-wanted-delete="own-1"]').click();
 await expect(root).toContainText('No wanted posts yet');
 expect(await page.evaluate(()=>wantedDeletes)).toEqual([{id:'own-1',user_id:'buyer'}]);
 await page.evaluate(()=>showHomePage());
 await page.locator('#homeWantedBoard').click();
 await page.locator('#wantedMineTab').click();
 await expect(page.locator('#wantedGrid')).toContainText('You have no wanted posts yet');
});


test('Wanted delete rejects permission errors without claiming removal',async({page})=>{
 await setup(page);
 await page.locator('#homeWantedBoard').click();
 await page.locator('#wantedMineTab').click();
 await page.evaluate(()=>{
  window.wantedNotices=[];toast=(text)=>wantedNotices.push(text);
  const old=supabaseClient.from;
  supabaseClient.from=table=>{
   const q=old(table);
   if(table==='wanted_posts')q.delete=()=>({eq(){return this},then(ok,bad){return Promise.resolve({error:{code:'42501',message:'permission denied'}}).then(ok,bad)}});
   return q;
  };
 });
 page.on('dialog',dialog=>dialog.accept());
 const button=page.locator('#wantedGrid [data-delete-wanted="own-1"]');
 await button.click();
 await expect(button).toBeEnabled();
 await expect(button).toHaveText('Delete');
 await expect(page.locator('#wantedGrid')).toContainText('My Black Yamato');
 expect(await page.evaluate(()=>wantedNotices)).toContain('Delete was rejected. Check your account and retry.');
 expect(await page.evaluate(()=>wantedDeletes.length)).toBe(0);
});

test('uncertain Wanted removal checks existing row before any second delete',async({page})=>{
 await setup(page);
 await page.locator('#homeWantedBoard').click();
 await page.locator('#wantedMineTab').click();
 await page.evaluate(()=>{
  window.wantedNotices=[];toast=(text)=>wantedNotices.push(text);
  window.attemptedDelete=0;window.checkedStatus=0;
  const old=supabaseClient.from;
  supabaseClient.from=table=>{
   const q=old(table);
   if(table==='wanted_posts'){
    q.delete=()=>{attemptedDelete++;return {eq(){return this},then(ok,bad){return Promise.resolve({error:{message:'temporary connection failure'}}).then(ok,bad)}}};
    q.maybeSingle=async()=>{checkedStatus++;return {data:{id:'own-1'},error:null}};
   }
   return q;
  };
 });
 page.on('dialog',dialog=>dialog.accept());
 const button=page.locator('#wantedGrid [data-delete-wanted="own-1"]');
 await button.click();
 await expect(button).toHaveText('Check removal status');
 expect(await page.evaluate(()=>attemptedDelete)).toBe(1);
 await button.click();
 await expect(button).toHaveText('Delete');
 expect(await page.evaluate(()=>({attemptedDelete,checkedStatus}))).toEqual({attemptedDelete:1,checkedStatus:1});
 await expect(page.locator('#wantedGrid')).toContainText('My Black Yamato');
});

test('Wanted account switch during a pending removal cannot repaint the old account',async({page})=>{
 await setup(page);
 await page.locator('#homeWantedBoard').click();
 await page.locator('#wantedMineTab').click();
 await page.evaluate(()=>{
  window.wantedNotices=[];toast=(text)=>wantedNotices.push(text);
  const old=supabaseClient.from;
  supabaseClient.from=table=>{
   const q=old(table);
   if(table==='wanted_posts')q.delete=()=>({eq(){return this},then(ok,bad){return new Promise(resolve=>{window.resolveWantedDelete=()=>resolve({error:null})}).then(ok,bad)}});
   return q;
  };
 });
 page.on('dialog',dialog=>dialog.accept());
 await page.locator('#wantedGrid [data-delete-wanted="own-1"]').click({noWaitAfter:true});
 await expect.poll(()=>page.evaluate(()=>typeof window.resolveWantedDelete)).toBe('function');
 await page.evaluate(()=>{currentUser={id:'seller'};resolveWantedDelete()});
 await expect.poll(()=>page.evaluate(()=>wantedNotices.length)).toBe(0);
 await page.locator('#wantedCommunityTab').click();
 await expect(page.locator('#wantedGrid')).not.toContainText('Community Charizard');
});
