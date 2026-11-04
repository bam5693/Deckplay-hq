#!/usr/bin/env node
'use strict';
// Trusted LOCAL machine only. Never run with credentials in a CI job.
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const {spawnSync}=require('node:child_process');
const {once}=require('node:events');

const PROJECT='yffruutknztvdyioovmp';
const ORIGIN='https://'+PROJECT+'.supabase.co';
const SQL="select json_build_object('bucket',bucket_id,'name',name)::text from storage.objects order by bucket_id,name";
const fingerprint=(bucket,name)=>crypto.createHash('sha256').update(bucket+'\0'+name).digest('hex');
const encoded=(bucket,name)=>[bucket,...name.split('/')].map(encodeURIComponent).join('/');
const fail=msg=>{throw Error(msg)};
function safeFolder(folder){
 const absolute=path.resolve(folder);
 const stat=fs.lstatSync(absolute);
 if(!stat.isDirectory()||stat.isSymbolicLink())fail('Expected non-symlink private directory');
 if((stat.mode&0o077)!==0)fail('Backup directory must be chmod 700 before running');
 return absolute;
}
function rowsFromPostgres(){
 const database=process.env.DATABASE_URL;
 if(!database)fail('DATABASE_URL is required (keep credentials out of shell history and logs)');
 const result=spawnSync('psql',['-X','-A','-t','-v','ON_ERROR_STOP=1','-c',SQL],{
  encoding:'utf8',maxBuffer:32*1024*1024,
  env:{...process.env,PGDATABASE:database},stdio:['ignore','pipe','pipe']
 });
 if(result.error||result.status!==0)fail('Cannot query Storage metadata through trusted local PostgreSQL client');
 return result.stdout.trim()?result.stdout.trim().split('\n').map(line=>JSON.parse(line)):[];
}
function checkRows(rows){
 if(!Array.isArray(rows))fail('Invalid metadata inventory');
 const names=new Set();
 return rows.map(row=>{
  if(typeof row.bucket!=='string'||!row.bucket||typeof row.name!=='string'||!row.name||row.name.includes('\0'))fail('Invalid storage object metadata');
  const id=fingerprint(row.bucket,row.name);
  if(names.has(id))fail('Duplicate storage object');
  names.add(id);
  return {bucket:row.bucket,name:row.name,file:id};
 });
}
async function downloadOne(item,objectDir,key){
 const url=ORIGIN+'/storage/v1/object/authenticated/'+encoded(item.bucket,item.name);
 const response=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(120000),
  headers:{apikey:key,Authorization:'Bearer '+key,'Cache-Control':'no-cache'}});
 if(!response.ok||!response.body)fail('Storage download failed HTTP '+response.status+' (backup incomplete)');
 const target=path.join(objectDir,item.file);
 const out=fs.createWriteStream(target,{flags:'wx',mode:0o600});
 const hash=crypto.createHash('sha256');let bytes=0;
 try{
  for await(const chunk of response.body){
   hash.update(chunk);bytes+=chunk.length;
   if(!out.write(chunk))await once(out,'drain');
  }
  out.end();await once(out,'finish');
 }catch(error){out.destroy();throw error}
 return {...item,size:bytes,sha256:hash.digest('hex')};
}
function verify(root){
 const base=safeFolder(root);
 const manifestPath=path.join(base,'storage-manifest.json');
 const metadata=fs.lstatSync(manifestPath);
 if(!metadata.isFile()||metadata.isSymbolicLink())fail('Invalid manifest');
 const m=JSON.parse(fs.readFileSync(manifestPath,'utf8'));
 if(m.version!==1||m.project!==PROJECT||!Array.isArray(m.objects))fail('Invalid or wrong-project manifest');
 const expected=checkRows(m.objects);
 if(expected.length!==m.objects.length)fail('Manifest count mismatch');
 const objectDir=safeFolder(path.join(base,'storage-objects'));
 const actualFiles=fs.readdirSync(objectDir).sort();
 if(JSON.stringify(actualFiles)!==JSON.stringify(expected.map(x=>x.file).sort()))fail('Storage file count or inventory mismatch');
 let total=0;
 for(const item of m.objects){
  if(item.file!==fingerprint(item.bucket,item.name)||!/^[0-9a-f]{64}$/.test(item.sha256)||!Number.isSafeInteger(item.size)||item.size<0)fail('Corrupt manifest');
  const file=path.join(objectDir,item.file),stat=fs.lstatSync(file);
  if(!stat.isFile()||stat.isSymbolicLink()||stat.size!==item.size)fail('Backup file missing, modified or wrong size');
  const digest=crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
  if(digest!==item.sha256)fail('Storage checksum mismatch');
  total+=stat.size;
 }
 return {count:m.objects.length,bytes:total};
}
async function backup(root){
 if(process.env.DECKPLAY_SUPABASE_URL&&process.env.DECKPLAY_SUPABASE_URL!==ORIGIN)fail('Refusing to back up any project other than production');
 const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!key||key.length<20)fail('Production service-role key required in local environment; do not paste into chat or CI');
 const base=safeFolder(root);
 if(fs.existsSync(path.join(base,'storage-manifest.json'))||fs.existsSync(path.join(base,'storage-objects')))fail('Refusing to overwrite an existing backup');
 const rows=checkRows(rowsFromPostgres()),objectDir=path.join(base,'storage-objects');
 fs.mkdirSync(objectDir,{mode:0o700});
 const objects=[];
 for(const item of rows)objects.push(await downloadOne(item,objectDir,key));
 const m={version:1,project:PROJECT,created_at:new Date().toISOString(),objects};
 fs.writeFileSync(path.join(base,'storage-manifest.json'),JSON.stringify(m,null,2)+'\n',{flag:'wx',mode:0o600});
 return verify(base);
}
async function main(){
 const [command,root]=process.argv.slice(2);
 if(!['backup','verify'].includes(command)||!root)fail('Usage: node scripts/backup-production-storage-private.cjs backup|verify /absolute/private/backup/directory');
 const result=command==='backup'?await backup(root):verify(root);
 console.log('Storage '+command+' PASS: '+result.count+' object(s), '+result.bytes+' verified bytes (no object names printed)');
}
if(require.main===module)main().catch(error=>{console.error('Storage backup FAILED: '+error.message);process.exitCode=1});
module.exports={fingerprint,encoded,checkRows,verify,ORIGIN,SQL};
