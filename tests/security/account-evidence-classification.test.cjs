const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');

// Execute the existing account-test registration in a restricted VM with a fake
// Playwright test/page, never real credentials, networks or production sessions.
const source=fs.readFileSync('tests/e2e/accounts.spec.js','utf8');
function register(env){
 const cases=[],skips=[];
 const testFn=(name,fn)=>cases.push({name,fn});
 testFn.skip=(condition,message)=>{if(condition){skips.push(message);throw Object.assign(Error('LOCAL SKIPPED'),{skip:true})}};
 const context={require:id=>{assert.equal(id,'@playwright/test');return {test:testFn,expect:()=>({toBe(){},toBeVisible(){},not:{toHaveClass(){}}})}},process:{env},URL,Error,Boolean};
 vm.runInNewContext(source,context,{filename:'accounts.spec.js',timeout:1000});
 assert.equal(cases.length,2);
 return {cases,skips};
}
function pageFor({captcha=true}={}){
 const events=[];
 const locator=()=>({isVisible:async()=>true,click:async()=>{},fill:async()=>{},not:{toHaveClass:async()=>{}}});
 return {events,
  goto:async()=>{},
  url:()=> 'https://deckplay-hq-staging.cstivers56.workers.dev/',
  locator,
  waitForFunction:async()=>{events.push('captcha');if(!captcha)throw Error('Timed out waiting for Turnstile');return true},
  evaluate:async()=> 'bot@deckplay.test'
 };
}
test('missing local credentials are explicitly skipped, never called signed acceptance',async()=>{
 const env={},h=register(env),p=pageFor();
 await assert.rejects(h.cases[0].fn({page:p}),e=>!!e.skip);
 assert.match(h.skips[0],/LOCAL NOT CONFIGURED/);
});
test('staging credentials missing fail rather than skip',async()=>{
 const env={DECKPLAY_STAGING_URL:'https://deckplay-hq-staging.cstivers56.workers.dev'},h=register(env),p=pageFor();
 await assert.rejects(h.cases[1].fn({page:p}),/STAGING NOT VERIFIED: dedicated buyer credentials missing/);
 assert.equal(h.skips.length,0);
});
test('local timed-out challenge yields a skip rather than Playwright timeout failure',async()=>{
 const env={DECKPLAY_TEST_SELLER_EMAIL:'bot@deckplay.test',DECKPLAY_TEST_SELLER_PASSWORD:'fixture-only'},h=register(env),p=pageFor({captcha:false});
 await assert.rejects(h.cases[0].fn({page:p}),e=>!!e.skip);
 assert.match(h.skips[0],/LOCAL SKIPPED: Turnstile/);
 assert.deepEqual(p.events,['captcha']);
});
test('staging timed-out challenge fails closed without skipping',async()=>{
 const env={DECKPLAY_STAGING_URL:'https://deckplay-hq-staging.cstivers56.workers.dev',DECKPLAY_TEST_SELLER_EMAIL:'bot@deckplay.test',DECKPLAY_TEST_SELLER_PASSWORD:'fixture-only'},h=register(env),p=pageFor({captcha:false});
 await assert.rejects(h.cases[0].fn({page:p}),/STAGING NOT VERIFIED: Turnstile did not complete/);
 assert.equal(h.skips.length,0);
});
