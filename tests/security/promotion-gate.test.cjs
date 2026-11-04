const test=require('node:test');
const assert=require('node:assert/strict');
process.env.GITHUB_REPOSITORY='bam5693/Deckplay-hq';
process.env.PROMOTION_LANE='hotfix';
process.env.PROMOTION_SHA='a'.repeat(40);
const {validate}=require('../../scripts/verify-promotion.cjs');
const sha='a'.repeat(40);
function fixture() {
 const pr={state:'open',draft:false,base:{ref:'main'},head:{sha,repo:{full_name:'bam5693/Deckplay-hq'}},user:{login:'author'},changed_files:2,mergeable:true};
 const files=[{filename:'index.html'},{filename:'release/gates.json'}];
 const reviews=[{user:{login:'independent-reviewer'},state:'APPROVED',commit_id:sha,submitted_at:'2026-11-04T10:00:00Z'}];
 const checks=[{name:'Independent UX evidence present',status:'completed',conclusion:'success'},{name:'favorites',status:'completed',conclusion:'success'},{name:'Build isolated staging site',status:'completed',conclusion:'success'}];
 const commitStatus={state:'pending',statuses:[]};
 return {pr,files,reviews,checks,commitStatus};
}
test('accepts narrowly scoped reviewed green homepage hotfix',()=>assert.doesNotThrow(()=>validate(fixture())));
test('blocks stale approved SHA',()=>{const x=fixture();x.pr.head.sha='b'.repeat(40);assert.throws(()=>validate(x),/SHA/);});
test('blocks unready draft',()=>{const x=fixture();x.pr.draft=true;assert.throws(()=>validate(x),/ready/);});
test('blocks self-approval',()=>{const x=fixture();x.reviews[0].user.login='author';assert.throws(()=>validate(x),/distinct/);});
test('blocks old-head approval',()=>{const x=fixture();x.reviews[0].commit_id='b'.repeat(40);assert.throws(()=>validate(x),/exact-head/);});
test('blocks missing UX evidence',()=>{const x=fixture();x.checks=x.checks.filter(c=>c.name!=='Independent UX evidence present');assert.throws(()=>validate(x),/UX/);});
test('blocks missing Favorites evidence on homepage',()=>{const x=fixture();x.checks=x.checks.filter(c=>c.name!=='favorites');assert.throws(()=>validate(x),/Favorites/);});
test('blocks skipped CI checks',()=>{const x=fixture();x.checks[0].conclusion='skipped';assert.throws(()=>validate(x),/failed, pending/);});
test('blocks database migrations in live hotfix',()=>{const x=fixture();x.files[1].filename='supabase/migrations/001.sql';assert.throws(()=>validate(x),/disallowed/);});
test('blocks stale base and cross-repository PR',()=>{const x=fixture();x.pr.base.ref='test/staging-reporting';assert.throws(()=>validate(x),/target/);const y=fixture();y.pr.head.repo.full_name='someone/else';assert.throws(()=>validate(y),/Cross/);});

test('staging lane accepts ordinary reviewed changes but blocks workflow edits',()=>{
 const old=process.env.PROMOTION_LANE;
 process.env.PROMOTION_LANE='staging';
 delete require.cache[require.resolve('../../scripts/verify-promotion.cjs')];
 const {validate:stagingValidate}=require('../../scripts/verify-promotion.cjs');
 const x=fixture();
 x.pr.base.ref='test/staging-reporting';
 x.files=[{filename:'listing-editor.js'}];x.pr.changed_files=1;
 assert.doesNotThrow(()=>stagingValidate(x));
 x.files=[{filename:'.github/workflows/deploy.yml'}];
 assert.throws(()=>stagingValidate(x),/Sensitive/);
 process.env.PROMOTION_LANE=old;
});
