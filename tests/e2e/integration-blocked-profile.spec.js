const {test,expect}=require('@playwright/test');

async function ready(page){
 await page.route('https://challenges.cloudflare.com/**',route=>route.abort());
 await page.route('https://prrrzeelltmyugssqnzk.supabase.co/**',route=>route.fulfill({json:[]}));
 await page.goto('/');
 await page.waitForLoadState('networkidle');
 await page.evaluate(async()=>{
  await supabaseClient.auth.getSession();
  currentUser={id:'jayden'};
  blockedCollectorIds.clear();
  sellerRatingHtml=async()=>''; // isolated UI test: no external ratings
 });
}

async function stubProfile(page,blocked){
 await page.evaluate(blocked=>{
  supabaseClient.from=table=>{
   const q={select:()=>q,eq:()=>q,order:()=>q,limit:()=>q};
   q.maybeSingle=async()=>({data:table==='profiles'?{username:'Tanner',bio:'Sports collector',collection_links:[]}:table==='user_blocks'&&blocked?{blocked_id:'tanner'}:null,error:null});
   q.then=(resolve,reject)=>Promise.resolve({data:[],error:null}).then(resolve,reject);
   return q;
  };
 },blocked);
}

test('blocked profile never shows seller identity when block arrives from server',async({page})=>{
 await ready(page);
 await stubProfile(page,true);
 const outcome=await page.evaluate(()=>showPublicProfile('tanner'));
 expect(outcome).toBe('blocked');
 await expect(page.locator('#publicProfileContent')).toContainText('blocked');
 await expect(page.locator('#publicProfileContent')).not.toContainText('Tanner');
 await expect(page.locator('#publicProfileTitle')).toHaveCount(0);
});

test('an already-open seller profile is scrubbed when cached block is detected',async({page})=>{
 await ready(page);
 await page.evaluate(()=>{
  document.getElementById('publicProfileContent').innerHTML='<h2 id="publicProfileTitle">Tanner</h2><p>Old listing</p>';
  openModal('publicProfileModal');
  blockedCollectorIds.add('tanner');
 });
 const outcome=await page.evaluate(()=>showPublicProfile('tanner'));
 expect(outcome).toBe('blocked');
 await expect(page.locator('#publicProfileContent')).toContainText('blocked');
 await expect(page.locator('#publicProfileContent')).not.toContainText('Tanner');
 await expect(page.locator('#publicProfileContent')).not.toContainText('Old listing');
});

test('unblocked seller remains visible to an allowed buyer',async({page})=>{
 await ready(page);
 await stubProfile(page,false);
 await page.evaluate(()=>showPublicProfile('tanner'));
 await expect(page.locator('#publicProfileTitle')).toHaveText('@Tanner');
 await expect(page.locator('#publicProfileContent')).toContainText('Sports collector');
});
