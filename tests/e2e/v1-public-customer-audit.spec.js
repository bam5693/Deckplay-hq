const {test,expect}=require('@playwright/test');
const fs=require('node:fs');

// Only the locally built, isolated staging-configured page is eligible.
// Do NOT point this at a deployed site, user credentials, or production.
const base=process.env.DECKPLAY_QA_BASE_URL;
const allowed=(()=>{try{const u=new URL(base);return u.protocol==='http:'&&u.hostname==='127.0.0.1'&&u.port==='8765'&&u.pathname==='/'}catch{return false}})();
test.skip(!allowed,'QA requires explicitly approved http://127.0.0.1:8765/ only');

async function visit(page){
 await page.route('**/*',route=>{
  const url=new URL(route.request().url());
  return url.origin==='http://127.0.0.1:8765'?route.continue():route.abort();
 });
 await page.goto(base,{waitUntil:'domcontentloaded'});
 await expect(page.locator('#market')).toBeAttached();
}
async function capture(page,info,scenario,theme){
 const file=info.outputPath(scenario+'-'+theme+'-'+info.project.name+'.png');
 await page.screenshot({path:file,animations:'disabled'});
 await info.attach(scenario+'-'+theme,{path:file,contentType:'image/png'});
 return file.split('/').pop();
}
async function checkControls(page){
 return page.evaluate(()=>{
  const nodes=[...document.querySelectorAll('button,a,input,select,textarea')].filter(el=>{
   const s=getComputedStyle(el),r=el.getBoundingClientRect();
   return !el.closest('[hidden]')&&s.display!=='none'&&s.visibility!=='hidden'&&r.width>0&&r.height>0;
  });
  return nodes.filter(el=>{const r=el.getBoundingClientRect();return r.left < -2||r.right > innerWidth+2})
    .map(el=>el.id||el.getAttribute('aria-label')||el.textContent.trim().slice(0,40)).slice(0,15);
 });
}
test('guest marketplace, home and sign-in boundaries remain navigable in light and dark',async({page},info)=>{
 const results=[];
 for(const theme of ['light','dark']){
  await visit(page);
  await page.evaluate(t=>document.documentElement.dataset.theme=t,theme);
  const mobile=info.project.name==='local-mobile';
  const market=mobile?page.locator('#mobileDock [data-dock="market"]'):page.locator('.cat[data-cat="All"]').first();
  await market.click();
  await expect(page.locator('#market')).toBeVisible();
  const overflow=await checkControls(page);
  expect(overflow,'Visible market controls should not be clipped horizontally').toEqual([]);
  const marketplaceScreenshot=await capture(page,info,'guest-marketplace',theme);
  const home=mobile?page.locator('#mobileDock [data-dock="home"]'):page.locator('#marketBackHome');
  await home.click();
  await expect(page.locator('body')).toHaveClass(/deckplay-home/);
  const homeScreenshot=await capture(page,info,'guest-home',theme);
  results.push({theme,viewport:info.project.name,marketplaceScreenshot,homeScreenshot,overflow,authenticated:false});
 }
 const out=info.outputPath('guest-navigation-evidence.json');
 fs.writeFileSync(out,JSON.stringify({scope:'guest local build only; no real auth, writes, or visual approval',results},null,2));
 await info.attach('guest-navigation-evidence',{path:out,contentType:'application/json'});
});

test('guest Sell requires sign-in and provides three nonoverlapping actions',async({page},info)=>{
 await visit(page);
 const mobile=info.project.name==='local-mobile';
 const sell=mobile?page.locator('#mobileDock [data-dock="sell"]'):page.locator('header [data-sell]');
 await sell.click();
 const dialog=page.locator('#authModal');
 await expect(dialog).toHaveClass(/open/);
 const controls=dialog.locator('#authForm .dialog-actions button');
 await expect(controls).toHaveCount(3);
 const rects=await controls.evaluateAll(els=>els.map(el=>{
  const r=el.getBoundingClientRect();
  return {name:el.textContent.trim(),left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height};
 }));
 const overlap=(a,b)=>Math.max(0,Math.min(a.right,b.right)-Math.max(a.left,b.left))
                          *Math.max(0,Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top));
 for(const r of rects){
  expect(r.width,r.name+' width').toBeGreaterThan(45);
  expect(r.height,r.name+' height').toBeGreaterThanOrEqual(36);
  expect(r.left,r.name+' off-screen left').toBeGreaterThanOrEqual(-2);
  expect(r.right,r.name+' off-screen right').toBeLessThanOrEqual(page.viewportSize().width+2);
 }
 for(let i=0;i<rects.length;i++)for(let j=i+1;j<rects.length;j++)
  expect(overlap(rects[i],rects[j]),rects[i].name+' and '+rects[j].name+' overlap').toBe(0);
 await capture(page,info,'guest-auth-actions','light');
 await controls.last().click();
 await expect(dialog).not.toHaveClass(/open/);
});

test('guest Inbox and Profile requests cannot silently reveal another account',async({page},info)=>{
 if(info.project.name!=='local-mobile')test.skip(true,'Desktop signed-in menu is not a guest destination');
 await visit(page);
 for(const destination of ['inbox','profile']){
  await page.locator('#mobileDock [data-dock="'+destination+'"]').click();
  await expect(page.locator('#authModal')).toHaveClass(/open/);
  await capture(page,info,'guest-'+destination+'-auth','light');
  await page.locator('#authModal [data-close="authModal"]').last().click();
  await expect(page.locator('#authModal')).not.toHaveClass(/open/);
 }
});
