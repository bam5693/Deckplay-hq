const {test,expect}=require('@playwright/test');

// Focused local fixtures only: no staging DB writes, no real customer posts.
test.beforeEach(async({page})=>{
 await page.route('https://challenges.cloudflare.com/**',route=>route.abort());
 await page.route('https://prrrzeelltmyugssqnzk.supabase.co/rest/v1/**',route=>route.fulfill({json:[]}));
 await page.goto('/');await page.waitForLoadState('networkidle');
 await page.evaluate(()=>{
  currentUser={id:'wanted-owner-a'};syncInboxDraftUser();
  window.wantedDeleteCalls=0;window.wantedReadCalls=0;
  window.wantedDeleteToasts=[];window.wantedPostOwner='wanted-owner-a';
  toast=message=>wantedDeleteToasts.push(message);
  window.confirm=()=>true;
  const originalFrom=supabaseClient.from.bind(supabaseClient);
  supabaseClient.from=table=>{
   if(table==='wanted_posts')return {
    select:()=>({order:()=>({limit:()=>{
     wantedReadCalls++;
     return Promise.resolve({data:[{
      id:'owned-wanted',user_id:wantedPostOwner,game:'one_piece',
      title:'OP-05 Manga Luffy',offer_type:'buy',budget:300,
      details:'Looking for a clean copy'
     }],error:null});
    }})}),
    delete:()=>{
     const request={
      eq:()=>request,
      then:(success,failure)=>new Promise(resolve=>{
       wantedDeleteCalls++;window.finishWantedDelete=resolve;
      }).then(success,failure)
     };
     return request;
    }
   };
   if(table==='profiles')return {select:()=>({in:()=>Promise.resolve({data:[],error:null})})};
   return originalFrom(table);
  };
  toggleWanted(true);
 });
 await expect(page.locator('[data-delete-wanted]')).toBeVisible();
});

test('Tanner: double delete is one write, failed network retains the post and allows retry',async({page})=>{
 const button=page.locator('[data-delete-wanted]');
 await button.click();
 await expect(button).toBeDisabled();
 await expect(button).toHaveText('Deleting…');
 await button.evaluate(el=>el.click());
 expect(await page.evaluate(()=>wantedDeleteCalls)).toBe(1);
 await page.evaluate(()=>finishWantedDelete({error:{message:'Offline'}}));
 await expect(button).toBeEnabled();
 await expect(button).toHaveText('Delete');
 expect(await page.evaluate(()=>wantedDeleteToasts)).toEqual(['Offline']);
 await button.click();
 expect(await page.evaluate(()=>wantedDeleteCalls)).toBe(2);
 await page.evaluate(()=>finishWantedDelete({error:null}));
 await expect.poll(()=>page.evaluate(()=>wantedReadCalls)).toBe(2);
});

test('Jayden: old-account deletion response cannot refresh or toast on a different account',async({page})=>{
 await page.locator('[data-delete-wanted]').click();
 expect(await page.evaluate(()=>wantedDeleteCalls)).toBe(1);
 await page.evaluate(async()=>{
  currentUser={id:'wanted-owner-b'};listingAccountVersion++;syncInboxDraftUser();
  wantedPostOwner='wanted-owner-b';
  await loadWanted();
  finishWantedDelete({error:null});
 });
 await expect(page.locator('[data-delete-wanted]')).toBeVisible();
 expect(await page.evaluate(()=>wantedReadCalls)).toBe(2);
 expect(await page.evaluate(()=>wantedDeleteToasts)).toEqual([]);
});


test('Profile Wanted: owner can delete and the card/count refresh; public profiles have no owner control',async({page})=>{
 await page.evaluate(async()=>{
  toggleWanted(false);
  currentUser={id:'wanted-owner-a'};listingAccountVersion++;syncInboxDraftUser();
  window.profileWantedRows=[{id:'profile-wanted',user_id:'wanted-owner-a',title:'Luffy',details:'St01 luffy',game:'one_piece',budget:100}];
  window.profileWantedDeletes=[];window.profileWantedDeleteError=null;window.confirm=()=>true;
  const originalFrom=supabaseClient.from.bind(supabaseClient);
  supabaseClient.from=table=>{
   if(table==='profiles')return {select:()=>({eq:()=>({maybeSingle:async()=>({data:{username:'fixture-owner'},error:null})})})};
   if(table==='listings')return {select:()=>({eq:()=>({order:async()=>({data:[],error:null})})})};
   if(table==='wanted_posts'){
    const q={filters:[],select:()=>q,eq:(key,value)=>{q.filters.push([key,value]);return q},
     order:async()=>({data:profileWantedRows.filter(row=>row.user_id===currentUser.id),error:null}),
     delete:()=>{q.deleting=true;return q},
     then:resolve=>Promise.resolve((()=>{
      if(!q.deleting)return {data:[],error:null};
      profileWantedDeletes.push(q.filters.slice());
      if(profileWantedDeleteError)return {data:null,error:{message:profileWantedDeleteError}};
      const match=profileWantedRows.find(row=>q.filters.every(([k,v])=>String(row[k])===String(v)));
      if(match)profileWantedRows=profileWantedRows.filter(row=>row!==match);
      return {data:match?[{id:match.id}]:[],error:null};
     })()).then(resolve)};
    return q;
   }
   return originalFrom(table);
  };
  await showCollectorPage('wanted');
 });
 const button=page.locator('[data-profile-delete-wanted="profile-wanted"]');
 await expect(button).toBeVisible();
 await expect(button).toHaveCSS('min-height','44px');
 await expect(page.locator('#profilePageContent')).toContainText('St01 luffy');
 await expect(page.locator('#profilePageContent')).toContainText('Budget: $100.00');
 await page.evaluate(()=>{profileWantedDeleteError='Permission denied'});
 await button.click();
 await expect(button).toBeEnabled();
 await expect(button).toBeVisible();
 await expect(page.locator('#profilePageContent')).toContainText('St01 luffy');
 expect(await page.evaluate(()=>profileWantedRows.length)).toBe(1);
 await page.evaluate(async()=>{
  currentUser={id:'wanted-owner-b'};listingAccountVersion++;syncInboxDraftUser();
  await showCollectorPage('wanted');
 });
 await expect(page.locator('[data-profile-delete-wanted]')).toHaveCount(0);
 expect(await page.evaluate(()=>profileWantedDeletes.length)).toBe(1);
 await page.evaluate(async()=>{
  currentUser={id:'wanted-owner-a'};listingAccountVersion++;syncInboxDraftUser();
  profileWantedDeleteError=null;
  await showCollectorPage('wanted');
 });
 await expect(page.locator('[data-profile-delete-wanted="profile-wanted"]')).toBeVisible();
 await page.locator('[data-profile-delete-wanted="profile-wanted"]').click();
 await expect(page.locator('[data-profile-delete-wanted]')).toHaveCount(0);
 await expect(page.locator('#pageWantedCount')).toHaveText('0 wanted posts');
 expect(await page.evaluate(()=>profileWantedDeletes)).toEqual([[['id','profile-wanted'],['user_id','wanted-owner-a']],[['id','profile-wanted'],['user_id','wanted-owner-a']]]);
});
