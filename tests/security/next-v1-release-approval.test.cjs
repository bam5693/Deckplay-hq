'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {validateNextV1Release}=require('../../scripts/next-v1-release-approval.cjs');
const H='a'.repeat(64),A='b'.repeat(64),I='c'.repeat(40);
function fixture(){
 return {
  head:H,indexBlob:I,ownerApprovedSha:H,
  manifest:{environment:'production',sourceCommit:H,assetTreeHash:A,assets:{'index.html':H,'listing-editor.js':A,'sw.js':H}},
  gates:{
   blockers:[],approvedApplicationTree:I,productionSchemaVerified:true,previewAcceptanceVerified:true,rollbackVerified:true,
   ownerRiskWaiver:{approvedDateCentral:'2026-10-29',managedServiceRecoveryVerified:false},
   nextV1ReleaseApproval:{
    scope:'next-v1-full-bundle',ownerReviewedFullBundle:true,approvedAssetTreeHash:A,productionSchemaVerified:true,
    signedSellerBuyerJourneyVerified:true,independentCollectorUXVerified:true,
    productionDatabaseAuthRestoreVerified:true,storageFileBytesRestoredVerified:true,
    rollbackVerifiedForThisBundle:true,managedSupabaseServicesRecoveryVerified:true
   }
  }
 };
}
test('only a fully reviewed whole-asset release with exact manual commit approval passes',()=>{
 assert.deepEqual(validateNextV1Release(fixture()),{sha:H,assetTreeHash:A,assets:3});
});
test('October owner risk waivers do not authorize a new V1 full-bundle release',()=>{
 const x=fixture();delete x.gates.nextV1ReleaseApproval;
 assert.throws(()=>validateNextV1Release(x),/older PR5\/PR27 waivers cannot be reused/);
});
test('index.html approval by itself never authorizes different JS or service worker bytes',()=>{
 const x=fixture();x.manifest.assetTreeHash='d'.repeat(64);
 assert.throws(()=>validateNextV1Release(x),/full JS\/HTML\/PWA asset tree differs/);
});
test('owner cannot approve a commit other than exactly current main HEAD',()=>{
 const x=fixture();x.ownerApprovedSha='d'.repeat(64);
 assert.throws(()=>validateNextV1Release(x),/owner must manually approve exact/);
});
test('stale preview build manifest is rejected despite valid user approval',()=>{
 const x=fixture();x.manifest.sourceCommit='d'.repeat(64);
 assert.throws(()=>validateNextV1Release(x),/manifest does not match/);
});
test('publishing staged database assets as production is blocked',()=>{
 const x=fixture();x.manifest.environment='isolated-preview';
 assert.throws(()=>validateNextV1Release(x),/manifest does not match/);
});
test('independent collector UX remains required even when signed functional staging tests passed',()=>{
 const x=fixture();x.gates.nextV1ReleaseApproval.independentCollectorUXVerified=false;
 assert.throws(()=>validateNextV1Release(x),/independent collector/);
});
test('restoring database and image bytes does not falsely count as hosted Auth and Storage API recovery',()=>{
 const x=fixture();x.gates.nextV1ReleaseApproval.managedSupabaseServicesRecoveryVerified=false;
 assert.throws(()=>validateNextV1Release(x),/no new bundle-specific owner risk acceptance/);
});
test('an explicit new owner waiver must bind to the exact reviewed full bundle',()=>{
 const x=fixture();const a=x.gates.nextV1ReleaseApproval;
 a.managedSupabaseServicesRecoveryVerified=false;
 a.explicitOwnerManagedServiceWaiver={scope:'next-v1-full-bundle',approvedAssetTreeHash:'d'.repeat(64),ownerAcceptedRisk:true,reason:'Owner approves specific risks for release'};
 assert.throws(()=>validateNextV1Release(x),/no new bundle-specific/);
 a.explicitOwnerManagedServiceWaiver.approvedAssetTreeHash=A;
 assert.equal(validateNextV1Release(x).assets,3);
});
test('old approvals do not bypass new rollback signoff, schema review, or owner bundle review',()=>{
 for(const [key,pattern] of [
  ['rollbackVerifiedForThisBundle',/rollback has not been verified/],
  ['productionSchemaVerified',/production schema contract/],
  ['ownerReviewedFullBundle',/owner has not reviewed/],
  ['signedSellerBuyerJourneyVerified',/signed customer journey/],
  ['productionDatabaseAuthRestoreVerified',/database\/Auth records/],
  ['storageFileBytesRestoredVerified',/Storage object bytes/]
 ]){
  const x=fixture();x.gates.nextV1ReleaseApproval[key]=false;
  assert.throws(()=>validateNextV1Release(x),pattern);
 }
});
test('no existing blockers or malformed public assets are allowed',()=>{
 const x=fixture();x.gates.blockers=['missing production backup'];assert.throws(()=>validateNextV1Release(x),/existing release blockers/);
 const y=fixture();y.manifest.assets['sw.js']='not-a-sha';assert.throws(()=>validateNextV1Release(y),/public asset checksums/);
});
