'use strict';
// This file is included only in the native artifact, AFTER canonical app.js.
// Existing writer gate is authoritative; never write storage or revive old RAM.
(() => {
  const suspended = new Set(['background-suspended','pagehide','frozen','bfcache-resume']);
  let reloadQueued = false;
  function retireActive() {
    const state = start.writerLifecycle();
    if (state.armed && !state.blocked && state.reason === 'active')
      metaFill.stopWriterSession('background-suspended');
  }
  function resume(fromNative = false) {
    if (document.visibilityState !== 'visible' || reloadQueued) return;
    if (fromNative) retireActive(); // real native background transition, not simulated ownership
    const state = start.writerLifecycle();
    if (state.armed && state.blocked && suspended.has(state.reason)) {
      reloadQueued = true;
      // Fresh document and real Web Lock acquisition; never call start() again in this heap.
      location.reload();
    }
  }
  window.duneNativeSuspend = retireActive;
  window.duneNativeResume = () => resume(true);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') setTimeout(() => resume(false),0);
  });
})();
