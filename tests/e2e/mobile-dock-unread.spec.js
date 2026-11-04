const {test,expect}=require('@playwright/test');

test('mobile Inbox dock announces unread counts and clears them when a session changes',async({page})=>{
 await page.setViewportSize({width:375,height:812});
 await page.goto('/');
 const inbox=page.locator('#mobileDock [data-dock="inbox"]');
 const dot=page.locator('#dockUnread');
 await expect(inbox).toHaveAttribute('aria-label','Inbox');
 await expect(dot).toBeHidden();

 // Simulate the already-verified unread badge, with no private network requests.
 await page.evaluate(()=>{
  const badge=document.getElementById('headerUnread');
  badge.textContent='1';badge.hidden=false;
 });
 await expect(dot).toBeVisible();
 await expect(inbox).toHaveAttribute('aria-label','Inbox, 1 unread message');

 // Updating an existing visible count must refresh the accessible name too.
 await page.evaluate(()=>{document.getElementById('headerUnread').textContent='2'});
 await expect(inbox).toHaveAttribute('aria-label','Inbox, 2 unread messages');

 await page.evaluate(()=>{document.getElementById('headerUnread').textContent='99+'});
 await expect(inbox).toHaveAttribute('aria-label','Inbox, 99 or more unread messages');

 // The account-boundary scrub hides the badge and removes the old count.
 await page.evaluate(()=>{
  const badge=document.getElementById('headerUnread');
  badge.hidden=true;badge.textContent='';
 });
 await expect(dot).toBeHidden();
 await expect(inbox).toHaveAttribute('aria-label','Inbox');
});
