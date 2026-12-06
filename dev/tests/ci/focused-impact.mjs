// CI-OPT-G2: exact invocation ownership and conservative positive scope.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { parse } from 'acorn';
import { simple } from 'acorn-walk';
import { classify, validatePlan, compiledTestOnly, testOnlyNoRuntime, proofScopeKey } from '../../tools/ci-policy.mjs';
import { FOCUSED_OWNERS, focusedOwner, directFocusedCommands, ARTIFACTS, BOOTSTRAP_DIRECT, BOOTSTRAP_ART } from '../../tools/ci-focused-contracts.mjs';
import { commandsFor } from '../../tools/ci-focused.mjs';
import { atomicCommands } from '../../tools/ci-focused-shards.mjs';
import { SCOPED_CSS_PROOF, MODE_CSS } from '../../tools/ci-scoped-css-policy.mjs';
import { compareScopedCss, proveScopedCss, verifyScopedCssPlan, verifyFocusedPaths } from '../../tools/ci-scoped-css-proof.mjs';
import { planForEvent } from '../../tools/ci-plan.mjs';

const focus=(paths,opts={})=>classify(paths,{focused:true,...opts});
const boot='tests/ci/arch02c-b3-b1c-b3-mandatory-boot-acceptance.mjs';
const boots=ARTIFACTS.map(a=>[boot,[a]]);
const unique=commands=>[...new Map(commands.map(c=>[JSON.stringify(c),c])).values()];
const commandKeys=commands=>commands.map(JSON.stringify).sort();
const owners=Object.keys(FOCUSED_OWNERS);
assert.ok(owners.length>40,'existing focused CLI registry must cover the real suite');
for(const file of owners){
  const plan=focus([file]);
  assert.equal(compiledTestOnly(plan.paths),true,file);
  assert.equal(testOnlyNoRuntime(plan.paths),true,file);
  assert.deepEqual(plan.groups,['build','golden'],file);
  const direct=directFocusedCommands([file]);
  assert.deepEqual(direct,focusedOwner(file)==='source'?[[file.slice(4),[]]]:ARTIFACTS.map(a=>[file.slice(4),[a]]));
  assert.deepEqual(commandsFor(plan),unique([...boots,...direct]),file);
  assert.throws(()=>validatePlan({...plan,test_only_no_runtime:false}),/Forged/);
  const version=focus([file,'dev/version.json']);
  assert.equal(version.test_only_no_runtime,false);
  assert.ok(version.groups.includes('pwa'),'version restores publication baseline');
  const mixed=focus([file,'dev/src/core/save.js']);
  assert.equal(mixed.test_only_no_runtime,false);
  assert.ok(mixed.groups.includes('ui'),'shared save retains native checks');
  const actual=commandKeys(commandsFor(mixed));
  for(const key of commandKeys(direct))assert.ok(actual.includes(key),'direct edited test omitted: '+file);
}
const pair=['dev/tests/ci/arch02c-b1-checkpoint-acceptance.mjs','dev/tests/ci/find-core.mjs'];
assert.deepEqual(commandsFor(focus([...pair,'README.md'])),unique([...boots,...directFocusedCommands(pair)]));
for(const file of ['dev/tests/lib/load.mjs','dev/tests/fixtures/saves/03-late.json',
  'dev/tests/ci/shop-catalog.mjs','dev/tests/ci/shop-art-browser.mjs',
  'dev/tests/ci/unregistered.mjs','dev/tools/ci-policy.mjs','dev/src/ui/events.js',
  'dev/tests/smoke/dom.mjs','dev/tests/ci/shop-art/roster.mjs']){
  const p=focus([pair[0],file]);assert.equal(compiledTestOnly(p.paths),false,file);
  assert.equal(p.test_only_no_runtime,false,file);
  assert.ok(p.groups.includes('pwa'),file);
}
const counts=[
  ['dev/tests/ci/arch02c-b1-checkpoint-acceptance.mjs',8],
  ['dev/tests/ci/arch02d-b4b1b-archive-pressure.mjs',12],
  ['dev/tests/ci/econ01-energy-acceptance.mjs',10],
];
for(const [file,oldCount] of counts){
  const count=commandsFor(focus([file])).length;
  assert.equal(count,4);
  console.log('G2 exact test-only counterfactual:',file,oldCount,'->',count,'focused commands; runtime baseline not triggered');
}
// Previously a direct edit to this source-level CLI did not guarantee that
// the script ran at all. The new exact owner repairs that missing route.
assert.ok(commandsFor(focus(['dev/tests/baron-bh9-event.mjs'])).some(([f])=>f==='tests/baron-bh9-event.mjs'));

// Independent audit of current tracked test imports. A module which exports
// helpers or is statically imported by another test is not a standalone CLI.
const root=fileURLToPath(new URL('../../../',import.meta.url));
const gitAt=(cwd,args)=>execFileSync('git',args,{cwd,encoding:'utf8',stdio:['ignore','pipe','pipe']});
const tracked=gitAt(root,['ls-files','-z','--','dev/tests']).split('\0').filter(Boolean);
const ownerSet=new Set(owners),basenames=owners.map(p=>path.posix.basename(p));
for(const file of owners)assert.ok(tracked.includes(file),'Missing tracked focused owner: '+file);
function ownerEdges(file,source){
  const ast=parse(source,{ecmaVersion:'latest',sourceType:file.endsWith('.cjs')?'script':'module',allowHashBang:true,allowReturnOutsideFunction:file.endsWith('.cjs')});
  if(ownerSet.has(file))assert.ok(!ast.body.some(n=>n.type.startsWith('Export')),'Shared/exporting focused owner: '+file);
  const edges=[];
  function check(node){
    if(node?.type!=='Literal'||typeof node.value!=='string'||!node.value.startsWith('.'))return;
    const dest=path.posix.normalize(path.posix.join(path.posix.dirname(file),node.value));
    if(ownerSet.has(dest))edges.push(dest);
  }
  simple(ast,{
    ImportDeclaration:n=>check(n.source),
    ExportNamedDeclaration:n=>check(n.source),
    ExportAllDeclaration:n=>check(n.source),
    ImportExpression:n=>check(n.source),
    CallExpression:n=>{if(n.callee.type==='Identifier'&&n.callee.name==='require')check(n.arguments[0]);},
  });
  return edges;
}
for(const file of tracked.filter(p=>/\.(?:mjs|js|cjs)$/.test(p))){
  const source=fs.readFileSync(path.join(root,file),'utf8');
  if(!ownerSet.has(file)&&!basenames.some(b=>source.includes(b)))continue;
  assert.deepEqual(ownerEdges(file,source),[],'Registered CLI is a shared test dependency: '+file);
}
assert.deepEqual(ownerEdges('dev/tests/ci/example.mjs',"import './find-core.mjs';"),['dev/tests/ci/find-core.mjs']);
assert.deepEqual(ownerEdges('dev/tests/ci/example.mjs',"await import('./find-core.mjs');"),['dev/tests/ci/find-core.mjs']);
assert.deepEqual(ownerEdges('dev/tests/ci/example.mjs',"const x='./find-core.mjs';"),[]);
console.log('PASS exact focused owner registry, both formats, shared and mixed fallback, tracked static dependency check:',owners.length,'scripts');

// CAMP-VISUAL-R1: explicit runtime consumers, not a broad ui/render3d prefix.
// These fixtures are independent of the candidate selector's source set.
const campTest='dev/tests/smoke/pkg10-lobby.mjs';
const campPair=['dist/pwa/index.html','dist/artifact.html'].map(a=>[campTest.slice(4),[a]]);
const campSources=[
  'dev/src/data/camp-layout.js',
  'dev/src/render3d/scenes/camp.js','dev/src/render3d/scenes/camp-landmarks.js',
  'dev/src/ui/views/lobby.js','dev/src/ui/events.js','dev/src/ui/notifications.js',
  'dev/src/styles/lobby.css','dev/src/styles/camp-visual.css','dev/src/styles/index.css',
];
const campOnly=commands=>commands.filter(([f])=>f===campTest.slice(4));
assert.equal(focusedOwner(campTest),'both-artifacts');
for(const file of campSources){
  assert.deepEqual(campOnly(commandsFor(focus([file]))),campPair,file);
  assert.deepEqual(campOnly(commandsFor(focus([file,campTest]))),campPair,'source and direct edit must deduplicate: '+file);
}
for(const file of ['dev/src/render3d/scenes/hero.js','dev/src/render3d/scenes/campaign-map.js',
  'dev/src/ui/recycler-screen.js','dev/src/ui/views/camp.js','dev/src/styles/campaign20.css',
  'dev/src/styles/camp-visual-preview.css','dev/tests/smoke/campaign20.mjs'])
  assert.deepEqual(campOnly(commandsFor(focus([file]))),[],'unrelated path must retain its own tests: '+file);

// Reviewed base 2277b99 selected these twenty commands for the nine-file
// camp runtime diff. Keep an independent literal lower bound, including all
// ART domains; a candidate route cannot certify itself by recomputing it.
const campRuntime=[...campSources.filter(p=>p!=='dev/src/styles/lobby.css'),'dev/tools/split.config.mjs'];
const campBaseCompiled=[
  'tests/ci/arch02c-b3-b1c-b3-mandatory-boot-acceptance.mjs',
  'tests/arch01c2a-energy.mjs','tests/arch01c2b-node-open.mjs','tests/arch01c2c-nodes-digest.mjs',
  'tests/ci/find-mode-sources.mjs','tests/ci/find-runtime-model.mjs',
  'tests/ci/atreides-command-browser.mjs','tests/ci/hud01-resource-acceptance.mjs',
  'tests/ci/ui02-unified-header-acceptance.mjs',
];
const campBase=[...campBaseCompiled.flatMap(f=>['dist/pwa/index.html','dist/artifact.html'].map(a=>[f,[a]])),
  ...['dist/pwa/index.html','dist/artifact.html'].map(a=>['tests/ci/shop-art-browser.mjs',[a,'--cases=shared,roster,shop,archive,expedition,combat,utility']])];
assert.equal(campBase.length,20,'reviewed base count');
const runtimePlan=focus(campRuntime),runtimeCommands=commandsFor(runtimePlan);
assert.deepEqual(runtimePlan.systems,['ci','content','ui','render3d']);
assert.deepEqual(runtimePlan.groups,['build','golden','pwa','ui','three-d','three-d-desktop']);
for(const key of commandKeys(campBase))assert.ok(commandKeys(runtimeCommands).includes(key),'lost reviewed camp consumer: '+key);
assert.deepEqual(commandKeys(runtimeCommands.filter(c=>!commandKeys(campBase).includes(JSON.stringify(c)))),commandKeys(campPair),'only two new camp commands for the original runtime diff');
const candidatePaths=[...campRuntime,campTest,'dev/version.json','dev/CHANGES_STATUS.md',
  'dev/tests/ci/ui02-unified-header-acceptance.mjs','dev/tests/ci/shop-art/archive.mjs',
  'dev/tools/ci-focused-contracts.mjs','dev/tools/ci-focused.mjs','dev/tools/ci-policy.mjs',
  'dev/tests/ci/focused.mjs','dev/tests/ci/focused-impact.mjs','dev/tests/ci/focused-shards.mjs',
  '.github/workflows/validate-pwa.yml'];
const candidate=focus(candidatePaths),candidateCommands=commandsFor(candidate);
assert.deepEqual(candidate.groups,runtimePlan.groups,'routing does not narrow the existing runtime groups');
const candidateKeys=commandKeys(candidateCommands);
for(const key of commandKeys([...campBase,...campPair,...directFocusedCommands(BOOTSTRAP_DIRECT)]))
  assert.ok(candidateKeys.includes(key),'missing base, camp or mandatory bootstrap command: '+key);
assert.equal(candidateCommands.length,29,'20 reviewed + 2 camp + 7 mandatory registry bootstrap');
assert.equal(atomicCommands(candidate).length,41);
assert.equal(candidate.test_only_no_runtime,false);
assert.equal(new Set(candidateKeys).size,candidateCommands.length,'no repeated compound command');
console.log('PASS camp source ownership, negative paths, reviewed twenty-command subset and complete candidate bootstrap');

// Positive scoped paint proof: whole CSS text must be byte-identical outside
// existing simple paint values inside explicitly reviewed root selectors.
const roster='dev/src/styles/roster-art.css';
const raid='dev/src/styles/raid-art.css';
const baseCss='/* unchanged */\n.roster-art .title{color:#abc;width:10px;background-color:#123456}\nbody{color:#111}\n@media(max-width:720px){.roster-art .title{color:#555}}\n';
const nextCss=baseCss.replace('color:#abc','color:#def').replace('background-color:#123456','background-color:transparent');
assert.equal(compareScopedCss(baseCss,nextCss,roster),SCOPED_CSS_PROOF);
assert.equal(compareScopedCss(baseCss,baseCss,roster),null);
for(const [file,selector] of Object.entries(MODE_CSS)){
  const a=selector+' .title{color:#123456}';
  assert.equal(compareScopedCss(a,a.replace('#123456','#abcdef'),file),SCOPED_CSS_PROOF,file);
}
for(const after of [
  nextCss.replace('width:10px','width:20px'),
  nextCss.replace('body{color:#111}','body{color:#222}'),
  nextCss.replace('color:#555','color:#666'),
  nextCss.replace('.roster-art .title{','.roster-art .other{'),
  nextCss.replace('color:#def','color:var(--global)'),
  nextCss.replace('color:#def','color:#def!important'),
  nextCss.replace('color:#def','color:#def;position:fixed'),
  nextCss.replace('/* unchanged */','/* different */'),
  '@import "other.css";'+nextCss,
  nextCss+'\n.roster-art .title{color:#777}',
  nextCss+'/* unclosed',
])assert.equal(compareScopedCss(baseCss,after,roster),null,after);
for(const selector of [
  'body','.roster-artifact .title','.roster-art + body',
  '.roster-art ~ .other','.roster-art .title, body','.roster-art:has(body)',
  '.roster-art .title:not(.other)','.roster-art .title[data-x]',
  '@keyframes r5-animation','.roster-art .title\\,body',
]){
  const a=selector+'{color:#abc}';
  assert.equal(compareScopedCss(a,a.replace('#abc','#def'),roster),null,selector);
}
assert.equal(compareScopedCss(baseCss,nextCss,'dev/src/styles/index.css'),null);
const realRoster=fs.readFileSync(path.join(root,roster),'utf8');
const realRule=realRoster.match(/\.roster-art \.rpw strong\{[^{}]*?color:#[a-f0-9]{6}[^{}]*\}/i)?.[0];
assert.ok(realRule,'Reviewed current roster declaration fixture missing');
const realEdit=realRoster.replace(realRule,realRule.replace(/color:#[a-f0-9]{6}/i,'color:#a1b2c3'));
assert.equal(compareScopedCss(realRoster,realEdit,roster),SCOPED_CSS_PROOF,'actual tracked mode stylesheet paint edit');

// The original ART domain, both formats and dedicated mode checks remain.
for(const [file,art] of [[roster,'roster'],[raid,'expedition'],
 ['dev/src/styles/squad-art.css','combat'],['dev/src/styles/battle-result-art.css','combat']]){
  const broad=focus([file]),narrow=focus([file],{scopedCssProof:SCOPED_CSS_PROOF});
  assert.ok(broad.groups.includes('ui'));
  assert.deepEqual(narrow.groups,['build','golden','pwa']);
  const before=commandsFor(broad),after=commandsFor(narrow);
  assert.deepEqual(after,before.filter(([f])=>!f.endsWith('hud01-resource-acceptance.mjs')));
  assert.deepEqual(atomicCommands(narrow).filter(([f])=>f.endsWith('shop-art-browser.mjs')),
    ARTIFACTS.map(a=>['tests/ci/shop-art-browser.mjs',[a,'--cases='+art]]));
  assert.equal(narrow.test_only_no_runtime,false);
  assert.notEqual(proofScopeKey('focused',[file]),proofScopeKey('focused',[file],undefined,SCOPED_CSS_PROOF));
  assert.throws(()=>validatePlan({...broad,scoped_css_proof:SCOPED_CSS_PROOF}),/Invalid selected jobs/);
  console.log('G2 scoped paint counterfactual:',file,before.length,'->',after.length,'focused commands; unrelated UI job omitted');
}
assert.throws(()=>focus([roster,'dev/src/ui/events.js'],{scopedCssProof:SCOPED_CSS_PROOF}),/Invalid scoped CSS/);
assert.throws(()=>focus([roster],{scopedCssProof:'forged'}),/Invalid scoped CSS/);
const bootstrap=focus(['dev/tools/ci-focused-contracts.mjs','dev/tools/ci-scoped-css-proof.mjs']);
const bc=atomicCommands(bootstrap);
for(const key of commandKeys(directFocusedCommands(BOOTSTRAP_DIRECT)))assert.ok(commandKeys(bc).includes(key));
for(const id of BOOTSTRAP_ART)for(const a of ARTIFACTS)
  assert.ok(bc.some(([f,args])=>f==='tests/ci/shop-art-browser.mjs'&&args[0]===a&&args[1]==='--cases='+id));
assert.equal(bootstrap.test_only_no_runtime,false);

// Actual temporary Git diff, not merely a caller-supplied path list.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'dune-impact-'));
const git=args=>gitAt(dir,args).trim();
const write=(p,s)=>{const f=path.join(dir,p);fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,s);};
const commit=()=>{git(['add','.']);git(['commit','-qm','fixture']);return git(['rev-parse','HEAD']);};
try{
  git(['init','-q']);git(['config','user.name','CI fixture']);git(['config','user.email','ci@example.invalid']);
  write(roster,baseCss);write(raid,'.raid-art .title{color:#abc}');write('dev/version.json','{"v":1}');
  const a=commit();
  write(roster,nextCss);write(raid,'.raid-art .title{color:#def}');write('dev/version.json','{"v":2}');
  const b=commit(),event={pull_request:{base:{sha:a}}};
  assert.equal(proveScopedCss(a,b,dir),SCOPED_CSS_PROOF);
  const p=await planForEvent('pull_request',event,b,dir,{lookup:async()=>null,env:{}});
  assert.equal(p.scoped_css_proof,SCOPED_CSS_PROOF);
  assert.deepEqual(p.groups,['build','golden','pwa']);
  verifyFocusedPaths(p,'pull_request',event,b,dir);
  verifyScopedCssPlan(p,'pull_request',event,b,dir);
  assert.throws(()=>verifyScopedCssPlan({...p,paths:p.paths.filter(x=>x!==raid)},'pull_request',event,b,dir),/complete checkout diff/);
  assert.throws(()=>verifyScopedCssPlan(p,'workflow_dispatch',{},b,dir),/actual PR\/push diff/);
  const scopeKey=proofScopeKey(p.scope,p.paths,p.art_event_proof,p.scoped_css_proof);
  const reuse={...p,mode:'reuse',groups:['build'],proof:{run_id:42,exact:true,
    fingerprint:p.fingerprint,behavior:p.behavior,coverage:p.coverage,artifact_id:23,
    artifact_digest:'sha256:'+'a'.repeat(64),scope_key:scopeKey}};
  assert.equal(validatePlan(reuse).mode,'reuse');
  assert.throws(()=>validatePlan({...reuse,proof:{...reuse.proof,scope_key:proofScopeKey(p.scope,p.paths)}}),/different test scope/);
  write('dev/src/ui/events.js','export const changed=true;');
  const c=commit();
  assert.equal(proveScopedCss(a,c,dir),null);
  const broad=await planForEvent('pull_request',event,c,dir,{lookup:async()=>null,env:{}});
  assert.equal(broad.scoped_css_proof,undefined);
  assert.ok(broad.groups.includes('ui'));
  assert.throws(()=>verifyScopedCssPlan({...p,paths:broad.paths},'pull_request',event,c,dir),/Invalid scoped CSS/);
  assert.throws(()=>verifyFocusedPaths(p,'pull_request',event,c,dir),/complete checkout diff/);
}finally{fs.rmSync(dir,{recursive:true,force:true});}
console.log('PASS scoped CSS byte proof, real stylesheet, full Git diff, immutable scope key, candidate bootstrap and negative routes');
