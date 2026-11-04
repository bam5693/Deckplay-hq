'use strict';
/**
 * Additional release gate for the NEXT V1 production bundle.
 * An old approved index.html or historic risk waiver is not permission to
 * deploy independently changed JS, CSS, service worker, or other public assets.
 * Caller must separately check main branch and owner-entered exact HEAD SHA.
 */
const SHA256=/^[a-f0-9]{64}$/;
function requireTrue(condition,reason){if(!condition)throw Error('Next V1 release BLOCKED: '+reason)}
function validateNextV1Release({gates,manifest,head,indexBlob,ownerApprovedSha}){
 requireTrue(gates&&typeof gates==='object','release gates file missing');
 requireTrue(Array.isArray(gates.blockers),'release blockers are not an array');
 requireTrue(gates.blockers.length===0,'existing release blockers remain: '+gates.blockers.join('; '));
 requireTrue(gates.productionSchemaVerified===true&&gates.previewAcceptanceVerified===true&&gates.rollbackVerified===true,'existing schema, preview or rollback gates not verified');
 requireTrue(gates.approvedApplicationTree===indexBlob,'previously approved index.html changed');
 requireTrue(SHA256.test(head)&&ownerApprovedSha===head,'owner must manually approve exact current main commit SHA');
 requireTrue(manifest&&manifest.environment==='production'&&manifest.sourceCommit===head,'built production manifest does not match current main HEAD');
 requireTrue(SHA256.test(manifest.assetTreeHash),'complete public asset hash is missing');
 requireTrue(manifest.assets&&Object.keys(manifest.assets).length>1,'production build is missing its public assets');
 requireTrue(Object.values(manifest.assets).every(value=>SHA256.test(value)),'one or more public asset checksums are malformed');
 const approval=gates.nextV1ReleaseApproval;
 requireTrue(approval&&approval.scope==='next-v1-full-bundle','a distinct next-V1 approval record is required; older PR5/PR27 waivers cannot be reused');
 requireTrue(approval.ownerReviewedFullBundle===true,'owner has not reviewed the entire release asset bundle');
 requireTrue(approval.approvedAssetTreeHash===manifest.assetTreeHash,'full JS/HTML/PWA asset tree differs from the exact reviewed bundle');
 requireTrue(approval.productionSchemaVerified===true,'production schema contract is not verified for this release');
 requireTrue(approval.signedSellerBuyerJourneyVerified===true,'signed customer journey acceptance is not complete');
 requireTrue(approval.independentCollectorUXVerified===true,'independent collector/mobile UX acceptance is missing');
 requireTrue(approval.productionDatabaseAuthRestoreVerified===true,'real production database/Auth records have not been restored and verified');
 requireTrue(approval.storageFileBytesRestoredVerified===true,'actual Storage object bytes have not been restored and verified');
 requireTrue(approval.rollbackVerifiedForThisBundle===true,'this exact release rollback has not been verified');
 if(approval.managedSupabaseServicesRecoveryVerified!==true){
  const waiver=approval.explicitOwnerManagedServiceWaiver;
  requireTrue(waiver?.scope==='next-v1-full-bundle'&&waiver?.approvedAssetTreeHash===manifest.assetTreeHash&&waiver?.ownerAcceptedRisk===true&&typeof waiver?.reason==='string'&&waiver.reason.trim().length>=20,
   'managed Auth/Storage API recovery is unverified, and no new bundle-specific owner risk acceptance exists');
 }
 return {sha:head,assetTreeHash:manifest.assetTreeHash,assets:Object.keys(manifest.assets).length};
}
module.exports={validateNextV1Release};
