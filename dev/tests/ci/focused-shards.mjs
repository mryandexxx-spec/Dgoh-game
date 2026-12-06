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

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { checkGate } from '../../tools/ci-gate.mjs';
import { JOBS } from '../../tools/ci-policy.mjs';
import { executeShard, readCompletions, completionName } from '../../tools/ci-focused-execution.mjs';
import { receiptShard } from '../../tools/ci-art-receipts.mjs';

const proposal=shardPlan(broad);
const identity={fingerprint:broad.fingerprint,manifest_digest:'c'.repeat(64),source_sha:'d'.repeat(40),run_id:42,attempt:1};
const called=[];
const done=await executeShard(broad,proposal,0,identity,async commands=>called.push(...commands));
assert.deepEqual(called,commandsForShard(broad,proposal,0));
assert.deepEqual(done,shardCompletion(broad,proposal,0,called,identity));
await assert.rejects(()=>executeShard(broad,proposal,0,identity,async()=>{throw Error('test failed')}),/test failed/);
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'dune-focused-shards-'));
try{
  const receipts=proposal.shards.map(s=>shardCompletion(broad,proposal,s.id,commandsForShard(broad,proposal,s.id),identity));
  for(const receipt of receipts){
    const folder=path.join(dir,completionName(identity.attempt,receipt.id));
    fs.mkdirSync(folder);fs.writeFileSync(path.join(folder,'completion.json'),JSON.stringify(receipt));
  }
  assert.deepEqual(readCompletions(dir,proposal,identity),receipts);
  assert.throws(()=>readCompletions(dir,proposal,{...identity,attempt:2}));
  const first=path.join(dir,completionName(identity.attempt,0),'completion.json');
  fs.writeFileSync(first,JSON.stringify({...receipts[0],id:99}));
  assert.throws(()=>readCompletions(dir,proposal,identity),/filename/);
  fs.rmSync(path.dirname(first),{recursive:true});
  assert.throws(()=>readCompletions(dir,proposal,identity),/Missing/);
}finally{fs.rmSync(dir,{recursive:true,force:true});}
assert.equal(receiptShard('dune-art-case-receipts-2',2),null);
assert.equal(receiptShard('dune-art-case-receipts-2-0',2),0);
assert.equal(receiptShard('dune-art-case-receipts-2-9',2),9);
for(const name of ['dune-art-case-receipts-1-0','dune-art-case-receipts-2-10','dune-art-case-receipts-2-00','other'])
  assert.equal(receiptShard(name,2),undefined);
const needs=p=>({plan:{result:'success',outputs:{decision:JSON.stringify(p)}},
  'arch-strict':{result:'success'},'focused-shards':{result:p.scope==='focused'&&p.mode!=='reuse'?'success':'skipped'},
  ...Object.fromEntries(JOBS.map(k=>[k,{result:p.groups.includes(k)?'success':'skipped'}]))});
assert.equal(checkGate(needs(broad)).mode,'focused');
for(const result of ['skipped','cancelled','failure',undefined]){
  const n=needs(broad);n['focused-shards'].result=result;assert.throws(()=>checkGate(n),/focused-shards/);
}
const docs=classify(['README.md']);
assert.equal(checkGate(needs(docs)).mode,'docs');
const rogue=needs(docs);rogue['focused-shards'].result='success';assert.throws(()=>checkGate(rogue),/focused-shards/);
const missing=needs(broad);delete missing['focused-shards'];assert.throws(()=>checkGate(missing),/dependencies/);
const workflow=fs.readFileSync(new URL('../../../.github/workflows/validate-pwa.yml',import.meta.url),'utf8');
const matrix=workflow.split('\n  focused-shards:\n')[1].split('\n  pwa:\n')[0];
const gate=workflow.split('\n  gate:\n')[1].split('\n  deploy-pages:\n')[0];
assert.match(matrix,/fail-fast: false/);
assert.match(matrix,/shard: \$\{\{ fromJSON\(needs.plan.outputs.focused_matrix\) \}\}/);
assert.match(matrix,/CI_SHARD_PLAN: \$\{\{ needs.plan.outputs.focused_shards \}\}/);
assert.match(matrix,/if-no-files-found: error/);
assert.match(gate,/needs: \[[^\n]*focused-shards/);
assert.match(gate,/pattern: dune-focused-completion-\$\{\{ github.run_attempt \}\}-\*/);
assert.match(gate,/merge-multiple: false/);
assert.ok(gate.indexOf('node tools/ci-focused-verify.mjs')<gate.indexOf('node dev/tools/ci-receipt.mjs'));
console.log('PASS matrix status, exact current-attempt completion files and gate workflow contract');

// Actual successful RAID PR run 46951864019, not a synthetic broad test.
const raid=focus([
  "dev/CHANGES_STATUS.md",
  "dev/assets/ui/raid/storm.webp",
  "dev/assets/ui/raid/worm-front.webp",
  "dev/assets/ui/raid/worm-maw.webp",
  "dev/src/core/save.js",
  "dev/src/data/boss.js",
  "dev/src/logic/battle/engine.js",
  "dev/src/logic/battle/raid.js",
  "dev/src/logic/battle/turns.js",
  "dev/src/logic/daily.js",
  "dev/src/logic/economy.js",
  "dev/src/logic/gear-sources.js",
  "dev/src/logic/gear.js",
  "dev/src/styles/index.css",
  "dev/src/styles/raid-art.css",
  "dev/src/ui/battle/battle-ui.js",
  "dev/src/ui/events.js",
  "dev/src/ui/overlays/info.js",
  "dev/src/ui/overlays/squad-select.js",
  "dev/src/ui/recycler-screen.js",
  "dev/src/ui/views/raid.js",
  "dev/src/ui/views/shop.js",
  "dev/src/ui/wiring.js",
  "dev/tests/ci/arch02c-b2-transfer-acceptance.mjs",
  "dev/tests/ci/arch02c-b5a-daily-claims-acceptance.mjs",
  "dev/tests/ci/arch02c-b6c-feat-raid-acceptance.mjs",
  "dev/tests/ci/arch02d-b3-regen-clock-acceptance.mjs",
  "dev/tests/ci/find-mode-sources.mjs",
  "dev/tests/ci/raid2-acceptance.mjs",
  "dev/tests/ci/shop-art/expedition.mjs",
  "dev/tests/smoke/memory-ix-dom.mjs",
  "dev/tools/ci-art-scenarios.mjs",
  "dev/tools/ci-focused.mjs",
  "dev/version.json"
]);
assert.deepEqual(raid.systems,['ci','storage','clock','economy','daily','battle','progression','content','ui']);
assert.deepEqual(raid.groups,['build','golden','pwa','ui']);
// The original RAID run selected 72 logical / 84 atomic commands. Preserve
// its literal reviewed 2277b99 contract as a lower bound: CAMP-VISUAL-R1 adds
// two camp formats because this real diff includes events.js and index.css.
// Counting the candidate alone would hide replacement of an old consumer.
const raidBaseFormats=['dist/pwa/index.html','dist/artifact.html'];
const raidBaseCompiled=[
  ...[
    'arch02c-b3-b1c-b3-mandatory-boot-acceptance','arch02b1-storage-acceptance',
    'arch02c-b1-checkpoint-acceptance','arch02c-b2-transfer-acceptance',
    'arch02d-b2-gameclock-daily-acceptance','arch02d-b3-regen-clock-acceptance',
    'arch02d-b4-offline-clock-characterization',
    'econ01-energy-acceptance','econ01-daily-acceptance',
    'arch02c-b5a-daily-claims-acceptance','arch02c-b5b-login-calendar-acceptance',
    'arch02c-b4-b1-battle-commit-acceptance','arch02c-b4-b2-entry-checkpoint-acceptance',
    'arch02c-b4-b3-reward-checkpoint-acceptance','arch02c-b6a-market-recycler-acceptance',
    'arch02c-b6b-upgrade-crafting-acceptance','arch02c-b6c-feat-raid-acceptance',
    'legend-rules-acceptance','raid2-acceptance','find-live-sources','find-mode-sources',
    'find-runtime-model','battle-reentry-acceptance','atreides-command-browser',
    'battle-result-art-browser','squad-art-browser','hud01-resource-acceptance',
    'ui02-unified-header-acceptance','ui05-soostone-asset-acceptance',
  ].map(id=>'tests/ci/'+id+'.mjs'),
  'tests/arch01c2a-energy.mjs','tests/arch01c2b-node-open.mjs','tests/arch01c2c-nodes-digest.mjs',
];
const raidBaseArt=['shared','roster','shop','archive','expedition','combat','utility'];
const raidBase=[
  ...raidBaseCompiled.flatMap(f=>raidBaseFormats.map(a=>[f,[a]])),
  ...['baron-legend-contract','baron-legend-progress','baron-bh9-event',
    'baron-bh9-encounters','baron-bh9-battle','baron-bh99-public-journey'].map(id=>['tests/'+id+'.mjs',[]]),
  ...raidBaseFormats.map(a=>[art,[a,'--cases='+raidBaseArt.join(',')]]),
];
const raidBaseAtomic=raidBase.flatMap(([f,args])=>f===art?
  raidBaseArt.map(id=>[f,[args[0],'--cases='+id]]):[[f,args]]);
assert.equal(raidBase.length,72,'original selected command count from actual RAID log');
assert.equal(raidBaseAtomic.length,84,'original fourteen independent ART format/case pairs');
const commandKeys=commands=>commands.map(JSON.stringify).sort();
const campAddition=raidBaseFormats.map(a=>['tests/smoke/pkg10-lobby.mjs',[a]]);
for(const [before,after] of [[raidBase,commandsFor(raid)],[raidBaseAtomic,atomicCommands(raid)]]){
  const prior=new Set(commandKeys(before)),actual=new Set(commandKeys(after));
  for(const key of prior)assert.ok(actual.has(key),'lost original RAID consumer: '+key);
  assert.deepEqual([...actual].filter(key=>!prior.has(key)).sort(),commandKeys(campAddition),'only new camp coverage may augment this historical contract');
}
assert.equal(commandsFor(raid).length,74,'original 72 plus two camp formats');
assert.equal(atomicCommands(raid).length,86,'original 84 plus two camp formats');
const raidShards=shardPlan(raid);
assert.equal(raidShards.shards.flatMap(s=>commandsForShard(raid,raidShards,s.id)).length,86);
console.log('RAID historical replay:',JSON.stringify(raidShards.shards.map(({id,estimate_seconds,indices})=>({id,estimate_seconds,commands:indices.length}))));

// Older real diffs: report selector drift explicitly rather than assuming old
// counts are still authoritative after the subsequent RAID changes.
const histories=[
  {
    "name": "Ix",
    "run": 46867509826,
    "paths": [
      "dev/CHANGES_STATUS.md",
      "dev/assets/ui/ix/matrix.webp",
      "dev/assets/ui/ix/null.webp",
      "dev/assets/ui/ix/workshop.webp",
      "dev/docs/MEMORY_IX_ECONOMY.md",
      "dev/src/logic/find-core.js",
      "dev/src/logic/recycler.js",
      "dev/src/ui/events.js",
      "dev/src/ui/memory-screen.js",
      "dev/src/ui/overlays/info.js",
      "dev/src/ui/recycler-screen.js",
      "dev/tests/ci/arch02c-b6a-market-recycler-acceptance.mjs",
      "dev/tests/ci/find-runtime-model.mjs",
      "dev/tests/ci/shop-art/utility.mjs",
      "dev/tests/smoke/memory-ix-dom.mjs",
      "dev/version.json"
    ],
    "systems": [
      "ci",
      "progression",
      "ui"
    ],
    "groups": [
      "build",
      "golden",
      "pwa",
      "ui"
    ],
    "originalCount": 23
  },
  {
    "name": "Legend",
    "run": 46657108552,
    "paths": [
      "dev/CHANGES_STATUS.md",
      "dev/assets/ui/legend/baron_legend-showcase.jpg",
      "dev/assets/ui/legend/muaddib-showcase.jpg",
      "dev/src/data/baron-bh9-balance.js",
      "dev/src/data/journeys.js",
      "dev/src/logic/baron-bh9-event.js",
      "dev/src/logic/baron-bh9-rewards.js",
      "dev/src/logic/baron-legend-contract.js",
      "dev/src/logic/journey-gates.js",
      "dev/src/logic/rewards.js",
      "dev/src/render3d/scenes/hero.js",
      "dev/src/styles/battle-result-art.css",
      "dev/src/styles/gfx-global-components.css",
      "dev/src/styles/roster-art.css",
      "dev/src/ui/battle/battle-ui.js",
      "dev/src/ui/events.js",
      "dev/src/ui/overlays/squad-select.js",
      "dev/src/ui/views/baron-journey.js",
      "dev/src/ui/views/legend.js",
      "dev/src/ui/views/squad.js",
      "dev/tests/baron-bh9-event.mjs",
      "dev/tests/baron-legend-contract.mjs",
      "dev/tests/baron-legend-progress.mjs",
      "dev/tests/ci/battle-result-art-browser.mjs",
      "dev/tests/ci/legend-rules-acceptance.mjs",
      "dev/tests/ci/shop-art/expedition.mjs",
      "dev/tools/ci-focused.mjs",
      "dev/version.json"
    ],
    "systems": [
      "ci",
      "battle",
      "conquest",
      "progression",
      "content",
      "ui",
      "render3d"
    ],
    "groups": [
      "build",
      "golden",
      "pwa",
      "ui",
      "three-d",
      "three-d-desktop"
    ],
    "originalCount": 54
  }
];
for(const h of histories){
  const p=focus(h.paths),proposal=shardPlan(p), atomic=atomicCommands(p);
  assert.deepEqual(p.systems,h.systems);
  assert.deepEqual(p.groups,h.groups);
  assert.deepEqual(proposal.shards.flatMap(s=>commandsForShard(p,proposal,s.id)).map(JSON.stringify).sort(),atomic.map(JSON.stringify).sort());
  console.log(h.name,'historical run',h.run,'original',h.originalCount,'current',commandsFor(p).length,
    'atomic',atomic.length,'shards',proposal.shards.length);
}
