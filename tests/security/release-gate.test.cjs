const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('scripts/release-preflight.cjs','utf8');
const nextApproval=require('../../scripts/next-v1-release-approval.cjs');
const HEAD='a'.repeat(64),TREE='b'.repeat(64);
function run(overrides={}){
 const baseGates={
  approvedApplicationTree:'approved-index',productionSchemaVerified:true,previewAcceptanceVerified:true,rollbackVerified:true,blockers:[],
  nextV1ReleaseApproval:{
   scope:'next-v1-full-bundle',ownerReviewedFullBundle:true,approvedAssetTreeHash:TREE,productionSchemaVerified:true,
   signedSellerBuyerJourneyVerified:true,independentCollectorUXVerified:true,productionDatabaseAuthRestoreVerified:true,
   storageFileBytesRestoredVerified:true,rollbackVerifiedForThisBundle:true,managedSupabaseServicesRecoveryVerified:true
  }
 };
 const state={branch:'main',head:HEAD,index:'approved-index',approvedSHA:HEAD,gates:baseGates,
  manifest:{environment:'production',sourceCommit:HEAD,assetTreeHash:TREE,assets:{'index.html':HEAD,'sw.js':TREE}},
  ...overrides};
 const fakeFS={...fs,readFileSync:(file,...args)=>file==='release/gates.json'?JSON.stringify(state.gates):file==='dist-release/release-manifest.json'?JSON.stringify(state.manifest):fs.readFileSync(file,...args)};
 const child={execFileSync:(_cmd,args)=>args[0]==='branch'?state.branch:args[0]==='rev-parse'?(args[1].includes(':')?state.index:state.head):''};
 vm.runInNewContext(source,{require:name=>name==='node:fs'?fakeFS:name==='node:child_process'?child:name==='../release/assets.json'?require('../../release/assets.json'):name==='./next-v1-release-approval.cjs'?nextApproval:require(name),process:{argv:['node','release-preflight','--publish'],execPath:process.execPath,env:{DECKPLAY_APPROVED_RELEASE_SHA:state.approvedSHA}},console:{log(){}}});
}
test('publication refuses unresolved production schema, preview and recovery gates',()=>{
 for(const key of ['productionSchemaVerified','previewAcceptanceVerified','rollbackVerified'])
  assert.throws(()=>run({gates:{...fixtureGates(),[key]:false}}),/Next V1 release BLOCKED/);
});
function fixtureGates(){
 return {
  approvedApplicationTree:'approved-index',productionSchemaVerified:true,previewAcceptanceVerified:true,rollbackVerified:true,blockers:[],
  nextV1ReleaseApproval:{scope:'next-v1-full-bundle',ownerReviewedFullBundle:true,approvedAssetTreeHash:TREE,productionSchemaVerified:true,signedSellerBuyerJourneyVerified:true,independentCollectorUXVerified:true,productionDatabaseAuthRestoreVerified:true,storageFileBytesRestoredVerified:true,rollbackVerifiedForThisBundle:true,managedSupabaseServicesRecoveryVerified:true}
 };
}
test('publication refuses a nonempty blocker list',()=>assert.throws(()=>run({gates:{...fixtureGates(),blockers:['schema mismatch']}}),/schema mismatch/));
test('publication refuses staging and stale application approval',()=>{
 assert.throws(()=>run({branch:'test/staging-reporting'}),/restricted to main/);
 assert.throws(()=>run({index:'different-index'}),/previously approved index.html changed/);
});
test('publication requires the exact explicitly approved commit',()=>assert.throws(()=>run({approvedSHA:'old-sha'}),/owner must manually approve exact/));
test('publication gate accepts only a matching complete approval receipt',()=>assert.doesNotThrow(()=>run()));
test('old October gates cannot silently authorize the next V1 release',()=>{
 const gates=fixtureGates();delete gates.nextV1ReleaseApproval;
 assert.throws(()=>run({gates}),/older PR5\/PR27 waivers cannot be reused/);
});
