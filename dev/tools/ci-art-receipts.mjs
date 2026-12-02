// CI-OPT-D: immutable, non-transitive receipt for one ART case + one
// compiled format (both mandatory viewports). Only same-repo, same-PR,
// same-base failed runs may provide fresh evidence; no blanket job exemption.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { parse } from 'acorn';
import { simple } from 'acorn-walk';
import { ART_CASES, ART_DIR, parseArtCases } from './ci-art-scenarios.mjs';
import { git, ensureCommit, inputs, SHA } from './ci-inputs.mjs';
import { fetchArtifact } from './ci-archive.mjs';
const schema=1, script='tests/ci/shop-art-browser.mjs';
const formats=['dist/pwa/index.html','dist/artifact.html'];
const viewports=['844x390','667x375'];
const sha256=s=>crypto.createHash('sha256').update(s).digest('hex');
const validKey=s=>/^[a-f0-9]{64}$/.test(s||'');
const slot=(id,artifact)=>JSON.stringify([id,artifact]);
const nameFor=attempt=>'dune-art-case-receipts-'+attempt;
// Legacy unsharded receipts remain readable; shard names are attempt-specific.
export function receiptShard(name,attempt){
 const base=nameFor(attempt);
 if(name===base)return null;
 if(!name.startsWith(base+'-'))return undefined;
 const suffix=name.slice(base.length+1);
 return /^(0|[1-9])$/.test(suffix)?Number(suffix):undefined;
}
const positiveInt=n=>Number.isSafeInteger(n)&&n>0;
const casePath=id=>ART_DIR+id+'.mjs';

// All tracked files, including version, workflow, lockfile, shared harness,
// product, assets and published baseline, are bound. The ONLY exclusion is
// the six other explicitly registered, independently imported case modules.
export function caseTreeKey(records,id){
 if(!ART_CASES.includes(id)||!Array.isArray(records))throw Error('Unknown ART case');
 const siblings=new Set(ART_CASES.filter(x=>x!==id).map(casePath));
 const sorted=records.filter(x=>!siblings.has(x.name)).sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0);
 if(!sorted.some(x=>x.name===casePath(id))||sorted.some(x=>!['100644','100755'].includes(x.mode)||!SHA.test(x.blob))||
    new Set(sorted.map(x=>x.name)).size!==sorted.length)throw Error('Invalid ART tracked inputs');
 return sha256(JSON.stringify(sorted));
}
function treeAt(ref,cwd){
 return git(['ls-tree','-r','-z','--full-tree',ref],cwd).split('\0').filter(Boolean).map(line=>{
  const [meta,name]=line.split('\t');const [mode,,blob]=meta.split(' ');return {mode,blob,name};
 });
}
export function isolatedModule(source){
 try{
  const ast=parse(source,{ecmaVersion:'latest',sourceType:'module'});
  if(ast.body.some(n=>n.type!=='ImportDeclaration'&&n.type!=='ExportDefaultDeclaration'))return false;
  const exports=ast.body.filter(n=>n.type==='ExportDefaultDeclaration');
  if(exports.length!==1||exports[0].declaration.type!=='FunctionDeclaration'||!exports[0].declaration.async)return false;
  if(ast.body.filter(n=>n.type==='ImportDeclaration').some(n=>!['node:assert/strict','node:path'].includes(n.source.value)))return false;
  let safe=true;
  simple(ast,{
   ImportExpression(){safe=false;},
   Identifier(n){if(['require','process','globalThis','__dirname','__filename','Buffer'].includes(n.name))safe=false;}
  });
  return safe;
 }catch{return false;}
}
export function artKey(treeKey,buildKey,environment,id,artifact){
 if(!validKey(treeKey)||!validKey(buildKey)||!ART_CASES.includes(id)||!formats.includes(artifact))throw Error('Invalid ART receipt key inputs');
 return sha256(JSON.stringify([schema,treeKey,buildKey,environment,id,artifact,viewports]));
}
export function expectedPasses(stdout,id,artifact){
 const prefix='PASS SHOP-ART '+path.basename(artifact)+' ';
 const rows=stdout.split('\n').filter(l=>l.startsWith('PASS SHOP-ART '));
 const expected=viewports.map(v=>prefix+v+' '+id+' ');
 if(rows.length!==expected.length||!expected.every(p=>rows.filter(l=>l.startsWith(p)&&/^\d+ms$/.test(l.slice(p.length).trim())).length===1))
  throw Error('Incomplete or unexpected ART viewport evidence: '+id+' '+artifact);
}
export function acceptCaseReceipt(receipt,run,self,identity,keys,priorKeys){
 if(!receipt||receipt.schema!==schema||receipt.repository!==identity.repo||
    receipt.run_id!==run.id||receipt.attempt!==run.run_attempt||receipt.head_sha!==run.head_sha||
    receipt.pr_number!==identity.pr||receipt.base_sha!==identity.base||
    !SHA.test(receipt.source_sha||'')||run.status!=='completed'||run.conclusion!=='failure'||
    run.event!=='pull_request'||run.workflow_id!==self.workflow_id||run.path!==self.path||
    run.head_repository?.full_name!==identity.repo||run.head_branch!==identity.branch||
    !positiveInt(run.id)||run.id===identity.run||!positiveInt(run.run_attempt)||!Array.isArray(receipt.entries))
  throw Error('Untrusted ART receipt identity');
 const seen=new Set(), accepted=new Map();
 for(const entry of receipt.entries){
  const k=slot(entry.id,entry.artifact);
  if(!ART_CASES.includes(entry.id)||!formats.includes(entry.artifact)||seen.has(k)||!validKey(entry.key)||
     !['fresh','inherited'].includes(entry.status)||typeof entry.reusable!=='boolean'||
     JSON.stringify(entry.viewports)!==JSON.stringify(viewports))throw Error('Malformed ART receipt entry');
  seen.add(k);
  // Never reuse inherited evidence transitively. Exact previous and current
  // keys must agree; the previous tree is independently fetched and hashed.
  if(entry.status==='fresh'&&entry.reusable&&keys.get(k)===entry.key&&priorKeys.get(k)===entry.key)
   accepted.set(k,entry);
 }
 return accepted;
}
function environment(){
 const chrome=process.env.CHROME_PATH||['/usr/bin/google-chrome','/usr/bin/chromium'].find(fs.existsSync);
 if(!chrome)throw Error('Chromium required');
 return {
  node:process.version, chrome:execFileSync(chrome,['--version'],{encoding:'utf8',timeout:10000}).trim(),
  image:process.env.ImageVersion||null, imageOS:process.env.ImageOS||null,
  os:process.platform, arch:process.arch, tz:Intl.DateTimeFormat().resolvedOptions().timeZone,
  locale:Intl.DateTimeFormat().resolvedOptions().locale,
  // GameClock/calendar can change at time boundaries. Bound reuse to a
  // single UTC hour; never carry a proof across the boundary.
  hour:new Date().toISOString().slice(0,13),
 };
}
function parentsOf(ref,cwd){
 return git(['cat-file','-p',ref],cwd).split('\n\n')[0].split('\n').filter(l=>l.startsWith('parent ')).map(l=>l.slice(7));
}
async function readReceipt(repo,artifact,token){
 const bytes=await fetchArtifact(repo,artifact.id,artifact.digest,token,1024*1024);
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'dune-art-proof-'));
 try{
  const file=path.join(dir,'proof.zip');fs.writeFileSync(file,bytes);
  if(execFileSync('unzip',['-Z1',file],{encoding:'utf8',timeout:5000,maxBuffer:1024*1024}).trim()!=='receipt.json')
   throw Error('Unexpected ART receipt archive');
  return JSON.parse(execFileSync('unzip',['-p',file,'receipt.json'],{encoding:'utf8',timeout:5000,maxBuffer:1024*1024}));
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
}
async function priorEvidence(identity,keys,buildKey,env,cwd){
 const inherited=new Map(), token=process.env.GITHUB_TOKEN;
 if(!identity.pr||!token||!env.image||!env.imageOS)return inherited;
 const api=async endpoint=>{
  const response=await fetch('https://api.github.com/repos/'+identity.repo+endpoint,
   {headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github+json'},signal:AbortSignal.timeout(10000)});
  if(!response.ok)throw Error('ART evidence lookup: '+response.status);
  return response.json();
 };
 try{
  const self=await api('/actions/runs/'+identity.run);
  if(self.event!=='pull_request'||self.head_sha!==identity.head||self.head_branch!==identity.branch||
     self.head_repository?.full_name!==identity.repo)return inherited;
  const list=await api('/actions/workflows/'+self.workflow_id+'/runs?event=pull_request&status=failure&branch='+encodeURIComponent(identity.branch)+'&per_page=3');
  for(const run of list.workflow_runs||[]){
   if(run.id===identity.run||run.head_repository?.full_name!==identity.repo||run.head_branch!==identity.branch)continue;
   try{
    const {artifacts}=await api('/actions/runs/'+run.id+'/artifacts?per_page=100');
    const candidates=artifacts.filter(x=>receiptShard(x.name,run.run_attempt)!==undefined&&!x.expired&&x.size_in_bytes<1024*1024);
    if(!candidates.length)continue;
    if(candidates.length>10||new Set(candidates.map(a=>a.name)).size!==candidates.length||
       (candidates.length>1&&candidates.some(a=>receiptShard(a.name,run.run_attempt)===null)))
      throw Error('Ambiguous ART receipt artifacts');
    const collected=new Map(), slots=new Set();
    for(const a of candidates){
     const receipt=await readReceipt(identity.repo,a,token);
     const shard=receiptShard(a.name,run.run_attempt);
     if((shard===null?receipt.shard!==undefined:receipt.shard!==shard)||
        !SHA.test(receipt.source_sha||'')||receipt.base_sha!==identity.base||receipt.head_sha!==run.head_sha)
       throw Error('ART receipt shard/identity mismatch');
     ensureCommit(receipt.source_sha,cwd);
     const parents=parentsOf(receipt.source_sha,cwd);
     if(JSON.stringify(parents)!==JSON.stringify([identity.base,run.head_sha]))throw Error('ART prior merge identity mismatch');
     const records=treeAt(receipt.source_sha,cwd), priorKeys=new Map();
     for(const id of ART_CASES){
      if(!isolatedModule(git(['show',receipt.source_sha+':'+casePath(id)],cwd)))continue;
      const tk=caseTreeKey(records,id);
      for(const artifact of formats)priorKeys.set(slot(id,artifact),artKey(tk,buildKey,env,id,artifact));
     }
     const accepted=acceptCaseReceipt(receipt,run,self,identity,keys,priorKeys);
     for(const entry of receipt.entries){
      const k=slot(entry.id,entry.artifact);
      if(slots.has(k))throw Error('Duplicate ART evidence across shards');
      slots.add(k);
     }
     for(const [k,entry] of accepted)collected.set(k,{entry,run:run.id,artifact:a.id,digest:a.digest});
    }
    for(const [k,entry] of collected)if(!inherited.has(k))inherited.set(k,entry);
   }catch(error){console.log('ART evidence rejected, fresh run if required:',error.message);}
  }
 }catch(error){console.log('ART evidence unavailable, fresh run:',error.message);}
 return inherited;
}
export async function runWithArtReceipts(commands,{runner,log=console.log,shard}={}){
 if(shard!==undefined&&(!Number.isSafeInteger(shard)||shard<0||shard>=10))throw Error('Invalid ART shard');
 const run=runner||((file,args)=>execFileSync(process.execPath,[file,...args],{stdio:'inherit',env:process.env}));
 const expected=[];
 for(const [file,args] of commands)if(file===script){
  if(!formats.includes(args[0]))throw Error('Invalid ART format');
  for(const id of parseArtCases(args.slice(1)))expected.push({id,artifact:args[0]});
 }
 if(!expected.length){for(const [file,args] of commands)run(file,args);return;}
 // Non-CI/manual invocations retain the existing complete run.
 if(process.env.GITHUB_ACTIONS!=='true'||!process.env.GITHUB_EVENT_PATH){
  for(const [file,args] of commands)run(file,args);return;
 }
 const cwd=path.resolve('..'), event=JSON.parse(fs.readFileSync(process.env.GITHUB_EVENT_PATH,'utf8'));
 const identity={repo:process.env.GITHUB_REPOSITORY,run:Number(process.env.GITHUB_RUN_ID),
  attempt:Number(process.env.GITHUB_RUN_ATTEMPT),source:process.env.GITHUB_SHA,
  head:event.pull_request?.head?.sha||process.env.GITHUB_SHA,
  base:event.pull_request?.base?.sha||event.before,
  branch:event.pull_request?.head?.ref,pr:event.pull_request?.number||null};
 if(!identity.repo||!positiveInt(identity.run)||!positiveInt(identity.attempt)||!SHA.test(identity.source||'')||
    git(['rev-parse','HEAD'],cwd).trim()!==identity.source)throw Error('Invalid ART current checkout');
 if(event.pull_request&&(event.pull_request.head.repo?.full_name!==identity.repo||
    event.pull_request.base.repo?.full_name!==identity.repo||
    JSON.stringify(parentsOf(identity.source,cwd))!==JSON.stringify([identity.base,identity.head])))identity.pr=null;
 inputs(cwd);
 const records=treeAt(identity.source,cwd);
 const manifest=JSON.parse(fs.readFileSync('dist/ci-manifest.json','utf8'));
 if(manifest.provenance?.fingerprint!==inputs(cwd).fingerprint)throw Error('ART build provenance mismatch');
 const buildKey=sha256(JSON.stringify([manifest.version,manifest.cache,Object.entries(manifest.hashes).sort(([a],[b])=>a<b?-1:a>b?1:0)]));
 const env=environment(), keys=new Map(), reusable=new Set(), tks=new Map();
 for(const {id,artifact} of expected){
  const k=slot(id,artifact), tk=caseTreeKey(records,id);
  if(keys.has(k))throw Error('Duplicate ART case selection');
  keys.set(k,artKey(tk,buildKey,env,id,artifact));tks.set(id,tk);
  if(env.image&&env.imageOS&&isolatedModule(git(['show',identity.source+':'+casePath(id)],cwd)))reusable.add(k);
 }
 const prior=await priorEvidence(identity,new Map([...keys].filter(([k])=>reusable.has(k))),buildKey,env,cwd);
 const receipt={schema,repository:identity.repo,run_id:identity.run,attempt:identity.attempt,
  head_sha:identity.head,source_sha:identity.source,base_sha:identity.base,pr_number:identity.pr,
  ...(shard===undefined?{}:{shard}),entries:[]};
 const dir='ci-art-receipts', filename=path.join(dir,'receipt.json');
 fs.mkdirSync(dir,{recursive:true});
 const write=()=>{fs.writeFileSync(filename+'.tmp',JSON.stringify(receipt,null,2)+'\n');fs.renameSync(filename+'.tmp',filename);};
 write();
 const childEnv={...process.env};delete childEnv.GITHUB_TOKEN;
 for(const [file,args] of commands){
  if(file!==script){run(file,args);continue;}
  for(const id of parseArtCases(args.slice(1))){
   const artifact=args[0], k=slot(id,artifact), previous=prior.get(k);
   const stillSame=()=>JSON.stringify(environment())===JSON.stringify(env);
   if(previous&&stillSame()){
    receipt.entries.push({id,artifact,key:keys.get(k),status:'inherited',reusable:false,viewports,
     from_run:previous.run,from_artifact:previous.artifact,from_digest:previous.digest});
    write();log('REUSE ART',id,artifact,'from run',previous.run);continue;
   }
   let stdout;
   try{
    stdout=execFileSync(process.execPath,[file,artifact,'--cases='+id],
     {encoding:'utf8',stdio:['ignore','pipe','inherit'],maxBuffer:16*1024*1024,env:childEnv});
   }catch(error){if(error.stdout)process.stdout.write(error.stdout);throw error;}
   process.stdout.write(stdout);expectedPasses(stdout,id,artifact);
   receipt.entries.push({id,artifact,key:keys.get(k),status:'fresh',reusable:reusable.has(k)&&stillSame(),viewports});
   write();log('CERTIFIED ART',id,artifact);
  }
 }
 if(receipt.entries.length!==keys.size||receipt.entries.some(e=>keys.get(slot(e.id,e.artifact))!==e.key))
  throw Error('Incomplete current ART coverage');
 log('PASS ART receipt coverage',receipt.entries.length,'case/format pairs');
}
