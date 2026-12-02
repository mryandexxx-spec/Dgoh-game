import assert from 'node:assert/strict';
import { classify } from '../../tools/ci-policy.mjs';
import { commandsFor } from '../../tools/ci-focused.mjs';
import { ART_CASES } from '../../tools/ci-art-scenarios.mjs';
import { atomicCommands, shardPlan, verifyShardPlan, commandsForShard,
  shardCompletion, verifyCompletions, MAX_SHARDS } from '../../tools/ci-focused-shards.mjs';

const focus=paths=>({...classify(paths,{focused:true}),fingerprint:'a'.repeat(64),behavior:'b'.repeat(64)});
const simple=focus(['dev/tools/ci-focused-shards.mjs']);
const broad=focus(['dev/src/ui/events.js','dev/src/core/save.js','dev/src/logic/economy.js',
  'dev/src/logic/battle/engine.js','dev/src/ui/overlays/squad-select.js',
  'dev/src/ui/battle/battle-ui.js','dev/src/styles/index.css','dev/src/ui/views/raid.js']);
const art='tests/ci/shop-art-browser.mjs';
for(const plan of [simple,broad,focus(['dev/src/logic/gear.js']),focus(['dev/src/ui/views/legend.js'])]) {
  const atomic=atomicCommands(plan), sharded=shardPlan(plan);
  assert.deepEqual(sharded,shardPlan(plan),'deterministic partition');
  assert.ok(sharded.shards.length<=MAX_SHARDS);
  assert.ok(sharded.shards.every(s=>s.indices.length));
  const all=sharded.shards.flatMap(s=>commandsForShard(plan,sharded,s.id));
  assert.deepEqual(all.map(JSON.stringify).sort(),atomic.map(JSON.stringify).sort());
  assert.equal(new Set(all.map(JSON.stringify)).size,all.length);
  assert.deepEqual(atomic.filter(([f])=>f!==art),commandsFor(plan).filter(([f])=>f!==art));
  const identity={fingerprint:plan.fingerprint,manifest_digest:'c'.repeat(64),source_sha:'d'.repeat(40),run_id:42,attempt:1};
  const receipts=sharded.shards.map(s=>shardCompletion(plan,sharded,s.id,commandsForShard(plan,sharded,s.id),identity));
  assert.ok(verifyCompletions(plan,sharded,receipts,identity));
  assert.ok(verifyCompletions(plan,sharded,[...receipts].reverse(),identity));
  assert.throws(()=>verifyCompletions(plan,sharded,receipts.slice(1),identity));
  assert.throws(()=>verifyCompletions(plan,sharded,[{...receipts[0],completed:[]},...receipts.slice(1)],identity));
  assert.throws(()=>verifyCompletions(plan,sharded,[{...receipts[0],identity:{...identity,attempt:2}},...receipts.slice(1)],identity));
  assert.throws(()=>verifyCompletions(plan,sharded,[{...receipts[0],identity:{...identity,manifest_digest:'e'.repeat(64)}},...receipts.slice(1)],identity));
  assert.throws(()=>verifyShardPlan(plan,{...sharded,shards:sharded.shards.slice(1)}));
  assert.throws(()=>commandsForShard(plan,sharded,sharded.shards.length));
  assert.throws(()=>shardCompletion(plan,sharded,0,[],identity));
  if(receipts.length>1) assert.throws(()=>verifyCompletions(plan,sharded,[receipts[0],...receipts.slice(1,-1),receipts[0]],identity));
}
const cases=atomicCommands(broad).filter(([f])=>f===art);
assert.equal(cases.length,ART_CASES.length*2);
for(const id of ART_CASES) for(const format of ['dist/pwa/index.html','dist/artifact.html'])
  assert.equal(cases.filter(([,a])=>a[0]===format&&a[1]==='--cases='+id).length,1);
assert.ok(shardPlan(broad).shards.length>1);
assert.throws(()=>shardPlan({...broad,systems:[]}));
console.log('PASS CI-OPT-G exact atomic command partition and shard coverage contracts');
