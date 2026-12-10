import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {setTimeout as sleep} from 'node:timers/promises';
const root=path.dirname(fileURLToPath(import.meta.url));process.chdir(root);
const appId='org.dunegoh.ipaqualification';
const derived=fs.mkdtempSync(path.join(process.env.RUNNER_TEMP||'/tmp','dune-ipa-q1-'));
const sim=(args,opts={})=>execFileSync('xcrun',['simctl',...args],{encoding:'utf8',timeout:180000,...opts});
// Pick by conventional device profile across all runtimes, not the newest
// runtime's first entry (which previously selected a special iPhone Duo).
function choosePhone(devices) {
  const conventional = /^iPhone \d+(?:[a-z])?(?: (?:Pro Max|Pro|Plus|mini))?$/;
  const standard = /^com\.apple\.CoreSimulator\.SimRuntime\.iOS-\d+-\d+(?:-\d+)?$/;
  const candidates = Object.entries(devices)
    .filter(([runtime]) => runtime.includes('.iOS-'))
    .flatMap(([runtime, entries]) => entries
      .filter(d => d.isAvailable && conventional.test(d.name) && ['Booted','Shutdown'].includes(d.state))
      .map(d => ({...d, runtime})));
  const rank = d => [
    Number(d.state === 'Booted'),
    Number(standard.test(d.runtime)),
    Number(d.name === 'iPhone 17 Pro Max'),
    Number(d.name.startsWith('iPhone 17'))
  ];
  candidates.sort((a,b) => {
    const ar = rank(a), br = rank(b);
    for (let i=0;i<ar.length;i++) if (ar[i] !== br[i]) return br[i]-ar[i];
    return b.runtime.localeCompare(a.runtime,undefined,{numeric:true}) ||
      b.name.localeCompare(a.name,undefined,{numeric:true}) ||
      a.udid.localeCompare(b.udid);
  });
  return candidates[0];
}
function selectorSelfTest() {
  const ordinary = 'com.apple.CoreSimulator.SimRuntime.iOS-27-1';
  const special = 'com.apple.CoreSimulator.SimRuntime.iOS-27-2-iPhone19-4';
  const older = 'com.apple.CoreSimulator.SimRuntime.iOS-26-0';
  const d = (name,udid,state='Shutdown',isAvailable=true) => ({name,udid,state,isAvailable});
  assert.equal(choosePhone({[special]:[d('iPhone Duo','duo')],
    [ordinary]:[d('iPhone 17','base'),d('iPhone 17 Pro Max','target')]}).udid,'target');
  assert.equal(choosePhone({[ordinary]:[d('iPhone 17 Pro Max','target')],
    [older]:[d('iPhone 16','ready','Booted')]}).udid,'ready');
  assert.equal(choosePhone({[ordinary]:[d('iPhone 17 Pro Max','disabled','Shutdown',false),
    d('iPhone 16 Pro','fallback')]}).udid,'fallback');
  assert.equal(choosePhone({[special]:[d('iPhone Duo','duo')]}),undefined);
  console.log('Simulator selection fixtures PASS');
}
selectorSelfTest();

const hostArch=execFileSync('/usr/bin/uname',['-m'],{encoding:'utf8'}).trim();
assert.ok(['arm64','x86_64'].includes(hostArch),'unsupported simulator host architecture');
console.log('Simulator runner architecture:',hostArch);
execFileSync('xcodebuild',['-project','ios/App/App.xcodeproj','-scheme','App','-configuration','Debug','-sdk','iphonesimulator','-destination','generic/platform=iOS Simulator','-derivedDataPath',derived,'CODE_SIGNING_ALLOWED=NO','build'],{stdio:'inherit',timeout:480000});
const app=path.join(derived,'Build/Products/Debug-iphonesimulator/App.app');
// Preserve the known-working generic destination. Inspect the built binary
// rather than passing a conflicting architecture flag to xcodebuild.
const architectures=execFileSync('/usr/bin/lipo',['-archs',path.join(app,'App')],{encoding:'utf8'}).trim().split(/\s+/);
assert.ok(architectures.includes(hostArch),'compiled simulator app lacks runner architecture');
console.log('Compiled simulator architectures:',architectures.join(' '));
const receipt=JSON.parse(fs.readFileSync('evidence/web-receipt.json','utf8'));
assert.equal(receipt.appId,appId);
const info=JSON.parse(execFileSync('/usr/bin/plutil',['-convert','json','-o','-',path.join(app,'Info.plist')],{encoding:'utf8'}));
assert.equal(info.CFBundleIdentifier,appId);
assert.equal(info.UIMainStoryboardFile,undefined);
assert.deepEqual(info.UISupportedInterfaceOrientations,['UIInterfaceOrientationLandscapeLeft','UIInterfaceOrientationLandscapeRight']);
for(const [name,hash] of Object.entries(receipt.files))assert.equal(createHash('sha256').update(fs.readFileSync(path.join(app,'public',name))).digest('hex'),hash,'compiled resource mismatch '+name);
assert.ok(!fs.existsSync(path.join(app,'public','sw.js')));
const list=JSON.parse(sim(['list','devices','available','-j']));
const device=choosePhone(list.devices);
assert.ok(device,'no conventional simulator');
console.log('Selected simulator:',JSON.stringify(device));
let booted=false,installed=false;
try{
  booted=device.state!=='Booted';
  sim(['bootstatus',device.udid,...(booted?['-b']:[])],{stdio:'inherit',timeout:360000,killSignal:'SIGKILL'});
  // Boot completion alone did not guarantee the installation service was ready.
  // Require a successful real application inventory before the single install.
  try {
    console.log('Checking application installation service readiness');
    sim(['listapps',device.udid],{timeout:120000,maxBuffer:8*1024*1024});
    console.log('Installing verified simulator app (one bounded 420s attempt)');
    sim(['install',device.udid,app],{stdio:'inherit',timeout:420000,killSignal:'SIGKILL'});
    installed=true;
  } catch (e) {
    console.error('Simulator installation/readiness failed:',e.code||e.message);
    for(const args of [['list','devices','available','-j'],['get_app_container',device.udid,appId,'app']]){
      try { console.error(sim(args,{timeout:15000,maxBuffer:1024*1024})); } catch (_) {}
    }
    throw e;
  }
  const installedApp=sim(['get_app_container',device.udid,appId,'app'],{timeout:60000}).trim();
  assert.ok(path.isAbsolute(installedApp),'missing installed application container');
  const installedInfo=JSON.parse(execFileSync('/usr/bin/plutil',['-convert','json','-o','-',path.join(installedApp,'Info.plist')],{encoding:'utf8'}));
  assert.equal(installedInfo.CFBundleIdentifier,appId);
  for(const [name,hash] of Object.entries(receipt.files))assert.equal(createHash('sha256').update(fs.readFileSync(path.join(installedApp,'public',name))).digest('hex'),hash,'installed resource mismatch '+name);
  assert.ok(!fs.existsSync(path.join(installedApp,'public','sw.js')));
  console.log('Installed application identity and exact resource receipt PASS');
  const data=sim(['get_app_container',device.udid,appId,'data']).trim();
  const docs=path.join(data,'Documents');
  for(const phase of ['first','restart','resume'])assert.ok(!fs.existsSync(path.join(docs,'report-'+phase+'.json')),'stale qualification report: '+phase);
  async function readReport(phase){
    const reportPath=path.join(docs,'report-'+phase+'.json');
    const stagePath=path.join(docs,'stage.json');
    let last='';
    const deadline=Date.now()+210000;
    do{
      if(fs.existsSync(stagePath)){
        const stage=fs.readFileSync(stagePath,'utf8');
        if(stage!==last){console.log('NATIVE_STAGE',stage);last=stage;}
      }
      if(fs.existsSync(reportPath)){
        const result=JSON.parse(fs.readFileSync(reportPath,'utf8'));
        console.log('Q1_'+phase.toUpperCase(),JSON.stringify(result,null,2));
        fs.writeFileSync('evidence/report-'+phase+'.json',JSON.stringify(result,null,2));
        const required=['boot','graphics','localResources',...(phase==='first'?['verifiedExport','protectedImport']:['retainedProgress'])];
        assert.equal(result.phase,phase);
        assert.equal(result.origin,'capacitor://localhost');
        assert.deepEqual(result.errors,{});
        for(const key of required)assert.equal(result.tests[key],true,phase+': '+key);
        return result;
      }
      if(Date.now()>=deadline)break;
      await sleep(1000);
    }while(true);
    throw Error('missing report '+phase+'; last stage '+last);
  }
  sim(['launch',device.udid,appId],{stdio:'inherit'});
  const first=await readReport('first');
  sim(['terminate',device.udid,appId],{stdio:'inherit'});
  sim(['launch',device.udid,appId],{stdio:'inherit'});
  const restart=await readReport('restart');
  assert.equal(restart.expectedSolari,first.expectedSolari,'currency changed after cold relaunch');
  sim(['io',device.udid,'screenshot',path.join(root,'evidence','camp-restart.png')],{stdio:'inherit',timeout:60000});
  assert.ok(!fs.existsSync(path.join(docs,'report-resume.json')),'resume evidence appeared before native transition');
  // Real foreground/background transition, not a synthetic visibility event.
  sim(['launch',device.udid,'com.apple.Preferences'],{stdio:'inherit'});
  await sleep(3000);
  sim(['launch',device.udid,appId],{stdio:'inherit'});
  const resume=await readReport('resume');
  assert.equal(resume.expectedSolari,first.expectedSolari,'currency changed after foreground');
  sim(['io',device.udid,'screenshot',path.join(root,'evidence','camp-resume.png')],{stdio:'inherit',timeout:60000});
  console.log('DUNE-IPA-01 Q1 SIMULATOR PASS');
}finally{
  if(installed){try{sim(['terminate',device.udid,appId],{timeout:30000});}catch{}try{sim(['uninstall',device.udid,appId],{timeout:30000});}catch{}}
  if(booted){try{sim(['shutdown',device.udid],{timeout:30000});}catch{}}
}
