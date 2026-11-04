'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
const {enumerateStorage,createStorageBackup,verifyStorageBackup,rehearseStorageRestore,safeObjectPath}=require('../../scripts/backup-production-storage-private.cjs');
const project='https://yffruutknztvdyioovmp.supabase.co';
const secret='local-test-privileged-key-not-for-use-on-servers';
function mockFetch(url,options={}){
 const u=new URL(url);
 assert.equal(u.origin,project);
 assert.equal(options.headers.apikey,secret);
 const p=u.pathname.replace('/storage/v1/','');
 const json=value=>new Response(JSON.stringify(value),{status:200,headers:{'content-type':'application/json'}});
 if(p==='bucket')return Promise.resolve(json([{id:'listing-images'},{id:'private-attachments'}]));
 if(p==='object/list/listing-images')return Promise.resolve(json([{id:null,name:'owner-a'}]));
 if(p==='object/list/private-attachments')return Promise.resolve(json([{id:'object-2',name:'evidence.bin'}]));
 if(p==='object/authenticated/listing-images/owner-a/photo.jpg')return Promise.resolve(new Response(Buffer.from('photo bytes')));
 if(p==='object/authenticated/private-attachments/evidence.bin')return Promise.resolve(new Response(Buffer.from('secret bytes')));
 if(p==='object/list/listing-images'&&JSON.parse(options.body).prefix==='owner-a')return Promise.resolve(json([{id:'object-1',name:'photo.jpg'}]));
 return Promise.resolve(new Response('Not found',{status:404}));
}
function fetcher(url,options){
 const p=new URL(url).pathname.replace('/storage/v1/','');
 if(p==='object/list/listing-images'&&JSON.parse(options.body).prefix==='owner-a')
  return Promise.resolve(new Response(JSON.stringify([{id:'object-1',name:'photo.jpg'}]),{status:200}));
 return mockFetch(url,options);
}
test('enumerates both public and private buckets including nested folder paths',async()=>{
 const list=await enumerateStorage(project,secret,fetcher);
 assert.equal(list.objects.length,2);
 assert.deepEqual(list.objects.map(x=>x.bucket+':'+x.name),['listing-images:owner-a/photo.jpg','private-attachments:evidence.bin']);
});
test('backs up bytes, verifies SHA256, and rehearses restore into an empty local target',async()=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'deckplay-storage-test-'));
 try{
  const result=await createStorageBackup({key:secret,root,expectedCount:2,fetcher});
  assert.equal(result.count,2);
  const manifest=await verifyStorageBackup(result.dir);
  assert.equal(manifest.objects.length,2);
  const recovery=path.join(root,'restored-offline');
  const restored=await rehearseStorageRestore(result.dir,recovery);
  assert.equal(restored.count,2);
  await assert.rejects(()=>rehearseStorageRestore(result.dir,recovery),/must not exist/);
  await fs.writeFile(path.join(recovery,'objects','listing-images','owner-a','photo.jpg'),'tampered');
  await assert.rejects(()=>verifyStorageBackup(recovery),/mismatch/);
 }finally{await fs.rm(root,{recursive:true,force:true})}
});
test('fails closed on unexpected metadata count and cleans up partial archive',async()=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'deckplay-storage-count-'));
 try{
  await assert.rejects(()=>createStorageBackup({key:secret,root,expectedCount:3,fetcher}),/differs from database metadata/);
  assert.deepEqual(await fs.readdir(root),[]);
 }finally{await fs.rm(root,{recursive:true,force:true})}
});
test('never allows path traversal or staging project as a production backup',async()=>{
 for(const name of ['../secrets','/root','bad\0name','a//b','a\\b'])assert.throws(()=>safeObjectPath(name),/Unsafe/);
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'deckplay-storage-guard-'));
 try{
  await assert.rejects(()=>createStorageBackup({base:'https://prrrzeelltmyugssqnzk.supabase.co',key:secret,root,expectedCount:0,fetcher}),/non-production/);
 }finally{await fs.rm(root,{recursive:true,force:true})}
});
