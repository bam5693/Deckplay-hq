'use strict';
// Run ONLY on a trusted local machine. Never log credentials or upload backups to CI.
// Supabase Postgres storage.objects contains metadata, not the actual object bytes.
const fs=require('node:fs');
const fsp=require('node:fs/promises');
const path=require('node:path');
const crypto=require('node:crypto');
const {execFileSync}=require('node:child_process');

const PROD='https://yffruutknztvdyioovmp.supabase.co';
const digest=data=>crypto.createHash('sha256').update(data).digest('hex');
function safePart(part){
 if(typeof part!=='string'||!part||part==='.'||part==='..'||/[\x00-\x1f\x7f\\/]/.test(part))throw Error('Unsafe object or bucket name');
 return part;
}
function safeObjectPath(name){
 if(typeof name!=='string'||name.startsWith('/')||name.includes('\\'))throw Error('Unsafe Storage path');
 return name.split('/').map(safePart).join('/');
}
async function request(base,key,method,endpoint,body,fetcher){
 const response=await fetcher(base+'/storage/v1/'+endpoint,{
  method,headers:{apikey:key,Authorization:'Bearer '+key,...(body?{'Content-Type':'application/json'}:{})},
  ...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(30000),redirect:'error'
 });
 if(!response.ok)throw Error('Storage API '+method+' failed with HTTP '+response.status);
 return response;
}
async function enumerateStorage(base,key,fetcher=fetch){
 // These are server-authorized Storage API calls, not public bucket URLs.
 const buckets=await (await request(base,key,'GET','bucket',null,fetcher)).json();
 if(!Array.isArray(buckets))throw Error('Bucket listing is not an array');
 const seenBuckets=new Set(),objects=[];
 for(const info of buckets){
  const bucket=safePart(info.id);
  if(seenBuckets.has(bucket))throw Error('Duplicate Storage bucket');
  seenBuckets.add(bucket);
  const seen=new Set();
  const crawl=async prefix=>{
   let offset=0;
   while(true){
    const page=await (await request(base,key,'POST','object/list/'+encodeURIComponent(bucket),{
     prefix,limit:100,offset,sortBy:{column:'name',order:'asc'}
    },fetcher)).json();
    if(!Array.isArray(page)||page.length>100)throw Error('Invalid Storage object page');
    for(const entry of page){
     const name=safePart(entry.name);
     const full=prefix?prefix+'/'+name:name;
     if(entry.id===null||entry.id===undefined){
      // Supabase returns null-id placeholder records for virtual folders.
      await crawl(full);
     }else{
      safeObjectPath(full);
      if(seen.has(full))throw Error('Duplicate Storage object or paginated overlap');
      seen.add(full);
      objects.push({bucket,name:full});
     }
    }
    if(page.length<100)break;
    offset+=page.length;
    if(offset>1000000)throw Error('Storage pagination guard exceeded');
   }
  };
  await crawl('');
 }
 objects.sort((a,b)=>a.bucket.localeCompare(b.bucket)||a.name.localeCompare(b.name));
 return {buckets:[...seenBuckets].sort(),objects};
}
async function verifyStorageBackup(dir){
 const manifest=JSON.parse(await fsp.readFile(path.join(dir,'storage-manifest.json'),'utf8'));
 if(manifest.format!==1||manifest.project!==PROD||!Number.isSafeInteger(manifest.expectedCount)||!Array.isArray(manifest.objects))throw Error('Invalid Storage manifest');
 if(manifest.expectedCount!==manifest.objects.length)throw Error('Storage metadata count does not match file inventory');
 const seen=new Set();
 for(const file of manifest.objects){
  const bucket=safePart(file.bucket),name=safeObjectPath(file.name),key=bucket+'/'+name;
  if(seen.has(key))throw Error('Duplicate object in backup');
  seen.add(key);
  const target=path.resolve(dir,'objects',bucket,...name.split('/'));
  const root=path.resolve(dir,'objects')+path.sep;
  if(!target.startsWith(root))throw Error('Storage path escaped local archive');
  const stat=await fsp.lstat(target);
  if(!stat.isFile()||stat.isSymbolicLink()||stat.size!==file.bytes)throw Error('Storage size mismatch for '+key);
  const hash=crypto.createHash('sha256');
  for await(const chunk of fs.createReadStream(target))hash.update(chunk);
  if(hash.digest('hex')!==file.sha256)throw Error('Storage checksum mismatch for '+key);
 }
 // Reject unlisted files, even if a manifest was edited to hide missing objects.
 async function traverse(folder){
  for(const entry of await fsp.readdir(folder,{withFileTypes:true})){
   if(entry.isSymbolicLink())throw Error('Symbolic links are not allowed in backups');
   const child=path.join(folder,entry.name);
   if(entry.isDirectory())await traverse(child);
   else if(entry.isFile()){
    const relative=path.relative(path.join(dir,'objects'),child).split(path.sep).join('/');
    if(!seen.has(relative))throw Error('Unlisted Storage file: '+relative);
   }else throw Error('Unsupported backup file type');
  }
 }
 await traverse(path.join(dir,'objects'));
 return manifest;
}
async function createStorageBackup({base=PROD,key,root,expectedCount,fetcher=fetch}){
 if(base!==PROD)throw Error('Refusing non-production project URL');
 if(typeof key!=='string'||key.length<30)throw Error('A local privileged Storage read key is required');
 if(!Number.isSafeInteger(expectedCount)||expectedCount<0)throw Error('Expected production metadata count required');
 if(!root)throw Error('Private local backup directory required');
 await fsp.mkdir(root,{recursive:true,mode:0o700});
 if((await fsp.lstat(root)).isSymbolicLink())throw Error('Refusing symlink backup root');
 const dir=await fsp.mkdtemp(path.join(root,'storage-bytes-'));
 try{
  await fsp.chmod(dir,0o700);
  const inventory=await enumerateStorage(base,key,fetcher);
  if(inventory.objects.length!==expectedCount)throw Error('Storage inventory '+inventory.objects.length+' differs from database metadata '+expectedCount);
  const manifest={format:1,project:PROD,createdAt:new Date().toISOString(),expectedCount,buckets:inventory.buckets,objects:[]};
  for(const item of inventory.objects){
   const segments=item.name.split('/').map(encodeURIComponent).join('/');
   const url='object/authenticated/'+encodeURIComponent(item.bucket)+'/'+segments;
   const response=await request(base,key,'GET',url,null,fetcher);
   // Never accept unexpected large downloads as safe archival output.
   const declared=Number(response.headers.get('content-length')||0);
   if(declared>50*1024*1024)throw Error('Storage object exceeds 50MB safety cap');
   const bytes=Buffer.from(await response.arrayBuffer());
   if(bytes.length>50*1024*1024)throw Error('Storage object exceeds 50MB safety cap');
   const target=path.join(dir,'objects',item.bucket,...item.name.split('/'));
   await fsp.mkdir(path.dirname(target),{recursive:true,mode:0o700});
   await fsp.writeFile(target,bytes,{flag:'wx',mode:0o600});
   manifest.objects.push({...item,bytes:bytes.length,sha256:digest(bytes)});
  }
  await fsp.writeFile(path.join(dir,'storage-manifest.json'),JSON.stringify(manifest,null,2)+'\n',{flag:'wx',mode:0o600});
  await verifyStorageBackup(dir);
  return {dir,count:manifest.objects.length};
 }catch(error){await fsp.rm(dir,{recursive:true,force:true});throw error}
}
async function rehearseStorageRestore(source,destination){
 if(await fsp.stat(destination).then(()=>true,()=>false))throw Error('Recovery directory must not exist');
 const manifest=await verifyStorageBackup(source);
 await fsp.mkdir(destination,{recursive:false,mode:0o700});
 try{
  await fsp.cp(path.join(source,'objects'),path.join(destination,'objects'),{recursive:true,errorOnExist:true,force:false});
  await fsp.copyFile(path.join(source,'storage-manifest.json'),path.join(destination,'storage-manifest.json'),fs.constants.COPYFILE_EXCL);
  await verifyStorageBackup(destination);
  return {count:manifest.objects.length,destination};
 }catch(e){await fsp.rm(destination,{recursive:true,force:true});throw e}
}
async function main(){
 const [mode,...args]=process.argv.slice(2);
 if(mode==='verify'){const m=await verifyStorageBackup(args[0]);process.stdout.write('PASS: '+m.objects.length+' Storage files checksum-verified\n');return}
 if(mode==='rehearse'){const result=await rehearseStorageRestore(args[0],args[1]);process.stdout.write('PASS: '+result.count+' Storage files restored offline and reverified\n');return}
 if(mode!=='backup'||args.length!==1)throw Error('Usage: node script.cjs backup <private-dir> | verify <archive-dir> | rehearse <archive-dir> <new-empty-dir>');
 if(!process.env.DATABASE_URL)throw Error('DATABASE_URL must be provided privately for inventory comparison');
 const count=Number(execFileSync('psql',['-X','-tA','-v','ON_ERROR_STOP=1','-c','select count(*) from storage.objects where id is not null'],{encoding:'utf8',timeout:15000,env:{...process.env,PGDATABASE:process.env.DATABASE_URL}}).trim());
 const result=await createStorageBackup({key:process.env.SUPABASE_SERVICE_ROLE_KEY,root:args[0],expectedCount:count});
 process.stdout.write('PASS: '+result.count+' actual Storage file bytes backed up and verified at '+result.dir+'\n');
 process.stdout.write('OFFLINE REHEARSAL REQUIRED: run rehearse to an empty local directory; protect this private backup.\n');
}
if(require.main===module)main().catch(e=>{process.stderr.write('Storage backup failed: '+e.message+'\n');process.exitCode=1});
module.exports={enumerateStorage,verifyStorageBackup,createStorageBackup,rehearseStorageRestore,safeObjectPath};
