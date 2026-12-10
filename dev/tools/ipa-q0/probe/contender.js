// Distinct same-origin document; never touch any game save key.
window.tryProbeLock = name => navigator.locks.request(name, {
  mode: 'exclusive', ifAvailable: true
}, lock => Boolean(lock));
