import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { classify, validatePlan, systemsForPaths, RELEASE, directTestOnly, testOnlyNoRuntime, proofScopeKey } from './ci-policy.mjs';
import { inputs, changedPaths, campaignRegistryOnly, git } from './ci-inputs.mjs';
import { proveEventSelection } from './ci-event-proof.mjs';
import { proveScopedCss } from './ci-scoped-css-proof.mjs';
import { copyCandidate, verifyUiCopy } from './ci-ui-copy.mjs';
import { findProof, findMainPushProof } from './ci-proof.mjs';
import { shardPlan } from './ci-focused-shards.mjs';
export { classify, changedPaths };
export async function planForEvent(eventName,event,head,cwd=process.cwd(),{lookup=findProof,lookupMain=findMainPushProof,env=process.env}={}) {
  const key=inputs(cwd);
  // Manual publish is not a reason to rerun unrelated regressions. Only an
  // exact, complete successful push of the *current main SHA* with immutable
  // artifact/coverage receipt may authorize the scoped reuse route. Otherwise
  // keep the original full fail-closed workflow_dispatch behaviour.
  if (eventName === 'workflow_dispatch' &&
      (event?.inputs?.publish === true || event?.inputs?.publish === 'true') &&
      env.GITHUB_REF === 'refs/heads/main') {
    try {
      const proof = await lookupMain({
        eventName, event, head, ref: env.GITHUB_REF,
        repo: env.GITHUB_REPOSITORY, runId: env.GITHUB_RUN_ID,
        token: env.GITHUB_TOKEN, ...key,
      });
      if (proof?.exact === true && proof.source_sha === head && proof.scope !== 'docs') {
        const plan = {
          ...key, mode: 'reuse', scope: proof.scope,
          paths: [...proof.paths],
          ...(proof.scope === 'focused' ? { systems: systemsForPaths(proof.paths), direct_test_only: directTestOnly(proof.paths), test_only_no_runtime: testOnlyNoRuntime(proof.paths) } : {}),
          ...(proof.art_event_proof===undefined?{}:{art_event_proof:proof.art_event_proof}),
          ...(proof.scoped_css_proof===undefined?{}:{scoped_css_proof:proof.scoped_css_proof}),
          groups: ['build'],
          coverage: [...proof.coverage], proof,
          reason: 'Manual release: exact current-main certified push #' + proof.run_id,
        };
        return validatePlan(plan);
      }
    } catch { /* No trusted exact-main proof: run full regression, never skip. */ }
  }
  // Full regression is a manual, explicit diagnostic choice only.
  // Manual publication with no certified main push does NOT start full tests.
  if(eventName==='workflow_dispatch' &&
     event?.inputs?.full_regression!==true &&
     event?.inputs?.full_regression!=='true')
    throw Error('No exact-main release proof. Full regression requires explicit full_regression=true.');
  const base=eventName==='pull_request'?event.pull_request?.base?.sha:event.before;
  let plan;
  if(!['pull_request','push'].includes(eventName)) plan=classify([],{forceFull:true});
  else {
    try {
      const paths=changedPaths(base,head,cwd);
      let campaignRegistry=false;
      if(paths.includes('dev/tools/split.config.mjs')) {
        try {campaignRegistry=campaignRegistryOnly(base,head,cwd);} catch {}
      }
      // Full-source diff, not filenames, must prove every edited byte is
      // restricted to approved visible text nodes / display-name literals.
      const verifiedUiCopy = paths.length > 0 && paths.every(copyCandidate) &&
        verifyUiCopy(base,head,cwd);
      plan=classify(paths,{campaignRegistry,verifiedUiCopy,focused:true});
      if(plan.scope==='focused'){
        const artEventProof=proveEventSelection(base,head,cwd);
        if(artEventProof)plan.art_event_proof=artEventProof;
        const scopedCssProof=proveScopedCss(base,head,cwd);
        if(scopedCssProof)plan=classify(paths,{campaignRegistry,verifiedUiCopy,focused:true,scopedCssProof});
      }
    } catch (error) {throw Error('Cannot safely classify CI diff (no automatic full fallback): '+error.message);}
  }
  plan={...plan,...key};
  if(plan.mode==='docs'||!['pull_request','push'].includes(eventName))return validatePlan(plan);
  let proof;
  try { proof=await lookup({eventName,event,head,repo:env.GITHUB_REPOSITORY,runId:env.GITHUB_RUN_ID,token:env.GITHUB_TOKEN,...key,required:plan.groups,requiredScopeKey:proofScopeKey(plan.scope,plan.paths,plan.art_event_proof,plan.scoped_css_proof)}); }
  catch {plan.reason+='; proof unavailable, running selected checks';}
  // A test-only receipt must never authorize a version-only rebuild without
  // the release baseline. The scope key also distinguishes both routes.
  if(proof && (!testOnlyNoRuntime(plan.paths)||proof.exact)){
    plan={...plan,proof,mode:proof.exact?'reuse':'release',groups:proof.exact?['build']:[...RELEASE],coverage:[...proof.coverage],reason:proof.exact?'Identical inputs: reuse verified build and coverage from run '+proof.run_id:'Only release version changed: rebuild + golden + PWA; inherit behavior checks from run '+proof.run_id};
  }
  return validatePlan(plan);
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  if(git(['rev-parse','HEAD']).trim()!==process.env.GITHUB_SHA)throw Error('Checkout does not match event SHA');
  const event=JSON.parse(fs.readFileSync(process.env.GITHUB_EVENT_PATH,'utf8'));
  const plan=await planForEvent(process.env.GITHUB_EVENT_NAME,event,process.env.GITHUB_SHA);
  console.log(JSON.stringify(plan,null,2));
  const shards=plan.scope==='focused'&&plan.mode!=='reuse'?shardPlan(plan):null;
  const out={focused_shards:JSON.stringify(shards),focused_matrix:JSON.stringify(shards?shards.shards.map(s=>s.id):[0]),mode:plan.mode,scope:plan.scope,reuse_run_id:plan.mode==='reuse'?plan.proof.run_id:'',decision:JSON.stringify(plan),...Object.fromEntries(['build','golden','pwa','ui','ui-campaign','campaign-lifecycle','ui-heroes','ui-arena','three-d','three-d-desktop','perf','bh8-preview','bh98-procedural','md-ult1','arena-animation','arena-ab'].map(k=>[k,String(plan.groups.includes(k))]))};
  if(process.env.GITHUB_OUTPUT)fs.appendFileSync(process.env.GITHUB_OUTPUT,Object.entries(out).map(([k,v])=>k+'='+v).join('\n')+'\n');
  if(process.env.GITHUB_STEP_SUMMARY)fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,`### CI plan\n\nMode: **${plan.mode}**, scope: **${plan.scope}**. ${plan.reason}.\n\n| Job | Required |\n|---|---|\n`+Object.entries(out).filter(([k])=>plan.groups.includes(k)||['golden','pwa','ui-campaign','campaign-lifecycle','three-d','three-d-desktop','arena-ab'].includes(k)).map(([k,v])=>`| ${k} | ${v} |`).join('\n')+'\n');
}
