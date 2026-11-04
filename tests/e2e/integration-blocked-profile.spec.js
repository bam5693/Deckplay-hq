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

test('account switch during delayed seller rating cannot render the prior buyer profile',async({page})=>{
 await ready(page);
 await stubProfile(page,false);
 await page.evaluate(()=>{
  sellerRatingHtml=()=>new Promise(resolve=>{window.resolveProfileRating=resolve});
  window.pendingSellerProfile=showPublicProfile('tanner');
 });
 await expect.poll(()=>page.evaluate(()=>typeof window.resolveProfileRating)).toBe('function');
 await page.evaluate(async()=>{
  currentUser={id:'another-buyer'};
  window.resolveProfileRating('');
  await window.pendingSellerProfile;
 });
 await expect(page.locator('#publicProfileTitle')).toHaveCount(0);
 await expect(page.locator('#publicProfileContent')).not.toContainText('Sports collector');
});

for(const theme of ['light','dark'])test('blocked cached seller data stays hidden in '+theme+' theme',async({page})=>{
 await ready(page);
 await page.evaluate(theme=>{
  document.documentElement.dataset.theme=theme;
  document.getElementById('publicProfileContent').innerHTML='<h2 id="publicProfileTitle">Tanner</h2><p>Private inventory</p>';
  openModal('publicProfileModal');
  blockedCollectorIds.add('tanner');
 },theme);
 expect(await page.evaluate(()=>showPublicProfile('tanner'))).toBe('blocked');
 await expect(page.locator('#publicProfileContent')).toContainText('blocked');
 await expect(page.locator('#publicProfileTitle')).toHaveCount(0);
 await expect(page.locator('#publicProfileContent')).not.toContainText('Private inventory');
});

for(const nextViewer of ['second-buyer',null])test('auth transition immediately closes and clears an already open collector profile for '+(nextViewer||'signout'),async({page})=>{
 await ready(page);
 await page.evaluate(()=>{
  document.getElementById('publicProfileContent').innerHTML='<h2 id="publicProfileTitle">Old seller</h2><p>Previous buyer-only collection</p>';
  openModal('publicProfileModal');
  // Keep this check focused on the actual auth callback, not unrelated live network refresh.
  loadBlockedCollectors=async()=>true;
  resetSavedListingsForAccount=()=>{};
  syncInboxDraftUser=()=>{};
  updateAccountUI=()=>{};
  startMessageUpdates=()=>{};
  startNotificationUpdates=()=>{};
  loadSavedListings=async()=>{};
  loadListings=async()=>{};
  loadWanted=async()=>{};
 },nextViewer);
 await expect(page.locator('#publicProfileModal')).toHaveClass(/open/);
 await page.evaluate(nextViewer=>applyDeckplayAuthSession('SIGNED_IN',nextViewer?{user:{id:nextViewer}}:null),nextViewer);
 await expect(page.locator('#publicProfileModal')).not.toHaveClass(/open/);
 await expect(page.locator('#publicProfileContent')).toBeEmpty();
 await expect(page.locator('#publicProfileTitle')).toHaveCount(0);
 await expect(page.locator('#publicProfileContent')).not.toContainText('Previous buyer-only collection');
});

test('auth transition invalidates a delayed collector lookup before it can render',async({page})=>{
 await ready(page);
 await stubProfile(page,false);
 await page.evaluate(()=>{
  loadBlockedCollectors=async()=>true;
  resetSavedListingsForAccount=()=>{};
  syncInboxDraftUser=()=>{};
  updateAccountUI=()=>{};
  startMessageUpdates=()=>{};
  startNotificationUpdates=()=>{};
  loadSavedListings=async()=>{};
  loadListings=async()=>{};
  loadWanted=async()=>{};
  sellerRatingHtml=()=>new Promise(resolve=>{window.resolveLateRating=resolve});
  window.pendingProfile=showPublicProfile('tanner');
 });
 await expect.poll(()=>page.evaluate(()=>typeof window.resolveLateRating)).toBe('function');
 await page.evaluate(async()=>{
  applyDeckplayAuthSession('SIGNED_IN',{user:{id:'different-buyer'}});
  window.resolveLateRating('');
  await window.pendingProfile;
 });
 await expect(page.locator('#publicProfileModal')).not.toHaveClass(/open/);
 await expect(page.locator('#publicProfileContent')).toBeEmpty();
 await expect(page.locator('#publicProfileTitle')).toHaveCount(0);
});

test('public profile stays hidden when authoritative block lookup is incomplete',async({page})=>{
 await ready(page);
 await page.evaluate(()=>{
  supabaseClient.from=table=>{
   const q={select:()=>q,eq:()=>q,order:()=>q,limit:()=>q};
   q.maybeSingle=async()=>({data:table==='profiles'?{username:'Tanner',bio:'Private profile'}:table==='user_blocks'?undefined:null,error:null});
   q.then=(resolve,reject)=>Promise.resolve({data:[],error:null}).then(resolve,reject);
   return q;
  };
 });
 const outcome=await page.evaluate(()=>showPublicProfile('tanner'));
 expect(outcome).toBe('blocked');
 await expect(page.locator('#publicProfileContent')).toContainText('Could not verify collector privacy. Please retry.');
 await expect(page.locator('#publicProfileTitle')).toHaveCount(0);
 await expect(page.locator('#publicProfileContent')).not.toContainText('Tanner');
 await expect(page.locator('#publicProfileContent')).not.toContainText('Private profile');
});
