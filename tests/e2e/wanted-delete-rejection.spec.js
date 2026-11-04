const {test,expect}=require('@playwright/test');

test.beforeEach(async({page})=>{
 await page.route('https://challenges.cloudflare.com/**',route=>route.abort());
 await page.route('https://prrrzeelltmyugssqnzk.supabase.co/rest/v1/**',route=>route.fulfill({json:[]}));
 await page.goto('/');await page.waitForLoadState('networkidle');
 await page.evaluate(()=>{
  currentUser={id:'wanted-owner-a'};syncInboxDraftUser();wantedView='mine';
  window.wantedDeleteCalls=0;window.wantedDeleteToasts=[];
  window.confirm=()=>true;
  const original=supabaseClient.from.bind(supabaseClient);
  supabaseClient.from=table=>{
   if(table==='wanted_posts'){
    const q={
     select:()=>q,order:()=>q,limit:()=>q,eq:()=>q,
     then:(resolve,reject)=>Promise.resolve({data:[{
      id:'owned-wanted',user_id:'wanted-owner-a',game:'one_piece',title:'OP-05 Manga Luffy',
      offer_type:'buy',budget:300,details:'Looking for a clean copy'
     }],error:null}).then(resolve,reject),
     delete:()=>{const mutation={eq:()=>mutation,then:(resolve,reject)=>{
      wantedDeleteCalls++;
      return Promise.resolve({error:{code:'42501',message:'permission denied by row level security'}}).then(resolve,reject);
     }};return mutation}
    };
    return q;
   }
   if(table==='profiles')return{select:()=>({in:()=>Promise.resolve({data:[],error:null})})};
   return original(table);
  };
  toast=message=>wantedDeleteToasts.push(message);
  toggleWanted(true);setWantedView('mine');
 });
 await expect(page.locator('[data-delete-wanted]')).toBeVisible();
});

test('definite RLS denial reports rejection and allows a direct retry',async({page})=>{
 const button=page.locator('[data-delete-wanted]');
 await button.click();
 await expect(button).toBeEnabled();
 await expect(button).toHaveText('Delete');
 expect(await page.evaluate(()=>({
  calls:wantedDeleteCalls,
  uncertain:wantedDeleteUncertain.has('wanted-owner-a:owned-wanted'),
  messages:wantedDeleteToasts
 }))).toEqual({
  calls:1,uncertain:false,
  messages:['Delete was rejected. Check your account and retry.']
 });
 await button.click();
 expect(await page.evaluate(()=>wantedDeleteCalls)).toBe(2);
});

test('uncertain network outcome retains status-check recovery',async({page})=>{
 await page.evaluate(()=>{
  const original=supabaseClient.from.bind(supabaseClient);
  supabaseClient.from=table=>table==='wanted_posts'?{
   select:()=>({eq:()=>({eq:()=>({maybeSingle:async()=>({data:{id:'owned-wanted'},error:null})})})}),
   delete:()=>{const q={eq:()=>q,then:(resolve,reject)=>{
    wantedDeleteCalls++;return Promise.reject(Error('Offline')).then(resolve,reject);
   }};return q}
  }:original(table);
 });
 const button=page.locator('[data-delete-wanted]');
 await button.click();
 await expect(button).toHaveText('Check removal status');
 expect(await page.evaluate(()=>wantedDeleteUncertain.has('wanted-owner-a:owned-wanted'))).toBe(true);
 await button.click();
 await expect(button).toHaveText('Delete');
 expect(await page.evaluate(()=>({
  calls:wantedDeleteCalls,
  uncertain:wantedDeleteUncertain.has('wanted-owner-a:owned-wanted'),
  messages:wantedDeleteToasts
 }))).toEqual({
  calls:1,uncertain:false,
  messages:['Removal status uncertain. Check status before retrying.','This wanted post still exists. Tap Delete again to retry.']
 });
});
