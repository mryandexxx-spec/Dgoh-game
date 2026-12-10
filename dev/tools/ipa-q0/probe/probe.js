'use strict';
// Research only. No game code, real progress, save keys, or network endpoints.
const report = { probeVersion: 1, origin: location.origin, href: location.href,
  tests: {}, errors: {}, previous: null, next: null };
const storageKey = 'dune-ipa-q0-storage-probe';
const lockName = 'dune-ipa-q0-native-exclusive';
async function bounded(promise, ms = 5000) {
  let timer;
  try {
    return await Promise.race([promise, new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error('timeout')), ms);
    })]);
  } finally { clearTimeout(timer); }
}
function phase(name) {
  try { window.webkit.messageHandlers.duneProbePhase.postMessage({phase:name}); }
  catch (_) { /* diagnostic transport is independent of test assertions */ }
}
phase('javascript-started');
async function test(name, fn) {
  phase('testing:' + name);
  try {
    const value = await fn();
    report.tests[name] = value === true;
    if (value !== true) report.errors[name] = 'assertion failed';
  } catch (e) {
    report.tests[name] = false;
    report.errors[name] = String(e && e.name) + ': ' + String(e && e.message);
  }
  phase('tested:' + name + ':' + report.tests[name]);
}
async function locks() {
  if (!navigator.locks || typeof navigator.locks.request !== 'function')
    throw new Error('native Web Locks unavailable');
  const frame = document.createElement('iframe');
  frame.hidden = true;
  const loaded = new Promise((resolve, reject) => {
    frame.onload = resolve; frame.onerror = reject;
  });
  frame.src = 'contender.html';
  document.body.append(frame);
  let release;
  let ownerRequest;
  try {
    await bounded(loaded);
    const child = frame.contentWindow;
    if (!child || typeof child.tryProbeLock !== 'function')
      throw new Error('same-origin contender inaccessible');
    if (!await bounded(child.tryProbeLock(lockName))) return false;
    let acknowledge;
    const acquired = new Promise(resolve => { acknowledge = resolve; });
    const hold = new Promise(resolve => { release = resolve; });
    ownerRequest = navigator.locks.request(lockName, {
      mode: 'exclusive', ifAvailable: true
    }, lock => {
      acknowledge(Boolean(lock));
      if (lock) return hold;
    });
    // Surface request rejection even if no callback acknowledges ownership.
    const rejected = ownerRequest.then(() => {
      throw new Error('owner request ended before exclusive lease was held');
    }, e => { throw e; });
    // Avoid an unhandled rejection when ownerRequest eventually settles.
    rejected.catch(() => {});
    if (!await bounded(Promise.race([acquired, rejected]))) return false;
    if (await bounded(child.tryProbeLock(lockName))) return false;
    release();
    await bounded(ownerRequest);
    ownerRequest = null;
    return await bounded(child.tryProbeLock(lockName)) === true;
  } finally {
    if (release) release();
    if (ownerRequest) ownerRequest.catch(() => {});
    frame.remove();
  }
}
async function worker() {
  const url = URL.createObjectURL(new Blob(['self.postMessage(42);'], {type:'text/javascript'}));
  let w;
  try {
    w = new Worker(url);
    const result = await bounded(new Promise((resolve, reject) => {
      w.onmessage = e => resolve(e.data);
      w.onerror = e => reject(new Error(e.message || 'worker error'));
    }));
    return result === 42;
  } finally {
    if (w) w.terminate();
    URL.revokeObjectURL(url);
  }
}
async function run() {
  await test('localOrigin', () => location.protocol === 'capacitor:' && location.hostname === 'localhost');
  await test('secureContext', () => window.isSecureContext === true);
  await test('crypto', async () => {
    const digest = new Uint8Array(await bounded(crypto.subtle.digest('SHA-256', new Uint8Array())));
    return [...digest].map(x => x.toString(16).padStart(2,'0')).join('') ===
      'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855';
  });
  await test('localStorage', () => {
    report.previous = localStorage.getItem(storageKey);
    localStorage.setItem(storageKey,'dune-ipa-q0-v1');
    report.next = localStorage.getItem(storageKey);
    return report.next === 'dune-ipa-q0-v1';
  });
  await test('bundledFetch', async () => {
    const r = await bounded(fetch('payload.json'));
    return r.ok && (await bounded(r.json())).sentinel === 'dune-ipa-local-payload-v1';
  });
  await test('webLocks', locks);
  await test('wasm', async () => {
    const r = await bounded(WebAssembly.instantiate(new Uint8Array([0,97,115,109,1,0,0,0])));
    return r.instance instanceof WebAssembly.Instance;
  });
  await test('blobWorker', worker);
  await test('webgl2', () => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    const gl = canvas.getContext('webgl2');
    if (!gl) return false;
    try {
      gl.clearColor(1,0,0,1); gl.clear(gl.COLOR_BUFFER_BIT);
      const pixel = new Uint8Array(4);
      gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
      return pixel[0] === 255 && pixel[1] === 0 && pixel[2] === 0 && pixel[3] === 255 &&
        gl.getError() === gl.NO_ERROR;
    } finally { gl.getExtension('WEBGL_lose_context')?.loseContext(); }
  });
  document.getElementById('result').textContent = JSON.stringify(report,null,2);
  phase('javascript-tests-completed');
  // A real native handler writes this report into the simulator app sandbox.
  window.webkit.messageHandlers.duneProbe.postMessage(report);
}
run().catch(e => {
  report.errors.fatal = String(e && e.message);
  document.getElementById('result').textContent = JSON.stringify(report,null,2);
  try { window.webkit.messageHandlers.duneProbe.postMessage(report); } catch (_) {}
});
