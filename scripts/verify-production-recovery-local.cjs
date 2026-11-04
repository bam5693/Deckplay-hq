#!/usr/bin/env node
'use strict';
// Read-only, localhost-only restoration audit. Never connects to production.
const fs=require('node:fs');
const path=require('node:path');
const {spawnSync}=require('node:child_process');
const {verifyStorageBackup}=require('./backup-production-storage-private.cjs');
function localDatabaseURL(value){
 if(typeof value!=='string'||!value)throw Error('RECOVERY_DATABASE_URL is required');
 let url;try{url=new URL(value)}catch{throw Error('Invalid restore URL')}
 if(!['postgres:','postgresql:'].includes(url.protocol)||!['localhost','127.0.0.1','[::1]'].includes(url.hostname)||url.pathname==='/')throw Error('Refusing non-local restore target');
 return value;
}
function compareStorageObjects(a,b){
 if(!Array.isArray(a)||!Array.isArray(b))throw Error('Invalid inventory');
 const order=x=>x.map(y=>{
  if(typeof y.bucket!=='string'||typeof y.name!=='string')throw Error('Invalid object');
  return JSON.stringify([y.bucket,y.name]);
 }).sort();
 if(JSON.stringify(order(a))!==JSON.stringify(order(b)))throw Error('Restored Storage metadata does not match saved object names');
 return a.length;
}
function localQuery(sql){
 const url=localDatabaseURL(process.env.RECOVERY_DATABASE_URL);
 const r=spawnSync('psql',['-X','-A','-t','-v','ON_ERROR_STOP=1','-c',sql],{
  encoding:'utf8',maxBuffer:32*1024*1024,
  env:{...process.env,PGDATABASE:url},stdio:['ignore','pipe','pipe']
 });
 if(r.error||r.status!==0)throw Error('Could not validate isolated localhost database');
 return r.stdout.trim();
}
async function main(dir){
 if(!dir)throw Error('Usage: RECOVERY_DATABASE_URL=localhost-only node scripts/verify-production-recovery-local.cjs <storage-archive-dir>');
 const m=await verifyStorageBackup(dir);
 const raw=localQuery("select json_build_object('bucket',bucket_id,'name',name)::text from storage.objects where id is not null order by bucket_id,name");
 const objects=raw?raw.split('\n').map(line=>JSON.parse(line)):[];
 const count=compareStorageObjects(m.objects,objects);
 const counts=localQuery("select (select count(*) from auth.users)::text || ':' || (select count(*) from public.listings)::text");
 if(!/^\d+:\d+$/.test(counts))throw Error('Restored Auth or listings tables cannot be queried');
 console.log('PASS: '+count+' Storage file hashes and restored local DB metadata agree; Auth and Listings table access verified.');
 console.log('NOT full live recoverability: test hosted Storage API, login/RLS, images and release rollback separately.');
}
if(require.main===module)main(process.argv[2]).catch(e=>{console.error('Local recovery validation FAILED: '+e.message);process.exitCode=1});
module.exports={localDatabaseURL,compareStorageObjects};
