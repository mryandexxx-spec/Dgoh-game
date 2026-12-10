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
execFileSync('xcodebuild',['-project','ios/App/App.xcodeproj','-scheme','App','-configuration','Debug',
  '-sdk','iphonesimulator','-destination','generic/platform=iOS Simulator','-derivedDataPath',derived,
  'CODE_SIGNING_ALLOWED=NO','build'],{stdio:'inherit',timeout:480000});
const app = path.join(derived,'Build/Products/Debug-iphonesimulator/App.app');
assert.ok(fs.existsSync(path.join(app,'Info.plist')),'missing compiled simulator app');
const list = JSON.parse(sim(['list','devices','available','-j']));
const runtimes = Object.keys(list.devices).filter(x=>x.includes('.iOS-')).sort((a,b)=>b.localeCompare(a,undefined,{numeric:true}));
let device;
for (const runtime of runtimes) {
  const phones = list.devices[runtime].filter(d=>d.isAvailable && d.name.startsWith('iPhone'));
  if (phones.length) { device = {...(phones.find(d=>d.name==='iPhone 17 Pro Max') || phones[0]),runtime}; break; }
}
assert.ok(device,'no available iPhone simulator');
console.log('Selected simulator:',JSON.stringify(device));
let started = false, installed = false;
try {
  if (device.state !== 'Booted') { sim(['boot',device.udid],{stdio:'inherit'}); started = true; }
  sim(['bootstatus',device.udid,'-b'],{stdio:'inherit'});
  sim(['install',device.udid,app],{stdio:'inherit'}); installed = true;
  const data = sim(['get_app_container',device.udid,appId,'data']).trim();
  const resultPath = path.join(data,'Documents','dune-q0-report.json');
  assert.ok(!fs.existsSync(resultPath),'expected fresh probe installation');
  async function launchAndRead(label) {
    sim(['launch',device.udid,appId],{stdio:'inherit'});
    for (let i=0;i<60;i++) {
      if (fs.existsSync(resultPath)) {
        const result = JSON.parse(fs.readFileSync(resultPath,'utf8'));
        console.log(label,JSON.stringify(result,null,2));
        return result;
      }
      await sleep(1000);
    }
    throw Error(label + ': missing native report after 60s');
  }
  const first = await launchAndRead('Q0_FIRST');
  sim(['terminate',device.udid,appId],{stdio:'inherit'});
  fs.unlinkSync(resultPath);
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
  if (started) { try { sim(['shutdown',device.udid]); } catch {} }
}
