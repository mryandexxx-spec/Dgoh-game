// Shield film: presentation-only, one bounded state per actor. No simulation writes.
const NEVER = -Infinity;
const clamp01 = n => Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 0;
const HIT_MS = 450, ACQUIRE_MS = 340, BREAK_MS = 320, HIT_GAP = 180;

export function shieldAmount(unit) {
  return unit?.alive && unit.maxShield > 0 ? clamp01(unit.shield / unit.maxShield) : 0;
}
export function createShieldState(ratio = 0, alive = true) {
  return { ratio: alive ? clamp01(ratio) : 0, alive: !!alive,
    hitAt: NEVER, lastHitAt: NEVER, acquireAt: NEVER, breakAt: NEVER,
    dx: 0, dz: 0, params: [0,0,0,0], point: [0,0,0,0], art: [0,0,0,0], film: [1,0,0,0] };
}
function cancelShieldEvents(s) {
  s.hitAt = s.lastHitAt = s.acquireAt = s.breakAt = NEVER;
  s.dx = s.dz = 0;
}
export function clearShieldState(s) {
  cancelShieldEvents(s); s.alive = false; s.ratio = 0;
  s.params.fill(0); s.point.fill(0); s.art.fill(0); s.film[1] = 0; s.film[2] = 0;
}
// Accept authoritative observations, not synthetic damage or timer callbacks.
// A delayed pulse belongs only to the uninterrupted lifetime of this shield.
export function recordShieldState(s, ratio, alive, now, contactAt = now, contact = false, dx = 0, dz = 0, reduced = false) {
  if (!alive) { clearShieldState(s); return; }
  if (!Number.isFinite(now)) return;
  ratio = clamp01(ratio);
  const old = s.ratio, when = Number.isFinite(contactAt) ? Math.max(now, contactAt) : now;
  s.alive = true; s.ratio = ratio;
  if (reduced) { cancelShieldEvents(s); return; }
  if (old > 0 && ratio === 0) {
    cancelShieldEvents(s);
    // Loss without a hit (dispel/reset) clears immediately, not a fake break.
    if (contact) s.breakAt = when;
    return;
  }
  if (old === 0 && ratio > 0) {
    cancelShieldEvents(s); s.acquireAt = now;
  }
  if (ratio > 0 && contact && old > 0 && when - s.lastHitAt >= HIT_GAP) {
    const n = Math.hypot(dx, dz);
    s.dx = Number.isFinite(n) && n > .001 ? dx/n : 0;
    s.dz = Number.isFinite(n) && n > .001 ? dz/n : 0;
    s.hitAt = s.lastHitAt = when;
  }
}
function shieldProgress(at, now, duration) {
  return Number.isFinite(at) && now >= at && now < at + duration ? (now-at)/duration : -1;
}
// Reuse the same uniform arrays every frame. No heap/mesh/texture per pulse.
export function sampleShieldState(s, now, x = 0, y = 0, z = 0, height = 1.9, phase = 0, reduced = false) {
  const p = s.params, point = s.point, a = s.art, f = s.film;
  const h = Number.isFinite(height) && height > .1 ? height : 1.9;
  const t = Number.isFinite(now) ? now : 0;
  const ratio = s.alive ? s.ratio : 0;
  if (!s.alive || reduced) cancelShieldEvents(s);
  if (t >= s.hitAt + HIT_MS) s.hitAt = NEVER;
  if (t >= s.acquireAt + ACQUIRE_MS) s.acquireAt = NEVER;
  if (t >= s.breakAt + BREAK_MS) s.breakAt = NEVER;
  let strength = ratio > 0 ? .30 + .55 * Math.sqrt(ratio) : 0;
  let pulse = 0, radius = .12, warm = 0, sweep = 0, sweepY = 0;
  if (s.alive && !reduced) {
    if (ratio > 0) {
      const k = shieldProgress(s.hitAt,t,HIT_MS);
      if (k >= 0) { pulse = .86 * (1-k)**1.35; radius = .12 + .93*k; }
      const ac = shieldProgress(s.acquireAt,t,ACQUIRE_MS);
      if (ac >= 0) { strength *= .34+.66*ac; sweep = .75*(1-ac); sweepY = .24+.76*ac; }
    } else {
      const k = shieldProgress(s.breakAt,t,BREAK_MS);
      if (k >= 0) { warm = 1; sweep = .9*(1-k)**1.5; sweepY = .7+.3*k; }
    }
  }
  p[0]=strength; p[1]=pulse; p[2]=radius; p[3]=warm;
  point[0]=x+s.dx*.28; point[1]=y+h*.58; point[2]=z+s.dz*.28; point[3]=y;
  a[0]=0; a[1]=sweep; a[2]=sweepY; a[3]=h;
  f[0]=1; f[1]=ratio; f[2]=(reduced ? .6 : (t*.0018) % (2*Math.PI)) + (Number.isFinite(phase)?phase:0)*.45; f[3]=0;
  return strength > 0 || pulse > 0 || sweep > 0;
}
