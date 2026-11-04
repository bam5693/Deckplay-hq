#!/usr/bin/env node
'use strict';
// Read-only proof that an isolated local DB restore references the EXACT backed-up
// Storage objects. Does not claim live Supabase storage/API recovery.
const fs=require('node:fs');
const path=require('node:path');
const {spawnSync}=require('node:child_process');
const {fingerprint,verify}=require('./backup-production-storage-private.cjs');
function assertLocalURL(value){
 if(typeof value!=='string'||!value)throw Error('RECOVERY_DATABASE_URL is required');
 let parsed;try{parsed=new URL(value)}catch{throw Error('Invalid recovery database URL')}
 if(!['postgres:','postgresql:'].includes(parsed.protocol)||
   !['127.0.0.1','localhost','[::1]'].includes(parsed.hostname)||
   !parsed.pathname||parsed.pathname==='/')
  throw Error('Refusing non-local or missing recovery DB destination');
 return value;
}
function verifyInventory(expected,restored){
 if(!Array.isArray(expected)||!Array.isArray(restored))throw Error('Invalid Storage inventory');
 const ids=a=>a.map(x=>{
  if(!x||typeof x.bucket!=='string'||typeof x.name!=='string')throw Error('Invalid restored object');
  return fingerprint(x.bucket,x.name);
 }).sort();
 const a=ids(expected),b=ids(restored);
 if(JSON.stringify(a)!==JSON.stringify(b))throw Error('Restored Storage database metadata does not match the private backup');
 return {count:a.length};
}
function query(sql){
 const url=assertLocalURL(process.env.RECOVERY_DATABASE_URL);
 const result=spawnSync('psql',['-X','-A','-t','-v','ON_ERROR_STOP=1','-c',sql],{
  encoding:'utf8',maxBuffer:32*1024*1024,
  env:{...process.env,PGDATABASE:url},stdio:['ignore','pipe','pipe']
 });
 if(result.error||result.status!==0)throw Error('Unable to inspect isolated local restore');
 return result.stdout.trim();
}
function main(root){
 if(!root)throw Error('Usage: RECOVERY_DATABASE_URL=localhost-only node scripts/verify-production-recovery-local.cjs /private/package');
 const result=verify(root);
 const manifest=JSON.parse(fs.readFileSync(path.join(path.resolve(root),'storage-manifest.json'),'utf8'));
 const data=query("select json_build_object('bucket',bucket_id,'name',name)::text from storage.objects order by bucket_id,name");
 const rows=data?data.split('\n').map(line=>JSON.parse(line)):[];
 verifyInventory(manifest.objects,rows);
 // Confirm the restored Auth and marketplace schemas are queryable, without
 // revealing user identities or retrieving private records.
 const counts=query("select (select count(*) from auth.users)::bigint || ':' || (select count(*) from public.listings)::bigint");
 if(!/^[0-9]+:[0-9]+$/.test(counts))throw Error('Unable to validate restored Auth and listing tables');
 console.log('Local DB + Storage metadata verification PASS: '+result.count+' verified object byte archive(s), same object inventory in restored local PostgreSQL.');
 console.log('LIMITATION: still requires independent Storage API upload/download, restored auth/RLS acceptance and manual release signoff.');
}
if(require.main===module){
 try{main(process.argv[2])}catch(error){console.error('Local recovery audit FAILED: '+error.message);process.exitCode=1}
}
module.exports={assertLocalURL,verifyInventory};
