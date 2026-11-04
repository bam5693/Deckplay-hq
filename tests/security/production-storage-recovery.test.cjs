'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const crypto=require('node:crypto');
const {fingerprint,encoded,checkRows,verify,ORIGIN,SQL}=require('../../scripts/backup-production-storage-private.cjs');
function fixture(){
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'deckplay-private-recovery-'));
 fs.chmodSync(root,0o700);
 const dir=path.join(root,'storage-objects');
 fs.mkdirSync(dir,{mode:0o700});
 const bytes=Buffer.from('non-personal synthetic fixture');
 const item={bucket:'listing-images',name:'test/one.png',file:fingerprint('listing-images','test/one.png'),size:bytes.length,sha256:crypto.createHash('sha256').update(bytes).digest('hex')};
 fs.writeFileSync(path.join(dir,item.file),bytes,{mode:0o600});
 fs.writeFileSync(path.join(root,'storage-manifest.json'),JSON.stringify({version:1,project:'yffruutknztvdyioovmp',objects:[item]}),{mode:0o600});
 return {root,item,dir};
}
test('per-object paths are opaque hashed filenames, never user-controlled traversal',()=>{
 assert.match(fingerprint('b','../../evil'),/^[0-9a-f]{64}$/);
 assert.notEqual(fingerprint('b','a'),fingerprint('a','b'));
 assert.equal(encoded('listing-images','user/folder/card #1.png'),'listing-images/user/folder/card%20%231.png');
});
test('production is pinned and the query enumerates every Storage metadata object',()=>{
 assert.equal(ORIGIN,'https://yffruutknztvdyioovmp.supabase.co');
 assert.match(SQL,/from storage\.objects/i);
 assert.doesNotMatch(SQL,/limit\s+\d+/i);
});
test('duplicate or malformed metadata fails closed',()=>{
 assert.throws(()=>checkRows([{bucket:'a',name:'b'},{bucket:'a',name:'b'}]),/Duplicate/);
 assert.throws(()=>checkRows([{bucket:'',name:'valid'}]),/Invalid/);
 assert.throws(()=>checkRows([{bucket:'a',name:'a\0b'}]),/Invalid/);
});
test('offline verification proves expected inventory and all SHA-256 checksums',t=>{
 const {root}=fixture();t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 assert.deepEqual(verify(root),{count:1,bytes:30});
});
test('truncated or modified bytes fail; no partial package can be treated as verified',t=>{
 const {root,item,dir}=fixture();t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 fs.appendFileSync(path.join(dir,item.file),'tampered');
 assert.throws(()=>verify(root),/wrong size|checksum/);
});
test('missing files, injected files and wrong projects are rejected',t=>{
 const {root,item,dir}=fixture();t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 fs.writeFileSync(path.join(dir,'extra'),'extra');
 assert.throws(()=>verify(root),/inventory mismatch/);
 fs.unlinkSync(path.join(dir,'extra'));
 const manifestPath=path.join(root,'storage-manifest.json');
 const m=JSON.parse(fs.readFileSync(manifestPath,'utf8'));
 m.project='prrrzeelltmyugssqnzk';
 fs.writeFileSync(manifestPath,JSON.stringify(m));
 assert.throws(()=>verify(root),/wrong-project/);
});


const {assertLocalURL,verifyInventory}=require('../../scripts/verify-production-recovery-local.cjs');
test('recovery audit strictly rejects staging, production and deceptively similar remote DB hosts',()=>{
 for(const v of [
 'postgresql://postgres:pass@db.yffruutknztvdyioovmp.supabase.co:5432/postgres',
 'postgresql://postgres:pass@localhost.attacker.example:5432/recovery',
 'https://localhost/recovery',
 'postgresql://localhost/'
 ])assert.throws(()=>assertLocalURL(v),/Refusing|Invalid/);
 assert.equal(assertLocalURL('postgresql://postgres:pass@127.0.0.1:5432/recovery'),'postgresql://postgres:pass@127.0.0.1:5432/recovery');
});
test('local DB inventory reconciliation matches exact bucket and names but not order',()=>{
 const left=[{bucket:'listing-images',name:'a.jpg'},{bucket:'profile-avatars',name:'b.png'}];
 assert.deepEqual(verifyInventory(left,left.slice().reverse()),{count:2});
 assert.throws(()=>verifyInventory(left,[{bucket:'listing-images',name:'a.jpg'}]),/does not match/);
 assert.throws(()=>verifyInventory(left,[{bucket:'listing-images',name:'a.jpg'},{bucket:'profile-avatars',name:'other.png'}]),/does not match/);
});
