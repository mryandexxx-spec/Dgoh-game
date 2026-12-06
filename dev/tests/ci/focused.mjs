import assert from 'node:assert/strict';
import { ART_CASES, artCasesForPaths, parseArtCases } from '../../tools/ci-art-scenarios.mjs';
import fs from 'node:fs';
import { classify, systemsForPaths, validatePlan, JOBS, uiBrowserCasesForPaths, uiHudAcceptanceForPaths, proofScopeKey, testOnlyNoRuntime, testGroups } from '../../tools/ci-policy.mjs';
import { commandsFor, runFocused, CASES } from '../../tools/ci-focused.mjs';
import { uiAffectedOutputs, uiAffected } from '../../tools/ci-ui-affected.mjs';
import { checkGate } from '../../tools/ci-gate.mjs';

function focus(path) {
  const plan=classify(Array.isArray(path)?path:[path],{focused:true});
  assert.equal(plan.mode,'focused');
  assert.deepEqual(validatePlan(plan),plan);
  assert.deepEqual(plan.coverage,plan.groups);
  assert.ok(plan.groups.includes('build') && plan.groups.includes('golden') && plan.groups.includes('pwa'));
  assert.ok(!plan.groups.includes('perf'));
  assert.ok(!plan.groups.includes('arena-ab'));
  return plan;
}
const coverage={
  ci:['.github/workflows/validate-pwa.yml','dev/tools/ci-policy.mjs'],
  pwa:['dev/src/pwa/sw.js','sw.js'],
  storage:['dev/src/core/store.js','dev/src/boot.js'],
  clock:['dev/src/core/gameclock.js'],
  economy:['dev/src/logic/economy.js','dev/tests/ci/econ01-energy-acceptance.mjs'],
  daily:['dev/src/logic/daily.js'],
  battle:['dev/src/logic/battle/engine.js','dev/src/logic/rewards.js'],
  conquest:['dev/src/logic/conquest.js','dev/tests/ci/arch02d-b4b1b-archive-pressure.mjs'],
  progression:['dev/src/logic/recycler.js','dev/src/logic/gear-crafting.js'],
  content:['dev/src/data/heroes.js','dev/src/data/campaigns.js'],
  ui:['dev/src/ui/common.js','dev/src/styles/game.css','dev/assets/img/water-literjon.webp','dev/tests/ci/ui01-water-literjon-acceptance.mjs'],
  render3d:['dev/src/render3d/quality.js','dev/assets/models/hero.glb'],
};
for(const [system,paths] of Object.entries(coverage)){
  for(const path of paths){
    const sy=systemsForPaths([path]);
    assert.ok(sy.includes(system),path+' must select '+system);
    const plan=classify([path],{focused:true});
    if(plan.scope==='focused'){
      const commands=commandsFor(plan);
      assert.ok(commands.some(([f])=>f.includes('mandatory-boot')),path+' requires startup');
      assert.equal(commands.length,new Set(commands.map(JSON.stringify)).size,path+' duplicate tests');
    }
  }
}
// The shield VFX acceptance must never run for unrelated 3D modifications.
const shieldFocused = commandsFor(focus(['dev/src/render3d/vfx/shield-impact.js','dev/src/render3d/scenes/arena.js']));
assert.equal(shieldFocused.filter(([p])=>p.endsWith('shield-vfx-acceptance.mjs')).length,1);
assert.equal(commandsFor(focus('dev/src/render3d/quality.js')).some(([p])=>p.endsWith('shield-vfx-acceptance.mjs')),false);
const battleReentry = commandsFor(focus(['dev/src/ui/battle/battle-ui.js', 'dev/src/ui/overlays/squad-select.js']));
assert.deepEqual(battleReentry.filter(([p])=>p.endsWith('battle-reentry-acceptance.mjs')).map(x=>x[1][0]),
  ['dist/pwa/index.html','dist/artifact.html'], 'battle re-entry must verify both built artifacts');
assert.ok(!commandsFor(focus('dev/src/ui/overlays/calendar.js')).some(([p])=>p.endsWith('battle-reentry-acceptance.mjs')),
  'unrelated popups do not trigger battle acceptance');
assert.equal(classify(['dev/src/ui/common.js'],{verifiedUiCopy:true,focused:true}).mode,'ui-copy');
assert.equal(classify(['dev/src/logic/daily.js'],{focused:true}).mode,'focused');
assert.equal(classify(['dev/version.json'],{focused:true}).mode,'focused');
assert.deepEqual(classify(['dev/version.json'],{focused:true}).systems,['pwa']);
assert.deepEqual(classify(['dev/src/pwa/sw.js'],{focused:true}).systems,['pwa']);
assert.deepEqual(classify(['dev/src/logic/daily.js'],{focused:true}).systems,['economy','daily']);
assert.deepEqual(classify(['dev/src/ui/views/daily.js'],{focused:true}).systems,['economy','daily','ui']);
assert.deepEqual(classify(['dev/src/ui/views/conquest.js'],{focused:true}).systems,['conquest','ui']);
assert.deepEqual(classify(['dev/src/ui/battle/hud.js'],{focused:true}).systems,['battle','ui']);
assert.deepEqual(classify(['dev/src/ui/hero-window.js'],{focused:true}).systems,['progression','ui']);

assert.equal(classify(['dev/docs/roadmap.md'],{focused:true}).mode,'docs');
for(const path of ['unknown.txt','dev/src/game.js','dev/src/random-unsafe-area/file.js'])
  assert.throws(()=>classify([path],{focused:true}),/No safe CI subsystem mapping/);
const mixed=focus(['dev/src/logic/conquest.js','dev/src/render3d/quality.js']);
assert.ok(mixed.systems.includes('conquest') && mixed.systems.includes('render3d'));
assert.ok(mixed.groups.includes('three-d') && mixed.groups.includes('three-d-desktop'));
assert.deepEqual(mixed.groups.filter(x=>!['build','golden','pwa','ui','three-d','three-d-desktop'].includes(x)),[]);
const storage=focus('dev/src/core/store.js');
const commands=commandsFor(storage);
assert.ok(commands.some(([p])=>p.includes('storage-acceptance')));
const run=[];
assert.equal(runFocused(storage,(p,args)=>run.push([p,args])),commands.length);
assert.deepEqual(run,commands);
for(const patch of [{systems:['ui']},{paths:['unknown']},{groups:['build']},{coverage:['build']}])
  assert.throws(()=>commandsFor({...storage,...patch}));
assert.throws(()=>commandsFor(classify(['dev/src/ui/common.js'])));
 // A release-only rebuild can inherit complete immutable behavior coverage
 // while scope remains focused. It must still boot both newly built formats.
 const releaseBase=focus(['dev/src/ui/common.js','dev/version.json']);
 const behavior='a'.repeat(64),fingerprint='b'.repeat(64);
 const releasePlan={...releaseBase,mode:'release',groups:['build','golden','pwa'],behavior,fingerprint,
  proof:{run_id:123,scope_key:proofScopeKey(releaseBase.scope,releaseBase.paths),behavior,fingerprint:'c'.repeat(64),coverage:releaseBase.coverage,artifact_id:456,artifact_digest:'sha256:'+'d'.repeat(64),exact:false}};
 const releaseCommands=commandsFor(releasePlan);
 assert.deepEqual(releaseCommands,['dist/pwa/index.html','dist/artifact.html'].map(a=>['tests/ci/arch02c-b3-b1c-b3-mandatory-boot-acceptance.mjs',[a]]));
 assert.ok(commandsFor(releaseBase).length>releaseCommands.length);
 for(const patch of [{proof:undefined},{proof:{...releasePlan.proof,behavior:'e'.repeat(64)}},{proof:{...releasePlan.proof,coverage:['build']}},{proof:{...releasePlan.proof,exact:true}},{proof:{...releasePlan.proof,fingerprint}},{groups:['build']},{systems:['ci']},{coverage:['build']},{mode:'reuse'}])
  assert.throws(()=>commandsFor({...releasePlan,...patch}));


function needs(plan){
 return {plan:{result:'success',outputs:{decision:JSON.stringify(plan)}},
 'arch-strict':{result:'success'},
 'focused-shards':{result:plan.scope==='focused'&&plan.mode!=='reuse'?'success':'skipped'},
 ...Object.fromEntries(JOBS.map(k=>[k,{result:plan.groups.includes(k)?'success':'skipped'}]))};
}
assert.equal(checkGate(needs(storage)).mode,'focused');
assert.equal(checkGate(needs(releasePlan)).mode,'release');
const badRelease=needs(releasePlan);badRelease.pwa.result='skipped';
assert.throws(()=>checkGate(badRelease),/pwa/);
const bad=needs(storage);bad.golden.result='skipped';
assert.throws(()=>checkGate(bad),/golden/);
const skipped=needs(mixed);skipped['three-d'].result='skipped';
assert.throws(()=>checkGate(skipped),/three-d/);

const workflow=fs.readFileSync(new URL('../../../.github/workflows/validate-pwa.yml',import.meta.url),'utf8');
const fast=fs.readFileSync(new URL('../../../.github/workflows/arch02c-b3-fast-acceptance.yml',import.meta.url),'utf8');
const fastTriggers=fast.split('\npermissions:')[0];
assert.match(fastTriggers,/on:\n  workflow_dispatch:/);
assert.doesNotMatch(fastTriggers,/pull_request:/);
assert.match(workflow,/full_regression:/);
assert.match(workflow,/node tools\/ci-focused-run-shard\.mjs/);
assert.match(workflow,/scope == 'ui-copy' \|\| \(needs.plan.outputs.scope == 'focused' && \(fromJSON\(needs.plan.outputs.decision\).test_only_no_runtime != true/);
assert.match(workflow,/scope == 'full' \|\| \(fromJSON\(needs.plan.outputs.decision\).test_only_no_runtime != true && \(contains\(needs.plan.outputs.decision, '"storage"'\)/);
assert.match(workflow,/node tests\/smoke\/sw\.mjs \.\. dist\/pwa/);
assert.match(workflow,/node dev\/tools\/ci-gate\.mjs/);
assert.match(workflow,/node tools\/ci-artifact\.mjs rehearse/);
assert.match(workflow,/github.event_name == 'workflow_dispatch' && inputs.publish == true/);
assert.ok(workflow.includes("github.event_name == 'push' && github.actor != 'github-actions[bot]'"),
  'main merge must publish verified output, but action-pushed assets must not recursively deploy');
const build=workflow.split('\n  build:\n')[1].split('\n  golden:\n')[0];
const legacyHeavy=build.match(/- if: \$\{\{[^\n]*scope != 'focused'[^\n]*\}\}/g)||[];
assert.ok(legacyHeavy.length>=65,'all legacy heavy build suites must be disabled on focused PRs');
const goldenJob=workflow.split('\n  golden:\n')[1].split('\n  focused-shards:\n')[0];
const focusedJob=workflow.split('\n  focused-shards:\n')[1].split('\n  pwa:\n')[0];
const scopedStep=focusedJob.split(/\n      - /).find(x=>x.includes('name: CI-OPT-03 scoped compiled smoke + affected subsystem acceptance'));
assert.ok(!build.includes('node tools/ci-focused-run-shard.mjs'),'build must not serialize selected browser acceptance');
assert.ok(focusedJob.includes('node tools/ci-artifact.mjs verify')&&focusedJob.indexOf('node tools/ci-artifact.mjs verify')<focusedJob.indexOf('node tools/ci-focused-run-shard.mjs'),'acceptance must use verified immutable build');
assert.ok(!goldenJob.includes('node tools/ci-focused-run-shard.mjs'),'golden saves must not serialize focused shards');
assert.ok(focusedJob.includes('Upload SHOP runtime visual evidence')&&focusedJob.includes('Upload SQUAD runtime visual evidence'),'preserve visual evidence outside production artifact');
assert.ok(scopedStep,'focused smoke must exist');
assert.match(focusedJob,/scope == 'focused' && needs\.plan\.outputs\.mode != 'reuse'/,
  'exact validated source reuse must not rerun fresh compiled acceptance before artifact restore');

const ciFlow=workflow.split('\n  ui:\n')[1].split('\n  ui-campaign:\n')[0];
const nativeContracts=[
  ['arch01c5a-b1-real-lifecycle.mjs',['conquest']],
  ['arch02c-b3-b1c-b3-native-auto-chromium.mjs',['storage','pwa']],
  ['arch02c-b3-b1b-real-multitab-chromium.mjs',['storage']],
  ['arch02c-b3-b2-a2-real-chromium.mjs',['storage']],
  ['arch02d-b4b1c-native-file-chromium.mjs',['storage']],
  ['arch02d-b4b1d-native-archive-chromium.mjs',['storage','conquest']],
  ['arch02d-b4b1e-native-retention-chromium.mjs',['storage','conquest']],
];
const pwaJob=workflow.split('\n  pwa:\n')[1].split('\n  ui:\n')[0];
for(const [file] of nativeContracts.slice(1,4)){
 const calls=pwaJob.split(/\n      - /).filter(x=>x.includes('run: node tests/ci/'+file));
 assert.equal(calls.length,1,'legacy economy owner only: '+file);
 assert.match(calls[0],/scope == 'economy'/,'no duplicate focused writer in PWA');
}
for(const [file,sys] of nativeContracts){
 const step=ciFlow.split(/\n      - /).find(x=>x.includes(file));
 assert.ok(step,'native browser acceptance must be retained: '+file);
 assert.match(step,/if: \$\{\{[^\n]*scope == 'full'/,'manual full suite must retain native test: '+file);
 for(const s of sys)assert.ok(step.includes('"'+s+'"'),'native test must cover '+s+': '+file);
 assert.ok(!step.includes('scope != \'focused\''),'no unconditional native tests');
}
for(const path of ['dev/src/core/store.js','dev/src/logic/conquest.js','dev/src/pwa/sw.js'])
 assert.ok(focus(path).groups.includes('ui'),'native browser runner must be selected for '+path);
assert.ok(focus('dev/assets/img/water-literjon.webp').groups.includes('ui'));
assert.ok(!systemsForPaths(['dev/assets/img/water-literjon.webp']).some(x=>['storage','conquest'].includes(x)),
 'water artwork must not select native storage or Conquest acceptance');
const candlePlan=focus(['dev/assets/img/candle-glowglobe.webp','dev/src/core/format.js']);
assert.deepEqual(commandsFor(candlePlan).filter(([file])=>file.endsWith('ui01-candle-glowglobe-acceptance.mjs')).map(x=>x[1][0]), ['dist/pwa/index.html','dist/artifact.html']);
assert.equal(commandsFor(focus('dev/src/ui/common.js')).filter(([file])=>file.endsWith('ui01-candle-glowglobe-acceptance.mjs')).length,0);
const waterPlan=focus(['dev/assets/img/water-literjon.webp','dev/src/core/format.js']);
assert.deepEqual(commandsFor(waterPlan).filter(([file])=>file.endsWith('ui01-water-literjon-acceptance.mjs')).map(x=>x[1][0]),
 ['dist/pwa/index.html','dist/artifact.html']);
assert.equal(commandsFor(focus('dev/src/ui/common.js')).filter(([file])=>file.endsWith('ui01-water-literjon-acceptance.mjs')).length,0,
 'unrelated UI PR must not run water-specific acceptance');
assert.equal(commandsFor(focus('dev/src/ui/common.js')).some(([path])=>path.endsWith('tests/run.mjs')),false);

const HUD_ONLY = ['dev/src/styles/hud-resources.css','dev/assets/font/inter-variable.woff2'];
assert.deepEqual(uiBrowserCasesForPaths(HUD_ONLY),[]);
assert.equal(uiHudAcceptanceForPaths(HUD_ONLY),true);
assert.ok(commandsFor(focus('dev/src/ui/views/lobby.js')).some(([p])=>p.includes('ui02-unified-header-acceptance.mjs')));
assert.equal(commandsFor(focus('dev/src/ui/views/lobby.js')).filter(([p])=>p.includes('ui02-unified-header-acceptance.mjs')).length,2);
assert.equal(commandsFor(focus('dev/src/ui/recycler-screen.js')).some(([p])=>p.includes('ui02-unified-header-acceptance.mjs')),false);
assert.equal(uiHudAcceptanceForPaths(['dev/src/ui/recycler-screen.js']),false);
assert.equal(uiHudAcceptanceForPaths(['dev/src/ui/hero-window.js','dev/src/ui/recycler-screen.js']),false);
assert.equal(uiHudAcceptanceForPaths(['dev/src/ui/common.js']),true);
assert.equal(uiHudAcceptanceForPaths(['dev/src/styles/hud-resources.css','dev/src/ui/recycler-screen.js']),true);
assert.equal(commandsFor(focus('dev/src/ui/recycler-screen.js')).some(([file])=>file.includes('hud01-resource-acceptance')),false);
assert.equal(commandsFor(focus('dev/src/ui/common.js')).some(([file])=>file.includes('hud01-resource-acceptance')),true);
const hud=focus(HUD_ONLY);
assert.ok(!hud.groups.includes('ui'),'HUD-only browser proof already belongs to compiled build');
assert.ok(commandsFor(hud).some(([f])=>f.endsWith('hud01-resource-acceptance.mjs')),
  'HUD-only compiled Chromium acceptance must be required');
assert.deepEqual(uiBrowserCasesForPaths(['dev/src/ui/recycler-screen.js']),['recycler']);
assert.deepEqual(uiBrowserCasesForPaths(['dev/src/ui/hero-window.js']),['gear']);
assert.deepEqual(uiBrowserCasesForPaths(['dev/src/ui/recycler-screen.js','dev/src/ui/craft.js']),['gear','recycler']);
assert.deepEqual(uiBrowserCasesForPaths(['dev/src/ui/common.js']),['gear','recycler','item'],
  'shared resource UI must not be assumed safe by its filename');
assert.deepEqual(uiBrowserCasesForPaths(['dev/src/styles/hud-resources.css','dev/src/ui/events.js']),
  ['gear','recycler','item'], 'unsafe mixed UI diff must fall back to all');
assert.deepEqual(uiBrowserCasesForPaths(['dev/src/styles/hud-resources.css','dev/src/styles/landscape.css']),
  ['gear','recycler','item'], 'shared responsive layout must receive all UI checks');
assert.deepEqual(uiBrowserCasesForPaths(['dev/src/styles/hud-resources.css','dev/src/ui/recycler-screen.js']),
  ['recycler']);
assert.ok(focus('dev/src/ui/recycler-screen.js').groups.includes('ui'));
assert.deepEqual(uiAffectedOutputs(focus('dev/src/core/store.js')),
  {gear:'false',recycler:'false',item:'false'},
  'native storage checks must not run unrelated UI DOM tests');
assert.deepEqual(uiAffectedOutputs(focus('dev/src/pwa/sw.js')),
  {gear:'false',recycler:'false',item:'false'},
  'PWA checks must not run unrelated UI DOM tests');
assert.deepEqual(uiAffectedOutputs(focus('dev/src/ui/recycler-screen.js')),
  {gear:'false',recycler:'true',item:'false'});
assert.deepEqual(uiAffectedOutputs(focus('dev/src/ui/common.js')),
  {gear:'true',recycler:'true',item:'true'});
assert.throws(()=>uiAffected({...focus('dev/src/ui/recycler-screen.js'),paths:HUD_ONLY}), /Invalid|Forged|mapping/);
assert.deepEqual(uiAffected({mode:'full',scope:'full',paths:[],groups:JOBS,coverage:JOBS},true),
  ['gear','recycler','item']);
const uiJob=workflow.split('\n  ui:\n')[1].split('\n  ui-campaign:\n')[0];
assert.match(uiJob,/id: ui-affected/);
assert.ok(uiJob.includes('node tools/ci-ui-affected.mjs'));
for(const name of ['gear','recycler','item']) {
  assert.ok(uiJob.includes("steps.ui-affected.outputs."+name+" == 'true'"),
    name+' browser check must require verified diff selection');
}
for(const name of ['gear-e3-dom','memory-ix-dom']) {
  assert.ok(!uiJob.includes('- run: node tests/smoke/'+name+'.mjs'),
    'unconditional peripheral DOM smoke must not return');
}

// Historical direct-test paths used to lose their owning job after focused normalization.
for(const [path,job] of [['dev/tests/smoke/campaign20.mjs','ui-campaign'],['dev/tests/smoke/campaign-lifecycle.mjs','campaign-lifecycle'],['dev/tests/smoke/duncan-meshy-webgl.mjs','ui-heroes'],['dev/tests/smoke/pkg8-layout.mjs','ui-arena'],['dev/tests/smoke/perf.mjs','perf'],['dev/tests/smoke/ab.mjs','arena-ab']]) {
 const direct=classify([path],{focused:true});
 assert.deepEqual(direct.groups,['build','golden',job],path+' must run only its actual owner plus baseline');
 assert.equal(direct.direct_test_only,true);
 assert.equal(commandsFor(direct).length,2,'only compiled startup outside direct owner');
 assert.equal(checkGate(needs(direct)).scope,'focused');
 assert.throws(()=>validatePlan({...direct,direct_test_only:false}),/Forged/);
}
const directMixed=classify(['dev/tests/smoke/gear-e3-dom.mjs','dev/tests/smoke/perf.mjs'],{focused:true});
assert.deepEqual(directMixed.groups,['build','golden','ui','perf']);
assert.deepEqual(uiAffectedOutputs(directMixed),{gear:'true',recycler:'false',item:'false'});
const sourceMixed=classify(['dev/tests/smoke/perf.mjs','dev/src/render3d/quality.js'],{focused:true});
assert.equal(sourceMixed.direct_test_only,false);
assert.ok(sourceMixed.groups.includes('three-d')&&sourceMixed.groups.includes('three-d-desktop')&&sourceMixed.groups.includes('perf'));
assert.equal(proofScopeKey('focused',['dev/src/ui/events.js','dev/version.json','dev/docs/x.md']),proofScopeKey('focused',['dev/src/ui/events.js']));
assert.notEqual(proofScopeKey('focused',['dev/src/ui/events.js']),proofScopeKey('focused',['dev/src/ui/common.js']));
assert.throws(()=>validatePlan({...releasePlan,proof:{...releasePlan.proof,scope_key:proofScopeKey('focused',['dev/src/ui/events.js'])}}),/different test scope/);
console.log('PASS CI-OPT-03/Impact R2 focused policy, exact direct test ownership, immutable build and single native owner.');

const artCommands=paths=>commandsFor(classify(paths,{focused:true})).filter(([f])=>f.endsWith('shop-art-browser.mjs'));
const checkArt=(paths,ids)=>{
 assert.deepEqual(artCasesForPaths(paths),ids,paths.join(','));
 assert.deepEqual(artCommands(paths),['dist/pwa/index.html','dist/artifact.html'].flatMap(a=>ids.length?[['tests/ci/shop-art-browser.mjs',[a,'--cases='+ids.join(',')]]]:[]));
};
checkArt(['dev/src/ui/views/shop-catalog.js'],['shop','utility']);
checkArt(['dev/src/styles/shop-art.css'],['shop','utility']);
checkArt(['dev/src/styles/roster-art.css'],['roster']);
checkArt(['dev/src/styles/campaign20.css'],['expedition']);
checkArt(['dev/src/styles/battle-result-art.css'],['combat']);
checkArt(['dev/src/ui/views/daily.js'],['shared','archive']);
checkArt(['dev/src/ui/views/conq.js'],['shop','expedition']);
checkArt(['dev/src/ui/events.js'],ART_CASES);
checkArt(['dev/src/ui/router.js'],ART_CASES);
checkArt(['dev/assets/ui/shop/buttons/a.png'],ART_CASES);
checkArt(['dev/tests/ci/shop-art-browser.mjs'],ART_CASES);
checkArt(['dev/tools/ci-art-scenarios.mjs'],ART_CASES);
checkArt(['dev/tests/ci/shop-art/combat.mjs'],['combat']);
checkArt(['dev/src/styles/roster-art.css','dev/src/styles/battle-result-art.css','dev/version.json'],['roster','combat']);
checkArt(['dev/src/logic/battle/atreides.js'],['combat']);
checkArt(['dev/src/render3d/quality.js'],[]);
checkArt(['dev/src/ui/perf-overlay.js'],[]);
assert.deepEqual(parseArtCases([]),ART_CASES);
assert.deepEqual(parseArtCases(['--cases=utility,shop']),['shop','utility']);
for(const args of [['--cases='],['--cases=bad'],['--cases=shop,shop'],['--cases=shop','--other']])assert.throws(()=>parseArtCases(args));
assert.throws(()=>artCasesForPaths(['dev/tests/ci/shop-art/unknown.mjs']),/Unregistered/);
console.log('PASS independent ART scenario contracts: exact owner, mixed union, shared and unknown fail-closed.');


// CI-OPT-C positive proof: actual historical #369 event branch, not a filename exemption.
{
 const {compareEventSource}=await import('../../tools/ci-event-proof.mjs');
 const {EVENT_NODE_PROOF}=await import('../../tools/ci-event-policy.mjs');
 const pre="document.addEventListener('click', e => { const d=e.target.dataset; ";
 const old="if (d.node !== undefined) { closeInfo(true); if (BT && BT.B) leaveBattle(); return openSquadSel('camp', +d.node); }";
 const current="if (d.node !== undefined) { const i=Number(d.node); if(!Number.isInteger(i)||!NODES[i]||!nodeOpen(i))return; closeInfo(true); if (BT && BT.B) leaveBattle(); return openSquadSel('camp', i); }";
 const suffix=" if(d.sim!==undefined)return openSim(+d.sim); });";
 const a=pre+old+suffix,b=pre+current+suffix;
 assert.equal(compareEventSource(a,b),EVENT_NODE_PROOF);
 assert.equal(compareEventSource(b,b.replace('||!nodeOpen(i)','&& !nodeOpen(i)')),EVENT_NODE_PROOF);
 for(const bad of [
  b.replace('const d=e.target.dataset','const d=window.dataset'),
  b.replace('d.node !== undefined','d.node != null'),
  b.replace('!nodeOpen(i)','!nodeOpen(i)||persist()'),
  b.replace('closeInfo(true)','closeInfo(false)'),
  b.replace("openSquadSel('camp', i)","openSquadSel('raid', i)"),
  b.replace('return openSquadSel','openSquadSel'),
  b.replace('openSim(+d.sim)','openSim(1)'),
  b+'\n// mixed outside branch',
  'import x from "./new.js";'+b,
  b.replace('!NODES[i]','!NODES[d.node]'),
 ])assert.equal(compareEventSource(a,bad),null,bad);
 const paths=['dev/src/ui/events.js'];
 const broad=classify(paths,{focused:true});
 const narrow={...broad,art_event_proof:EVENT_NODE_PROOF};
 const art=plan=>commandsFor(plan).filter(([f])=>f.endsWith('shop-art-browser.mjs')).map(([,args])=>args[1]);
 assert.deepEqual(art(broad),['--cases='+ART_CASES.join(','),'--cases='+ART_CASES.join(',')]);
 assert.deepEqual(art(narrow),['--cases=expedition,combat','--cases=expedition,combat']);
 // Other focused, native, FIND and transaction checks are unchanged.
 const withoutArt=plan=>commandsFor(plan).filter(([f])=>!f.endsWith('shop-art-browser.mjs'));
 assert.deepEqual(withoutArt(narrow),withoutArt(broad));
 const mixed={...classify([...paths,'dev/src/styles/roster-art.css'],{focused:true}),art_event_proof:EVENT_NODE_PROOF};
 assert.deepEqual(art(mixed),['--cases=roster,expedition,combat','--cases=roster,expedition,combat']);
 assert.throws(()=>validatePlan({...narrow,art_event_proof:'unknown'}),/Invalid ART event proof/);
 assert.throws(()=>validatePlan({...classify(['dev/src/ui/views/shop.js'],{focused:true}),art_event_proof:EVENT_NODE_PROOF}),/Invalid ART event proof/);
 assert.notEqual(proofScopeKey('focused',paths),proofScopeKey('focused',paths,EVENT_NODE_PROOF));
 console.log('PASS byte-exact semantic ART event proof, mixed union and receipt scope binding');
}


// Independent, non-transitive ART receipts: only the selected case's own
// unchanged module + exact full runtime, shared harness, format and environment.
{
 const {caseTreeKey,artKey,expectedPasses,acceptCaseReceipt,isolatedModule}=await import('../../tools/ci-art-receipts.mjs');
 const records=[...ART_CASES.map(id=>({name:'dev/tests/ci/shop-art/'+id+'.mjs',mode:'100644',blob:'a'.repeat(40)})),
  {name:'dev/src/ui/events.js',mode:'100644',blob:'b'.repeat(40)},
  {name:'dev/tests/ci/shop-art-browser.mjs',mode:'100644',blob:'c'.repeat(40)}];
 const mutate=name=>records.map(r=>r.name===name?{...r,blob:'d'.repeat(40)}:r);
 const tk=caseTreeKey(records,'shop'), build='b'.repeat(64), env={node:'22',chrome:'x',hour:'2026-11-30T23'};
 const artifact='dist/pwa/index.html', key=artKey(tk,build,env,'shop',artifact), slot=JSON.stringify(['shop',artifact]);
 assert.equal(caseTreeKey(mutate('dev/tests/ci/shop-art/archive.mjs'),'shop'),tk);
 for(const p of ['dev/tests/ci/shop-art/shop.mjs','dev/src/ui/events.js','dev/tests/ci/shop-art-browser.mjs'])
  assert.notEqual(caseTreeKey(mutate(p),'shop'),tk);
 assert.notEqual(artKey(tk,'e'.repeat(64),env,'shop',artifact),key);
 assert.notEqual(artKey(tk,build,{...env,hour:'2026-12-01T00'},'shop',artifact),key);
 assert.notEqual(artKey(tk,build,env,'shop','dist/artifact.html'),key);
 assert.ok(isolatedModule("import assert from 'node:assert/strict';export default async function shop(){assert.ok(true)}"));
 for(const bad of ["import './archive.mjs';export default async function shop(){}","export default async function shop(){await import('./archive.mjs')}","export default async function shop(){process.env.X='x'}","console.log('side effect');export default async function shop(){}"])
  assert.equal(isolatedModule(bad),false,bad);
 const pass='PASS SHOP-ART index.html 844x390 shop 12ms\nPASS SHOP-ART index.html 667x375 shop 34ms\n';
 expectedPasses(pass,'shop',artifact);
 for(const bad of [pass.split('\n')[0],pass+pass,pass.replace('667x375','844x390'),pass.replace('shop 34','archive 34')])
  assert.throws(()=>expectedPasses(bad,'shop',artifact),/Incomplete/);
 const identity={repo:'owner/repo',pr:99,base:'a'.repeat(40),branch:'ci/task',run:20};
 const self={workflow_id:5,path:'.github/workflows/validate-pwa.yml'};
 const run={id:19,run_attempt:1,head_sha:'b'.repeat(40),status:'completed',conclusion:'failure',event:'pull_request',workflow_id:5,path:self.path,head_repository:{full_name:identity.repo},head_branch:identity.branch};
 const entry={id:'shop',artifact,key,status:'fresh',reusable:true,viewports:['844x390','667x375']};
 const receipt={schema:1,repository:identity.repo,run_id:19,attempt:1,head_sha:run.head_sha,source_sha:'c'.repeat(40),pr_number:99,base_sha:identity.base,entries:[entry]};
 const keys=new Map([[slot,key]]);
 assert.equal(acceptCaseReceipt(receipt,run,self,identity,keys,keys).size,1);
 for(const patch of [{status:'inherited'},{reusable:false},{key:'f'.repeat(64)}])
  assert.equal(acceptCaseReceipt({...receipt,entries:[{...entry,...patch}]},run,self,identity,keys,keys).size,0);
 assert.equal(acceptCaseReceipt(receipt,run,self,identity,keys,new Map()).size,0);
 for(const patch of [{attempt:2},{pr_number:100},{base_sha:'f'.repeat(40)},{entries:[entry,entry]},{entries:[{...entry,viewports:['844x390']}]}])
  assert.throws(()=>acceptCaseReceipt({...receipt,...patch},run,self,identity,keys,keys));
 for(const patch of [{conclusion:'cancelled'},{head_branch:'other'},{id:20},{workflow_id:6},{head_repository:{full_name:'fork/repo'}}])
  assert.throws(()=>acceptCaseReceipt(receipt,{...run,...patch},self,identity,keys,keys));
 assert.ok(focusedJob.includes('Upload independently completed ART receipts')&&focusedJob.includes('dune-art-case-receipts-'));
 assert.ok(artCasesForPaths(['dev/tools/ci-art-receipts.mjs']).length===ART_CASES.length);
 console.log('PASS independent ART receipt key, both viewport markers, stale/foreign/partial/duplicate and transitive proof rejection');
}

// CI-OPT-D: positively isolated test edits are not runtime changes. Preserve
// mandatory build/boot and exact test owners; a version bump restores baseline.
{
 const paths=['dev/tests/smoke/gear-e3-dom.mjs','dev/tests/smoke/memory-ix-dom.mjs','dev/tests/smoke/dom.mjs',
  'dev/tests/smoke/battle-settings-reentry.mjs','dev/tests/smoke/sw.mjs',
  'dev/tests/sw-install-stall.mjs','dev/tests/smoke/core-model-stall.mjs','dev/tests/smoke/optional-model-boot.mjs'];
 for(const file of paths){
  const plan=classify([file],{focused:true}), owners=testGroups(file);
  assert.equal(plan.test_only_no_runtime,true,file);
  assert.deepEqual(plan.groups,JOBS.filter(j=>['build','golden',...owners].includes(j)),file);
  assert.equal(checkGate(needs(plan)).scope,'focused');
  for(const owner of owners){const bad=needs(plan);bad[owner].result='skipped';assert.throws(()=>checkGate(bad));}
  assert.throws(()=>validatePlan({...plan,test_only_no_runtime:false}),/Forged/);
  const shipping=classify([file,'dev/version.json'],{focused:true});
  assert.equal(shipping.test_only_no_runtime,false);assert.ok(shipping.groups.includes('pwa'));
  assert.notEqual(proofScopeKey('focused',[file]),proofScopeKey('focused',shipping.paths));
 }
 assert.deepEqual(uiAffectedOutputs(classify(['dev/tests/smoke/battle-settings-reentry.mjs'],{focused:true})),{gear:'false',recycler:'false',item:'false'});
 assert.deepEqual(uiAffectedOutputs(classify(['dev/tests/smoke/gear-e3-dom.mjs','dev/tests/smoke/sw.mjs'],{focused:true})),{gear:'true',recycler:'false',item:'false'});
 const art=classify(['dev/tests/ci/shop-art/combat.mjs'],{focused:true});
 assert.equal(art.test_only_no_runtime,true);assert.deepEqual(art.groups,['build','golden']);
 assert.equal(commandsFor(art).filter(([f])=>f.endsWith('shop-art-browser.mjs')).length,2);
 for(const file of ['dev/version.json','dev/tools/build.mjs','dev/tests/lib/serve.mjs','dev/tests/fixtures/saves/03-late.json','dev/tests/ci/shop-art-browser.mjs','dev/src/ui/events.js'])
  assert.equal(testOnlyNoRuntime([paths[0],file]),false,file);
 assert.equal(testOnlyNoRuntime([paths[0],'dev/tests/ci/shop-art/combat.mjs']),false);
 for(const file of ['dev/tests/sw-install-stall.mjs','dev/tests/smoke/sw.mjs'])assert.ok(pwaJob.includes("test_only_no_runtime != true || needs.plan.outputs.mode == 'release' || contains(fromJSON(needs.plan.outputs.decision).paths, '"+file+"')"));
 assert.ok(goldenJob.includes("test_only_no_runtime != true || needs.plan.outputs.mode == 'release'"));
 console.log('PASS isolated test-only runtime baseline exclusions, exact owners, version and mixed-diff rejection');
}

// CAMP-VISUAL-R1 moves the existing mobile smoke from the campaign job to
// its exact compiled owner. Neither the old job nor a mixed diff may omit it
// or run a second PWA copy outside the focused command receipts.
{
 const file='dev/tests/smoke/pkg10-lobby.mjs';
 const campCommands=['dist/pwa/index.html','dist/artifact.html'].map(a=>[file.slice(4),[a]]);
 const selectCamp=plan=>commandsFor(plan).filter(([f])=>f===file.slice(4));
 const isolated=classify([file],{focused:true});
 assert.equal(testGroups(file),null,'camp no longer belongs to the campaign job');
 assert.equal(isolated.direct_test_only,false);
 assert.equal(isolated.test_only_no_runtime,true);
 assert.deepEqual(isolated.groups,['build','golden']);
 assert.deepEqual(selectCamp(isolated),campCommands);
 assert.equal(commandsFor(isolated).length,4,'both boot commands and both camp formats');
 assert.equal(checkGate(needs(isolated)).scope,'focused');
 const skipped=needs(isolated);skipped['focused-shards'].result='skipped';
 assert.throws(()=>checkGate(skipped),/focused-shards/);
 for(const other of ['dev/version.json','dev/src/core/save.js','dev/src/ui/events.js',
   'dev/tests/smoke/campaign20.mjs','dev/tests/smoke/memory-ix-dom.mjs']){
  const before=classify([other],{focused:true}),mixed=classify([file,other],{focused:true});
  assert.equal(mixed.test_only_no_runtime,false,other+' retains runtime baseline');
  assert.ok(mixed.groups.includes('pwa'),other+' retains PWA');
  for(const group of before.groups)assert.ok(mixed.groups.includes(group),'lost owner: '+other+' '+group);
  assert.deepEqual(selectCamp(mixed),campCommands,other+' executes each format exactly once');
 }
 const campaign=workflow.split('\n  ui-campaign:\n')[1].split('\n  campaign-lifecycle:\n')[0];
 const legacy=campaign.split(/\n      - /).find(step=>step.includes('name: CAMP real panorama'));
 assert.ok(legacy,'legacy/manual full camp coverage retained');
 assert.match(legacy,/if: \$\{\{ needs.plan.outputs.scope != 'focused' && \(/,'no duplicate camp during focused CI');
 for(const artifact of ['dist/pwa/index.html','dist/artifact.html'])
  assert.equal(legacy.split('node '+file.slice(4)+' '+artifact).length-1,1,'legacy both-format owner: '+artifact);
 assert.equal((workflow.match(/node tests\/smoke\/pkg10-lobby\.mjs /g)||[]).length,2,'only the nonfocused legacy pair is invoked directly');
 assert.ok(focusedJob.includes('Upload CAMP panorama runtime evidence'));
 assert.ok(focusedJob.includes('dune-camp-${{ github.run_number }}-${{ github.run_attempt }}-${{ matrix.shard }}'));
 assert.ok(focusedJob.includes('path: dev/dist/pkg10-shots/'),'camp evidence remains outside the immutable production build');
 console.log('PASS camp exact both-format owner, mixed coverage, legacy full route and no duplicate PWA invocation');
}
