'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {spawnSync}=require('node:child_process');
const {localDatabaseURL,compareStorageObjects}=require('../../scripts/verify-production-recovery-local.cjs');
const script=path.resolve(__dirname,'../../scripts/backup-production-complete-private.sh');
test('recovery verifier accepts only disposable localhost PostgreSQL, never production or staging',()=>{
 assert.equal(localDatabaseURL('postgresql://postgres:p@127.0.0.1:5432/recovery'),'postgresql://postgres:p@127.0.0.1:5432/recovery');
 for(const value of ['postgresql://u:p@db.yffruutknztvdyioovmp.supabase.co/postgres','postgresql://u:p@db.prrrzeelltmyugssqnzk.supabase.co/postgres','postgresql://localhost.attacker.invalid/x','https://localhost/x','postgresql://localhost/']){
  assert.throws(()=>localDatabaseURL(value),/Refusing|Invalid/);
 }
});
test('recovered object names and bucket inventory are exactly matched independently of ordering',()=>{
 const a=[{bucket:'listing-images',name:'a.jpg'},{bucket:'profile-avatars',name:'b.png'}];
 assert.equal(compareStorageObjects(a,a.slice().reverse()),2);
 assert.throws(()=>compareStorageObjects(a,[{bucket:'listing-images',name:'a.jpg'}]),/does not match/);
 assert.throws(()=>compareStorageObjects(a,[{bucket:'listing-images',name:'a.jpg'},{bucket:'profile-avatars',name:'c.png'}]),/does not match/);
});
test('complete production backup refuses CI with no hosted credentials or live work',()=>{
 const r=spawnSync('bash',[script,'/definitely-not-created/deckplay-test'],{encoding:'utf8',env:{PATH:process.env.PATH,CI:'true',DATABASE_URL:'test',SUPABASE_SERVICE_ROLE_KEY:'test',DECKPLAY_WRITES_FROZEN:'YES'}});
 assert.notEqual(r.status,0);
 assert.match(r.stderr,/Refusing production backup in CI/);
});
test('complete backup rejects unconfirmed write freeze before touching any backups',()=>{
 const r=spawnSync('bash',[script,'/definitely-not-created/deckplay-test'],{encoding:'utf8',env:{PATH:process.env.PATH,DATABASE_URL:'test',SUPABASE_SERVICE_ROLE_KEY:'test'}});
 assert.notEqual(r.status,0);
 assert.match(r.stderr,/Refusing non-frozen production snapshot/);
});
test('production wrapper composes and verifies the existing staging-tested Storage exporter',()=>{
 const source=fs.readFileSync(script,'utf8');
 assert.match(source,/backup-production-private\.sh/);
 assert.match(source,/backup-production-storage-private\.cjs backup/);
 assert.match(source,/backup-production-storage-private\.cjs verify/);
 assert.match(source,/recovery-needs-restore\.txt/);
});
