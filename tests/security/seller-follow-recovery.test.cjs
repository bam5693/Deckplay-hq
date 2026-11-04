const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const source = fs.readFileSync(path.resolve(__dirname, '../../index.html'), 'utf8');
const start = source.indexOf('const follow=e.target.closest("[data-follow-profile]")');
const end = source.indexOf('}const report=e.target.closest("[data-report-profile]")', start);
assert.ok(start >= 0 && end > start, 'Find the actual T4.1 follow click handler');
const snippet = source.slice(start, end + 1);
function fixture({write, read, initialFollowing=false, uncertain}={}) {
 let writes=0, reads=0, reloads=0; const notices=[];
 const unresolved=uncertain||new Set();
 const button={disabled:false,isConnected:true,textContent:unresolved.has(JSON.stringify(['buyer',1,'seller']))?'Check follow status':'Follow seller',setAttribute(){},removeAttribute(){}};
 let requestKind='read';const query={};
 query.select=()=>{requestKind='read';return query};
 query.insert=()=>{requestKind='write';return query};
 query.delete=()=>{requestKind='write';return query};
 for(const method of ['eq','maybeSingle'])query[method]=()=>query;
 const ctx={currentUser:{id:'buyer'},id:'seller',followUnavailable:false,blockedCollectorIds:new Set(),isFollowing:initialFollowing,messageAccountVersion:1,
  uncertainProfileFollowChanges:unresolved,supabaseClient:{from:()=>query},toast:value=>notices.push(value),showPublicProfile:async()=>{reloads++},openModal:()=>{},current:()=>true,
  readMarketplaceRequest:async()=>{if(requestKind==='write'){writes++;return write?write(writes):{error:null}}reads++;return read?read(reads):{data:{seller_id:'seller'},error:null}},
  publicProfileRead:async()=>{reads++;return read?read(reads):{data:{seller_id:'seller'},error:null}}};
 const factory=new Function('ctx', 'const {currentUser,id,followUnavailable,blockedCollectorIds,isFollowing,supabaseClient,readMarketplaceRequest,publicProfileRead,toast,showPublicProfile,openModal,current}=ctx;let messageAccountVersion=ctx.messageAccountVersion;const uncertainProfileFollowChanges=ctx.uncertainProfileFollowChanges;const followKey=JSON.stringify([currentUser.id,messageAccountVersion,id]);let followStatusUncertain=uncertainProfileFollowChanges.has(followKey);const action=async e=>{' + snippet + '};return {action,setEpoch:n=>messageAccountVersion=n};');
 const handler=factory(ctx),event={target:{closest:selector=>selector==='[data-follow-profile]'?button:null}};
 return {click:()=>handler.action(event),setEpoch:handler.setEpoch,button,notices,uncertain:unresolved,stats:()=>({writes,reads,reloads})};
}
test('T4.1 timed-out follow never retries the mutation blindly; check status only',async()=>{
 const h=fixture({write:()=>{throw Error('timeout')}});
 await h.click();assert.equal(h.button.textContent,'Check follow status');assert.deepEqual(h.stats(),{writes:1,reads:0,reloads:0});
 await h.click();assert.deepEqual(h.stats(),{writes:1,reads:1,reloads:1});
});
test('T4.1 unconfirmed follow write never announces success or invites an opposite action',async()=>{
 const h=fixture({read:()=>({data:null,error:null})});
 await h.click();assert.equal(h.button.textContent,'Check follow status');assert.match(h.notices.join(' '),/not confirmed/);assert.deepEqual(h.stats(),{writes:1,reads:1,reloads:0});
});
test('T4.1 confirmed follow and unfollow use owner-scoped readback',async()=>{
 const followed=fixture();await followed.click();assert.equal(followed.notices.length,1);
 const unfollowed=fixture({initialFollowing:true,read:()=>({data:null,error:null})});await unfollowed.click();assert.match(unfollowed.notices[0],/unfollowed/);
});
test('T4.1 a changed login epoch cannot paint stale follow success',async()=>{
 let release;const h=fixture({write:()=>new Promise(resolve=>{release=resolve})});
 const pending=h.click();h.setEpoch(2);release({error:null});await pending;
 assert.deepEqual(h.stats(),{writes:1,reads:0,reloads:0});assert.equal(h.notices.length,0);
});

test('T4.1 timed-out follow stays uncertain across closing and reopening the same collector',async()=>{
 const unresolved=new Set();
 const first=fixture({uncertain:unresolved,write:()=>{throw Error('timeout')}});
 await first.click();
 assert.equal(first.stats().writes,1);
 assert.equal(unresolved.size,1);
 const reopened=fixture({uncertain:unresolved});
 assert.equal(reopened.button.textContent,'Check follow status');
 await reopened.click();
 assert.deepEqual(reopened.stats(),{writes:0,reads:1,reloads:1});
 assert.equal(unresolved.size,0);
 assert.match(first.notices.join(' '),/not confirmed/);
 assert.match(source,/followStatusNeedsCheck\?"Check follow status"/);
});
test('T4.1 reopening while a follow write is still pending checks status instead of duplicating',async()=>{
 const unresolved=new Set();
 let finish;
 const first=fixture({uncertain:unresolved,write:()=>new Promise(resolve=>{finish=resolve})});
 const pending=first.click();
 assert.equal(unresolved.size,1,'mark pending before awaiting write');
 const reopened=fixture({uncertain:unresolved});
 await reopened.click();
 assert.deepEqual(reopened.stats(),{writes:0,reads:1,reloads:1});
 finish({error:null});
 await pending;
 assert.equal(first.stats().writes,1);
});
