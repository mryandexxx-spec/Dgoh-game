// CI-OPT-G: completion evidence for each isolated runner. The independent
// final gate recomputes the entire selected command set against the same build.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { git, inputs } from './ci-inputs.mjs';
import { commandsForShard, verifyShardPlan, shardCompletion, verifyCompletions } from './ci-focused-shards.mjs';
import { runWithArtReceipts } from './ci-art-receipts.mjs';
import { verifyEventPlan } from './ci-event-proof.mjs';
import { verifyScopedCssPlan, verifyFocusedPaths } from './ci-scoped-css-proof.mjs';

export const completionName=(attempt,id)=>'dune-focused-completion-'+attempt+'-'+id;
export function executionIdentity(plan,dev=process.cwd(),env=process.env) {
  const root=path.resolve(dev,'..');
  const current=inputs(root);
  const bytes=fs.readFileSync(path.join(dev,'dist/ci-manifest.json'));
  const manifest=JSON.parse(bytes);
  const source=git(['rev-parse','HEAD'],root).trim();
  const run=Number(env.GITHUB_RUN_ID),attempt=Number(env.GITHUB_RUN_ATTEMPT);
  if(env.GITHUB_ACTIONS!=='true'||source!==env.GITHUB_SHA||
     !Number.isSafeInteger(run)||run<=0||!Number.isSafeInteger(attempt)||attempt<=0||
     current.fingerprint!==plan.fingerprint||current.behavior!==plan.behavior||
     manifest.provenance?.fingerprint!==current.fingerprint||manifest.provenance?.behavior!==current.behavior||
     manifest.provenance?.source_sha!==source||manifest.provenance?.run_id!==run)
    throw Error('Focused execution checkout/build/run identity mismatch');
  return {fingerprint:current.fingerprint,manifest_digest:createHash('sha256').update(bytes).digest('hex'),
    source_sha:source,run_id:run,attempt};
}

export async function executeShard(plan,proposed,id,identity,execute) {
  const commands=commandsForShard(plan,proposed,id);
  // execute must reject on the first failed/missing command or ART evidence.
  // Never create a completion for partial execution.
  await execute(commands);
  return shardCompletion(plan,proposed,id,commands,identity);
}

export async function runCurrentShard(plan) {
  if(!/^(0|[1-9]\d*)$/.test(process.env.CI_SHARD_ID||''))throw Error('Missing/invalid shard id');
  const id=Number(process.env.CI_SHARD_ID),proposed=JSON.parse(process.env.CI_SHARD_PLAN||'null');
  if(plan.art_event_proof!==undefined||plan.scoped_css_proof!==undefined){
    const event=JSON.parse(fs.readFileSync(process.env.GITHUB_EVENT_PATH,'utf8'));
    verifyEventPlan(plan,process.env.GITHUB_EVENT_NAME,event,process.env.GITHUB_SHA);
    verifyScopedCssPlan(plan,process.env.GITHUB_EVENT_NAME,event,process.env.GITHUB_SHA);
  }
  const identity=executionIdentity(plan);
  const commands=commandsForShard(plan,proposed,id);
  console.log('Focused shard',id,'of',proposed.shards.length,commands.length,'atomic commands');
  const receipt=await executeShard(plan,proposed,id,identity,selected=>runWithArtReceipts(selected,{shard:id}));
  const after=executionIdentity(plan);
  if(JSON.stringify(after)!==JSON.stringify(identity))throw Error('Focused execution inputs changed');
  fs.mkdirSync('ci-focused-completion',{recursive:true});
  fs.writeFileSync('ci-focused-completion/completion.json',JSON.stringify(receipt,null,2)+'\n');
  console.log('PASS focused shard',id,receipt.completed.length,'commands');
}

export function readCompletions(dir,proposed,identity) {
  const expected=proposed.shards.map(s=>completionName(identity.attempt,s.id)).sort();
  const actual=fs.readdirSync(dir).sort();
  if(JSON.stringify(actual)!==JSON.stringify(expected))throw Error('Missing or unexpected focused receipt directories');
  return proposed.shards.map(s=>{
    const folder=path.join(dir,completionName(identity.attempt,s.id));
    if(!fs.lstatSync(folder).isDirectory()||JSON.stringify(fs.readdirSync(folder))!==JSON.stringify(['completion.json']))
      throw Error('Unexpected focused receipt directory');
    const file=path.join(folder,'completion.json');
    if(!fs.lstatSync(file).isFile()||fs.statSync(file).size>1024*1024)throw Error('Invalid focused receipt file');
    const receipt=JSON.parse(fs.readFileSync(file,'utf8'));
    if(receipt.id!==s.id)throw Error('Focused receipt filename/ID mismatch');
    return receipt;
  });
}

export function verifyCurrentShards(plan,proposed,dir='ci-focused-downloads') {
  verifyShardPlan(plan,proposed);
  const event=JSON.parse(fs.readFileSync(process.env.GITHUB_EVENT_PATH,'utf8'));
  verifyFocusedPaths(plan,process.env.GITHUB_EVENT_NAME,event,process.env.GITHUB_SHA);
  verifyEventPlan(plan,process.env.GITHUB_EVENT_NAME,event,process.env.GITHUB_SHA);
  verifyScopedCssPlan(plan,process.env.GITHUB_EVENT_NAME,event,process.env.GITHUB_SHA);
  const identity=executionIdentity(plan);
  const receipts=readCompletions(dir,proposed,identity);
  verifyCompletions(plan,proposed,receipts,identity);
  const proof={schema:1,identity,command_digest:proposed.command_digest,
    shards:receipts.length,commands:receipts.reduce((sum,r)=>sum+r.completed.length,0)};
  fs.writeFileSync('ci-focused-verified.json',JSON.stringify(proof,null,2)+'\n');
  console.log('PASS complete focused matrix:',proof.shards,'shards,',proof.commands,'atomic commands',proof.command_digest);
  return proof;
}
