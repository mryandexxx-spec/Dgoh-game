import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as sleep } from 'node:timers/promises';
const root = path.dirname(fileURLToPath(import.meta.url));
process.chdir(root);
const appId = 'org.dunegoh.qualification';
const derived = fs.mkdtempSync(path.join(process.env.RUNNER_TEMP || '/tmp','dune-ipa-q0-'));
const sim = (args, opts = {}) => execFileSync('xcrun',['simctl',...args],{encoding:'utf8',timeout:180000,...opts});
const checked = ['localOrigin','secureContext','crypto','localStorage','bundledFetch','webLocks','wasm','blobWorker','webgl2'];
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
execFileSync('xcodebuild',['-project','ios/App/App.xcodeproj','-scheme','App','-configuration','Debug',
  '-sdk','iphonesimulator','-destination','generic/platform=iOS Simulator','-derivedDataPath',derived,
  'CODE_SIGNING_ALLOWED=NO','build'],{stdio:'inherit',timeout:480000});
const app = path.join(derived,'Build/Products/Debug-iphonesimulator/App.app');
assert.ok(fs.existsSync(path.join(app,'Info.plist')),'missing compiled simulator app');
const appInfo = JSON.parse(execFileSync('/usr/bin/plutil',['-convert','json','-o','-',path.join(app,'Info.plist')],{encoding:'utf8'}));
const sceneConfig = appInfo.UIApplicationSceneManifest?.UISceneConfigurations?.UIWindowSceneSessionRoleApplication;
assert.equal(sceneConfig?.length,1,'unexpected compiled scene manifest');
assert.equal(sceneConfig[0].UISceneStoryboardFile,undefined,'compiled app still loads duplicate storyboard root');
assert.equal(appInfo.UIMainStoryboardFile,undefined,'compiled app still loads main storyboard');
assert.equal(appInfo.CFBundleIdentifier,appId,'unexpected compiled bundle id');
for (const name of ['index.html','probe.js','contender.html','contender.js','payload.json']) {
  assert.deepEqual(fs.readFileSync(path.join(app,'public',name)),fs.readFileSync(path.join('probe',name)),
    'bundled probe asset mismatch: ' + name);
}
console.log('Verified compiled scene manifest and exact bundled probe resources');
const list = JSON.parse(sim(['list','devices','available','-j']));
const inventory = Object.entries(list.devices).map(([runtime, devices]) => ({
  runtime, devices: devices.filter(d=>d.name.startsWith('iPhone')).map(({name,udid,state,isAvailable})=>({name,udid,state,isAvailable}))
}));
console.log('Available iPhone simulator inventory:',JSON.stringify(inventory));
const device = choosePhone(list.devices);
assert.ok(device,'no available conventional iPhone simulator; special profiles are not qualified');
console.log('Selected simulator:',JSON.stringify(device));
let started = false, installed = false;
try {
  // bootstatus -b itself boots a shutdown device. Avoid a second boot request
  // and give the ordinary profile a single bounded readiness window.
  started = device.state !== 'Booted';
  const bootArgs = ['bootstatus',device.udid,...(started ? ['-b'] : [])];
  console.log('Waiting for simulator boot readiness (max 360s):',JSON.stringify(bootArgs));
  try {
    sim(bootArgs,{stdio:'inherit',timeout:360000,killSignal:'SIGKILL'});
  } catch (e) {
    console.error('Simulator boot readiness failed:',e.code || e.message);
    try { console.error('Device state at failure:',sim(['list','devices','available','-j'],{timeout:20000})); } catch {}
    throw e;
  }
  sim(['install',device.udid,app],{stdio:'inherit'}); installed = true;
  const data = sim(['get_app_container',device.udid,appId,'data']).trim();
  const resultPath = path.join(data,'Documents','dune-q0-report.json');
  const stagePath = path.join(data,'Documents','dune-q0-stage.json');
  assert.ok(!fs.existsSync(resultPath) && !fs.existsSync(stagePath),'expected fresh probe installation');
  async function launchAndRead(label) {
    sim(['launch',device.udid,appId],{stdio:'inherit'});
    const deadline = Date.now() + 150000;
    let lastStage = '';
    do {
      if (fs.existsSync(stagePath)) {
        const stage = fs.readFileSync(stagePath,'utf8');
        if (stage !== lastStage) { console.log(label,'NATIVE_STAGE',stage); lastStage = stage; }
      }
      if (fs.existsSync(resultPath)) {
        const result = JSON.parse(fs.readFileSync(resultPath,'utf8'));
        console.log(label,JSON.stringify(result,null,2));
        return result;
      }
      if (Date.now() >= deadline) break;
      await sleep(1000);
    } while (true);
    console.error(label,'last native/JS stage:',lastStage || 'no native marker');
    try {
      console.error(sim(['spawn',device.udid,'log','show','--last','3m','--style','compact',
        '--predicate','process == "App" AND (eventMessage CONTAINS[c] "Dune Q0" OR eventMessage CONTAINS[c] "WebView" OR eventMessage CONTAINS[c] "Capacitor")'],
        {timeout:20000,maxBuffer:2*1024*1024}));
    } catch (e) { console.error('Bounded simulator log unavailable:',e.code || e.message); }
    throw Error(label + ': missing native report after 150s');
  }
  const first = await launchAndRead('Q0_FIRST');
  sim(['terminate',device.udid,appId],{stdio:'inherit'});
  fs.unlinkSync(resultPath);
  if (fs.existsSync(stagePath)) fs.unlinkSync(stagePath);
  const second = await launchAndRead('Q0_RESTART');
  const errors = [];
  for (const [label, report] of [['first',first],['restart',second]]) {
    if (report.probeVersion !== 1) errors.push(label + ': bad probe version');
    if (report.errors?.fatal) errors.push(label + ': ' + report.errors.fatal);
    for (const key of checked) if (report.tests?.[key] !== true) errors.push(label + ': ' + key + ' ' + (report.errors?.[key] || 'missing/failed'));
    if (report.next !== 'dune-ipa-q0-v1') errors.push(label + ': storage write mismatch');
  }
  if (first.previous !== null) errors.push('fresh install did not start with empty probe storage');
  if (second.previous !== 'dune-ipa-q0-v1') errors.push('storage not retained after process restart');
  assert.deepEqual(errors,[],'Q0 capability gate failed');
  console.log('DUNE-IPA-01 Q0 PASS — simulator capability checks only; physical device and game not qualified.');
} finally {
  if (installed) {
    try { sim(['terminate',device.udid,appId]); } catch {}
    try { sim(['uninstall',device.udid,appId]); } catch {}
  }
  if (started) { try { sim(['shutdown',device.udid],{timeout:30000}); } catch {} }
}
