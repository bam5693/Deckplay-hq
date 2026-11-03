const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const html=fs.readFileSync('index.html','utf8');
const start=html.indexOf('async function showPublicProfile(id){');
const end=html.indexOf('\n}',start)+2;
assert.ok(start>=0&&end>start,'profile handler exists');
const source=html.slice(start,end);
async function scenario({blocked=false,error=null,preblocked=false,blockDuringRating=false,switchAccountDuringRating=false,stopAtRating=false}={}){
 const content={_text:'',innerHTML:'',set textContent(value){this._text=value;this.innerHTML='';},get textContent(){return this._text;}};
 if(preblocked)content.innerHTML='<h2>SensitiveSeller</h2><p>Old listing</p>';
 const blocks=new Set(preblocked?['seller']:[]);
 let ratings=0;
 const chain=(result)=>new Proxy({}, {get:(_,key)=>key==='maybeSingle'||key==='limit'?async()=>result:()=>chain(result)});
 const db={profiles:{data:{username:'SensitiveSeller',collection_links:[]}},listings:{data:[]},wanted_posts:{data:[]},seller_follows:{data:null},user_blocks:{data:blocked?{blocked_id:'seller'}:null,error}};
 const ctx={publicProfileVersion:0,currentUser:{id:'viewer'},blockedCollectorIds:blocks,document:{getElementById:()=>content},openModal:()=>{},toast:()=>{},supabaseClient:{from:table=>chain(db[table])},sellerRatingHtml:async()=>{ratings++;if(stopAtRating)throw new Error('unblocked-rating-reached');if(blockDuringRating)blocks.add('seller');if(switchAccountDuringRating)ctx.currentUser={id:'other-viewer'};return ''},safeImageUrl:()=>'',escapeHtml:x=>String(x),publicCollectionHtml:()=>'',console};
 vm.createContext(ctx);vm.runInContext(source+';globalThis.run=showPublicProfile;',ctx);
 const status=await ctx.run('seller').catch(err=>{if(stopAtRating&&err.message==='unblocked-rating-reached')return 'rating-reached';throw err});
 return {status,content,ratings};
}
test('cold-cache authoritative block hides seller identity and listings',async()=>{
 const x=await scenario({blocked:true});
 assert.equal(x.status,'blocked');assert.match(x.content.textContent,/blocked/i);
 assert.doesNotMatch(x.content.innerHTML,/SensitiveSeller/);assert.equal(x.ratings,0);
});
test('block lookup error fails closed without showing a seller',async()=>{
 const x=await scenario({error:{message:'offline'}});
 assert.equal(x.status,'blocked');assert.match(x.content.textContent,/retry/i);
 assert.doesNotMatch(x.content.innerHTML,/SensitiveSeller/);assert.equal(x.ratings,0);
});
test('cached block clears an already-open stale seller profile before returning',async()=>{
 const x=await scenario({preblocked:true});
 assert.equal(x.status,'blocked');
 assert.match(x.content.textContent,/blocked/i);
 assert.equal(x.content.innerHTML,'');
 assert.doesNotMatch(x.content.textContent,/SensitiveSeller|Old listing/);
 assert.equal(x.ratings,0);
});

test('block applied while rating loads prevents late profile render',async()=>{
 const x=await scenario({blockDuringRating:true});
 assert.equal(x.content.innerHTML,'');
 assert.equal(x.ratings,1);
 assert.equal(x.status,undefined);
});

test('account switch while rating loads cannot reveal prior account profile',async()=>{
 const x=await scenario({switchAccountDuringRating:true});
 assert.equal(x.content.innerHTML,'');
 assert.equal(x.ratings,1);
 assert.equal(x.status,undefined);
});

test('unblocked collector passes the authoritative privacy gate and reaches rating load',async()=>{
 const x=await scenario({stopAtRating:true});
 assert.equal(x.status,'rating-reached');
 assert.equal(x.ratings,1);
 assert.doesNotMatch(x.content.textContent,/blocked|could not verify/i);
});
