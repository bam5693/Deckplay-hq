const {test,expect}=require('@playwright/test');

const accounts=[
 ['seller','DECKPLAY_TEST_SELLER_EMAIL','DECKPLAY_TEST_SELLER_PASSWORD'],
 ['buyer','DECKPLAY_TEST_BUYER_EMAIL','DECKPLAY_TEST_BUYER_PASSWORD']
];

const isPrivateStaging=Boolean(process.env.DECKPLAY_STAGING_URL);
for(const [role,emailKey,passwordKey] of accounts){
 test(role+' can sign in through the normal protected login',async({page})=>{
  const email=process.env[emailKey],password=process.env[passwordKey];
  if(isPrivateStaging&&(!email||!password))throw Error('STAGING NOT VERIFIED: dedicated '+role+' credentials missing');
  test.skip(!email||!password,'LOCAL NOT CONFIGURED: dedicated account credentials absent');
  await page.goto('/',{waitUntil:'domcontentloaded',timeout:30000});
  if(isPrivateStaging){
   const actual=new URL(page.url()),expected=new URL(process.env.DECKPLAY_STAGING_URL);
   expect(actual.origin,'Staging login must never redirect to production').toBe(expected.origin);
  }
  const opener=await page.locator('#accountButton').isVisible()?page.locator('#accountButton'):page.locator('[data-dock="profile"]');
  await opener.click();
  await page.locator('#authEmail').fill(email);
  await page.locator('#authPassword').fill(password);
  // Never forge, disable, or bypass Turnstile. A challenge failure is an
  // unverified staging login, not a successful account-acceptance result.
  await expect(page.locator('#authSubmit')).toBeVisible();
  const captchaReady=await page.waitForFunction(
   ()=>typeof signupCaptchaToken!=='undefined'&&!!signupCaptchaToken,
   null,{timeout:20000}
  ).then(()=>true,()=>false);
  if(!captchaReady&&isPrivateStaging)throw Error('STAGING NOT VERIFIED: Turnstile did not complete; configure approved staging test keys');
  test.skip(!captchaReady,'LOCAL SKIPPED: Turnstile challenge not verified; no authenticated session was tested');
  await page.locator('#authSubmit').click();
  await expect(page.locator('#authModal')).not.toHaveClass(/open/,{timeout:20000});
  await expect.poll(()=>page.evaluate(()=>currentUser?.email)).toBe(email);
 });
}
