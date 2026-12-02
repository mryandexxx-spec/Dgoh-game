// CI-OPT-G: execution topology only. The existing selector remains the
// source of required commands. A shard may never select/exclude a test.
import { createHash } from 'node:crypto';
import { commandsFor } from './ci-focused.mjs';
import { ART_CASES, parseArtCases } from './ci-art-scenarios.mjs';

const ART = 'tests/ci/shop-art-browser.mjs';
const FORMATS = ['dist/pwa/index.html', 'dist/artifact.html'];
const SHA256 = /^[a-f0-9]{64}$/;
export const MAX_SHARDS = 10;
const TARGET_SECONDS = 240;
const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const key = ([file,args]) => JSON.stringify([file,args]);

// Initial conservative scheduling estimates, not selection rules. Calibrated
// from completed raid run 46951864019, not a promise of future duration.
const ART_COST = Object.freeze({shared:40,roster:85,shop:65,archive:65,expedition:90,combat:120,utility:50});
function estimate([file,args]) {
  if(file===ART) return ART_COST[args[1].slice(8)];
  if(/squad-art-browser/.test(file)) return 145;
  if(/ui02-unified-header|battle-result-art-browser/.test(file)) return 125;
  if(/hud01-resource/.test(file)) return 35;
  if(/checkpoint-acceptance|transfer-acceptance|storage-acceptance/.test(file)) return 60;
  if(/mandatory-boot-acceptance/.test(file)) return 40;
  if(/browser\.mjs$/.test(file)) return 60;
  return 30;
}

export function atomicCommands(plan) {
  const commands = [];
  for(const [file,args] of commandsFor(plan)) {
    if(file !== ART) { commands.push([file,[...args]]); continue; }
    if(!FORMATS.includes(args[0])) throw Error('Unrecognised ART format');
    for(const id of parseArtCases(args.slice(1))) {
      if(!ART_CASES.includes(id)) throw Error('Unregistered ART case');
      commands.push([file,[args[0],'--cases='+id]]);
    }
  }
  if(!commands.length || new Set(commands.map(key)).size !== commands.length)
    throw Error('Empty or duplicate focused command contract');
  return commands;
}

// Longest predicted test first, then original order for deterministic ties.
// Separate runners rather than competing Chromium processes on a single VM.
export function shardPlan(plan) {
  const commands = atomicCommands(plan);
  const items = commands.map((command,i)=>({i,seconds:estimate(command)}));
  if(items.some(x=>!Number.isSafeInteger(x.seconds)||x.seconds<=0)) throw Error('Invalid scheduling estimate');
  const total = items.reduce((sum,x)=>sum+x.seconds,0);
  const count = Math.min(MAX_SHARDS,items.length,Math.max(1,Math.ceil(total/TARGET_SECONDS)));
  const bins = Array.from({length:count},(_,id)=>({id,seconds:0,indices:[]}));
  items.sort((a,b)=>b.seconds-a.seconds||a.i-b.i);
  for(const item of items) {
    const bin = bins.reduce((a,b)=>b.seconds<a.seconds?b:a);
    bin.indices.push(item.i);
    bin.seconds += item.seconds;
  }
  const shards = bins.map(b=>({id:b.id,indices:b.indices.sort((a,b)=>a-b),estimate_seconds:b.seconds}));
  if(shards.some(b=>!b.indices.length)) throw Error('Empty shard');
  return {schema:1,command_digest:hash(commands),shards};
}
export function verifyShardPlan(plan, proposed) {
  const expected = shardPlan(plan);
  if(JSON.stringify(proposed)!==JSON.stringify(expected))
    throw Error('Missing, duplicate, reordered or unexpected shard contract');
  return expected;
}
export function commandsForShard(plan, proposed, id) {
  const verified=verifyShardPlan(plan,proposed);
  if(!Number.isSafeInteger(id)||id<0||id>=verified.shards.length) throw Error('Unknown shard id');
  return verified.shards[id].indices.map(i=>atomicCommands(plan)[i]);
}

// Each successful shard must attest every selected atomic command, exactly
// once, against the same checkout/build/run. No partial success receipt.
export function shardCompletion(plan, proposed, id, completed, identity) {
  const expected=commandsForShard(plan,proposed,id).map(key);
  if(!Array.isArray(completed)||JSON.stringify(completed.map(key))!==JSON.stringify(expected))
    throw Error('Incomplete or unexpected executed command coverage');
  if(!identity||!SHA256.test(identity.fingerprint||'')||
     !SHA256.test(identity.manifest_digest||'')||
     !/^[a-f0-9]{40}$/.test(identity.source_sha||'')||
     !Number.isSafeInteger(identity.run_id)||identity.run_id<=0||
     !Number.isSafeInteger(identity.attempt)||identity.attempt<=0||
     identity.fingerprint!==plan.fingerprint)
    throw Error('Invalid shard execution identity');
  return {schema:1,id,identity:{...identity},command_digest:proposed.command_digest,completed:expected};
}

export function verifyCompletions(plan, proposed, receipts, identity) {
  const verified=verifyShardPlan(plan,proposed);
  if(!Array.isArray(receipts)||receipts.length!==verified.shards.length)
    throw Error('Incomplete shard receipts');
  const seen=new Set();
  for(const receipt of receipts) {
    if(!receipt||seen.has(receipt.id)||!Number.isSafeInteger(receipt.id))
      throw Error('Duplicate or malformed shard receipt');
    seen.add(receipt.id);
    const expected=shardCompletion(plan,verified,receipt.id,commandsForShard(plan,verified,receipt.id),identity);
    if(JSON.stringify(receipt)!==JSON.stringify(expected))
      throw Error('Stale or incomplete shard receipt');
  }
  return true;
}
