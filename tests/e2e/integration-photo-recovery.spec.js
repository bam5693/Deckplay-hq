const {test,expect}=require('@playwright/test');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const localPage=readFileSync(join(__dirname,'../../index.html'),'utf8');
async function openFixture(page,item){
 // Keep existing navigation checks independent of remote image servers.
 // A separate test below deliberately aborts one photo to verify recovery.
 await page.route('https://**/*',route=>route.request().isNavigationRequest()
  ?route.fulfill({status:200,contentType:'text/html',body:localPage})
  :route.request().resourceType()==='image'
  ?route.fulfill({status:200,contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScL/nwAAAABJRU5ErkJggg==','base64')})
  :route.abort());
 await page.goto('/');
 await page.evaluate(value=>showDetails(value),item);
}
test('T1.5 unavailable buyer photo has visible recovery and another photo still opens',async({page})=>{
 await openFixture(page,{n:'Synthetic photo recovery',p:15,c:'Trading Cards',imageUrls:[]});
 await page.route('https://example.test/broken.jpg',route=>route.abort());
 await page.evaluate(()=>showDetails({n:'Synthetic photo recovery',p:15,c:'Trading Cards',imageUrls:['https://example.test/broken.jpg','https://example.test/good.jpg']}));
 await expect(page.locator('.detail-photo-load-status')).toContainText('This photo could not load');
 await expect(page.locator('#detailZoomButton')).toBeHidden();
 await page.getByRole('button',{name:'Next listing photo'}).click();
 await expect(page.locator('#detailGalleryMain')).toHaveAttribute('src','https://example.test/good.jpg');
 await expect(page.locator('.detail-photo-load-status')).toBeHidden();
 await expect(page.locator('#detailZoomButton')).toBeVisible();
 await page.getByRole('button',{name:'Enlarge listing photo'}).click();
 await expect(page.locator('#detailPhotoZoom')).toBeVisible();
 await page.keyboard.press('Escape');
 await expect(page.locator('#detailPhotoZoom')).toHaveCount(0);
 await page.getByRole('button',{name:'Previous listing photo'}).click();
 await expect(page.locator('.detail-photo-load-status')).toContainText('This photo could not load');
 await expect(page.locator('#detailZoomButton')).toBeHidden();
});


test('T1.5 Jayden: one temporarily unavailable photo has a retry that restores zoom',async({page})=>{
 await openFixture(page,{n:'Synthetic TCG listing',p:19,c:'Trading Cards',imageUrls:[]});
 let attempts=0;
 await page.route('https://example.test/flaky.jpg',route=>{
  attempts++;
  if(attempts===1)return route.abort();
  return route.fulfill({status:200,contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScL/nwAAAABJRU5ErkJggg==','base64')});
 });
 await page.evaluate(()=>showDetails({n:'Synthetic TCG listing',p:19,c:'Trading Cards',imageUrls:['https://example.test/flaky.jpg']}));
 await expect(page.locator('.detail-photo-load-status')).toContainText('could not load');
 await expect(page.locator('#detailZoomButton')).toBeHidden();
 await expect(page.getByRole('button',{name:'Retry photo'})).toBeVisible();
 await page.getByRole('button',{name:'Retry photo'}).click();
 await expect(page.locator('#detailGalleryMain')).toHaveAttribute('src','https://example.test/flaky.jpg');
 await expect(page.locator('.detail-photo-load-status')).toBeHidden();
 await expect(page.getByRole('button',{name:'Retry photo'})).toBeHidden();
 await expect(page.locator('#detailZoomButton')).toBeVisible();
 expect(attempts).toBe(2);
 await page.getByRole('button',{name:'Enlarge listing photo'}).click();
 await expect(page.locator('#detailPhotoZoom')).toBeVisible();
});
