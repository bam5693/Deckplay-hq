const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');

const html=fs.readFileSync('index.html','utf8');
const helper=html.match(/function resetWantedForAccount\(owner,epoch\)\{[\s\S]*?\n\}/)?.[0];
assert.ok(helper,'Wanted account reset helper must exist');

function reset(owner){
 const grid={innerHTML:'<article>Previous account blocked seller title</article>'};
 const context={
  wantedLoadVersion:5,wantedVisiblePosts:new Map([['post',{user_id:'old-user'}]]),
  wantedVisibleOwner:'old-user',wantedVisibleEpoch:8,wantedVisibleBlockedIds:new Set(['old-block']),
  document:{getElementById:id=>{assert.equal(id,'wantedGrid');return grid}}
 };
 vm.runInNewContext(helper+';resetWantedForAccount('+JSON.stringify(owner)+',9)',context);
 return {context,grid};
}

test('account switch immediately clears old Wanted content and invalidates its in-flight read',()=>{
 const {context,grid}=reset('next-user');
 assert.equal(context.wantedLoadVersion,6);
 assert.equal(context.wantedVisiblePosts.size,0);
 assert.equal(context.wantedVisibleOwner,'next-user');
 assert.equal(context.wantedVisibleEpoch,9);
 assert.equal(context.wantedVisibleBlockedIds.size,0);
 assert.doesNotMatch(grid.innerHTML,/Previous account blocked seller title/);
 assert.match(grid.innerHTML,/Checking Wanted privacy/);
});

test('sign-out clears old Wanted content from the screen',()=>{
 const {context,grid}=reset(null);
 assert.equal(context.wantedVisibleOwner,null);
 assert.equal(context.wantedVisiblePosts.size,0);
 assert.doesNotMatch(grid.innerHTML,/Previous account blocked seller title/);
});

test('auth identity transition invokes the synchronous Wanted reset before new reads',()=>{
 const start=html.indexOf('function syncInboxDraftUser(){');
 const end=html.indexOf('function rememberInboxDraft(){',start);
 assert.ok(start>=0&&end>start);
 const switchCode=html.slice(start,end);
 assert.match(switchCode,/resetWantedForAccount\(id,messageAccountVersion\)/);
});
