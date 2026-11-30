// logic/conquest.js — строки 5394–5530 монолита (src/app.js прохода 1). Сгенерировано tools/modularize.mjs; дальше правится вручную.
import { CQ_CHESTS, CQ_DIFF, CQ_DISKS, CQ_DMAX, CQ_EN, CQ_ERI, CQ_LAST, CQ_LAYERS, CQ_LMAX, CQ_LTYPE, CQ_MODS, CQ_SECT, CQ_STA, cqFeats, cqMod, cqRar } from '../data/conquest-data.js';
import { statInc } from './stat-counters.js';
import { NOTES, S } from '../core/state.js';
import { enemyProg, refillPrice, todayKey } from './economy.js';
import { ghash } from '../data/looks.js';
import { CH } from '../data/chars.js';
import { unlockedIds } from './progress.js';
import { sRng } from '../core/rng.js';

function cqBump(ev, s, n = 1, abs = false) {      // засчитывает событие подвигам: глобальным и локальным сектора s
  const C = cq(), out = [];
  for (const F of [...cqFeats(null), ...(s === null || s === undefined ? [] : cqFeats(s))]) {
    if (F.ev !== ev || C.fd[F.key]) continue;
    const was = C.fp[F.key] || 0, v = Math.min(F.need, abs ? Math.max(was, n) : was + n); if (v === was) continue;
    C.fp[F.key] = v;
    if (v >= F.need) { C.fd[F.key] = 1; C.pts = (C.pts || 0) + F.pts; }
    out.push({ F, v });
  }
  for (const x of out) NOTES.push({ id: Math.random().toString(36).slice(2), kind: 'cqf', F: x.F, v: x.v });
  return out;
}
const cqK = () => ({ easy: 1, normal: 1.25, hard: 1.5 })[cq().diff] || 1;
const cqModD = m => { const x = cqMod(m); return typeof x.d === 'function' ? x.d(cqK()) : x.d; };
const cqScore = () => { const C = cq(); return C.stars + (C.pts || 0); };

const cqWeek = () => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.toDateString(); };
// B1: compare legacy local-Monday keys only; never infer trusted time from the device.
const cqWeekAfter = (a, b) => { const x = Date.parse(a), y = Date.parse(b); return Number.isFinite(x) && Number.isFinite(y) && x > y; };
// B4b1: a forward local-week read may start the next run, but must never
// discard the preceding saved run. Keep a lossless, inactive history INSIDE
// the existing v1 Conquest field. It is never used for gameplay/claims.
// No expiry, eviction, clock-trust token or second storage mechanism: pruning
// archival progress needs a separate user-approved retention policy.
const cqFresh = wk => ({ v: 2, wk, diff: null, open: 0, done: {}, sta: {}, foe: {}, disks: [], pick: null, dpick: {}, buy: {}, stars: 0, got: {}, rest: 0, sel: null, sec: 0, squad: [], en: CQ_EN.max, enTs: todayKey.clock.regenNow(), v3: 1, pts: 0, fp: {}, fd: {}, tk: {}, route: {} });
function cqAdvance(previous, wk) {
  const history = previous.weekArchive;
  // A malformed/imported archive cannot authorize erasing previous entries.
  // Keep the current run while its week differs: B1 guards spending/claims.
  // B4b1b: untrusted/partial imported history is not permission to append or
  // replace anything. Never normalize, prune or silently repair its contents.
  if (history !== undefined && (!Array.isArray(history) ||
      history.some(run => !run || typeof run !== 'object' ||
        Array.isArray(run) || typeof run.wk !== 'string' ||
        Object.prototype.hasOwnProperty.call(run, 'weekArchive')))) return previous;
  const saved = { ...previous };
  delete saved.weekArchive; // never nest earlier archives inside snapshots
  return { ...cqFresh(wk), weekArchive: [...(history || []), saved] };
}
function cq() {
  const wk = cqWeek();
  // B1 still prevents moving BACK to an earlier local Monday and re-claiming.
  // A legitimate forward Monday remains playable, but its predecessor is
  // archived before anything can persist the new week (including boot writes).
  if (!S.conq) S.conq = cqFresh(wk);
  else if (S.conq.wk !== wk && !cqWeekAfter(S.conq.wk, wk))
    S.conq = cqAdvance(S.conq, wk);
  const C = S.conq;
  if (C.v !== 2) {        // v1 → v2: new map layout, stamina instead of shared HP/fatigue, equipable disks
    Object.assign(C, { v: 2, done: {}, open: 0, sec: 0, sel: null, sta: {}, foe: {}, dpick: {}, buy: {}, rest: 0, en: CQ_EN.max, enTs: todayKey.clock.regenNow(), disks: (C.disks || []).map(k => typeof k === 'string' ? { k: k === 'leech' ? 'stam' : k, on: 1 } : k) });
    for (const k of ['hp', 'fat', 'med', 'stim', 'regroup']) delete C[k];
  }
  if (!C.v3) { Object.assign(C, { v3: 1, pts: 0, fp: {}, fd: {}, tk: {} }); delete C.got; CQ_MEMO_CLR(); }     // v3: feats + new reward track, boss modifiers
  C.route ??= {}; // J1: week-scoped chosen nodes, never persisted as permanent progress
  return C;
}
// ---- Решимость (energy of the mode) ----
function cqEn() {
  const C = cq(), now = todayKey.clock.regenNow(), step = CQ_EN.sec * 1000;
  if (C.en >= CQ_EN.max) { C.enTs = now; return C.en; }
  const k = Math.floor((now - C.enTs) / step);
  if (k > 0) { C.en = Math.min(CQ_EN.max, C.en + k); C.enTs = C.en >= CQ_EN.max ? now : C.enTs + k * step; }
  return C.en;
}
function cqEnSpend(n) { const C = cq(); if (C.wk !== cqWeek() || cqEn() < n) return false; if (C.en >= CQ_EN.max) C.enTs = todayKey.clock.regenNow(); C.en -= n; return true; }
const cqEnNext = () => { const C = cq(); return C.en >= CQ_EN.max ? 0 : Math.max(1, Math.ceil((CQ_EN.sec * 1000 - (todayKey.clock.regenNow() - C.enTs)) / 1000)); };
const cqEnTxt = () => { const s = cqEnNext(); return s ? `+1 через ${s >= 60 ? Math.ceil(s / 60) + ' мин' : s + ' с'}` : 'запас полон'; };
// ---- выносливость героев ----
function cqSta(id) { const r = cq().sta[id]; return r ? Math.min(100, r.v + Math.max(0, Math.floor((todayKey.clock.regenNow() - r.t) / (CQ_STA.regenMin * 60000)))) : 100; }
function cqStaSet(id, v) { const C = cq(); v = Math.max(0, Math.min(100, Math.round(v))); if (v >= 100) delete C.sta[id]; else C.sta[id] = { v, t: todayKey.clock.regenNow() }; }
const cqStaPen = s => { const x = 1 - s / 100; return { dmg: CQ_STA.dmg * x, spd: CQ_STA.spd * x }; };
const cqStaCol = s => s >= 70 ? '#7fbb6c' : s >= 40 ? '#e8c04f' : '#d9604f';
// ---- диски ----
const cqDiskOn = () => cq().disks.filter(x => x.on).map(x => x.k);
// шансы редкости [обычный, редкий, легендарный]: стартовый выбор, тайники (ранний / поздний в секторе), ящик контрабандиста
const CQ_DROP = { start: [70, 30, 0], early: [55, 38, 7], late: [30, 50, 20], crate: [40, 45, 15] };
function cqDropW(kind, s = 0) {
  const w = CQ_DROP[kind].slice(), C = cq(); if (kind === 'start') return w;
  const up = 2 * s + (C.diff === 'hard' ? 5 : C.diff === 'normal' ? 2 : 0); w[2] += up; w[0] = Math.max(5, w[0] - up); return w;
}
function cqDiskPick(seed, w = CQ_DROP.start, n = 3) {
  const C = cq(), own = new Set(C.disks.map(x => x.k)), r = sRng(ghash(C.wk + C.diff + 'd' + seed)), out = [], rs = ['c', 'r', 'l'];
  const left = q => Object.keys(CQ_DISKS).filter(k => !own.has(k) && !out.includes(k) && (!q || CQ_DISKS[k].r === q));
  while (out.length < n && left().length) {
    let x = r() * w.reduce((a, b) => a + b, 0), q = 0; while (q < 2 && (x -= w[q]) >= 0) q++;
    let pool = left(rs[q]); for (const d of [-1, 1, -2, 2]) if (!pool.length && rs[q + d]) pool = left(rs[q + d]);   // нужной редкости нет — берём соседнюю
    out.push(pool[Math.floor(r() * pool.length)]);
  }
  return out;
}
const cqLegOn = () => cqDiskOn().filter(k => CQ_DISKS[k].r === 'l').length;
const cqCanOn = k => cqDiskOn().length < CQ_DMAX && (CQ_DISKS[k].r !== 'l' || cqLegOn() < CQ_LMAX);
function cqAddDisk(k) { const C = cq(); if (C.disks.some(x => x.k === k) || !CQ_DISKS[k]) return; C.disks.push({ k, on: cqCanOn(k) ? 1 : 0 }); if (CQ_DISKS[k].r === 'l') statInc('cqLeg'); cqBump('disk', null, C.disks.length, true); }
const cqNodeDisks = a => { const C = cq(); return (C.dpick[a.key] ??= cqDiskPick(a.key, cqDropW(a.L < 6 ? 'early' : 'late', a.s))); };
// ---- лавка тайника ----
const CQ_GOODS = [
  { n: 'Водный паёк', d: 'Все герои: +30% выносливости.', ico: 'sta', mk: m => ({ cost: ['cry', 60], use: () => { for (const id of unlockedIds()) cqStaSet(id, cqSta(id) + 30); return 'Выносливость всех героев +30%'; } }) },
  { n: 'Клятва сиетча', d: '+50 Решимости (можно сверх запаса).', ico: 'res', mk: m => ({ cost: ['cry', 80], use: () => { cqEn(); cq().en += 50; return '+50 Решимости'; } }) },
  { n: 'Осколки Эразма', mk: m => ({ cost: ['cry', 200 + 100 * m], rw: [['shard', 3 * m, 'erasmus']] }) },
  { n: 'Осколки робота', mk: m => ({ cost: ['cry', 90], rw: [['shard', 5 * m, 'robot']] }) },
  { n: 'Осколки кимека', mk: m => ({ cost: ['cry', 90], rw: [['shard', 5 * m, 'cymek']] }) },
  { n: 'Отголоски крови', mk: m => ({ cost: ['sol', 40000 * m], rw: [['blood_echo', 3 * m]] }) },
  { n: 'Печать Ландсраада', mk: m => ({ cost: ['cry', 220], rw: [['seal', 1]] }) },
  { n: 'Фолианты ментата', mk: m => ({ cost: ['sol', 20000], rw: [['folio', 4 * m]] }) },
  { n: 'Ящик контрабандиста', d: 'Случайный диск, которого у вас ещё нет: 15% — легендарный, 45% — редкий.', ico: 'disk', mk: m => ({ cost: ['cry', 300], use: () => { const k = cqDiskPick('buy' + cq().disks.length, cqDropW('crate', cq().sec || 0), 1)[0]; if (!k) return 'Все диски уже собраны'; cqAddDisk(k); return `${cqRar(k).n} диск «${CQ_DISKS[k].n}»`; } }) },
];
function cqGoods(key, C = cq()) {
  const m = (CQ_DIFF[C.diff] || CQ_DIFF.easy).mult, r = sRng(ghash(C.wk + key + 'g')), rest = CQ_GOODS.slice(2), out = CQ_GOODS.slice(0, 2);
  while (out.length < 5) out.push(rest.splice(Math.floor(r() * rest.length), 1)[0]);
  return out.map(g => ({ ...g, ...g.mk(m) }));
}
// ---- карта ----
const CQ_MEMO = {}, CQ_MEMO_CLR = () => { for (const k in CQ_MEMO) delete CQ_MEMO[k]; };
function cqLayout(s, snapshot = null) {
  if (!snapshot || typeof snapshot !== 'object' || Array.isArray(snapshot)) snapshot = null;
  const C = snapshot || cq(), mk0 = C.wk + C.diff + ':v3:' + s;
  if (!snapshot && CQ_MEMO[mk0]) return CQ_MEMO[mk0];
  const r = sRng(ghash(mk0)), nodes = [];
  CQ_LAYERS.forEach((n, L) => { for (let j = 0; j < n; j++) nodes.push({ key: `${s}-${L}-${j}`, s, L, j, y: (j + .5) / n, next: [] }); });
  const at = L => nodes.filter(x => x.L === L), near = (arr, y) => arr.slice().sort((p, q) => Math.abs(p.y - y) - Math.abs(q.y - y))[0];
  for (const a of nodes) a.next = at(a.L + 1).filter(b => Math.abs(b.y - a.y) <= .34).map(b => b.key);
  for (const a of nodes) if (a.L < CQ_LAST && !a.next.length) a.next.push(near(at(a.L + 1), a.y).key);
  for (const b of nodes) if (b.L > 0 && !nodes.some(a => a.next.includes(b.key))) near(at(b.L - 1), b.y).next.push(b.key);
  for (const a of nodes) a.type = CQ_LTYPE[a.L] || 'fight';
  const pick = L => { const c = at(L); return c[Math.floor(r() * c.length)]; };
  pick(3).type = 'elite'; pick(8).type = 'elite';
  const D = CQ_DIFF[C.diff] || CQ_DIFF.easy, SE = CQ_SECT[s], modKeys = Object.keys(CQ_MODS);
  for (const a of nodes) {
    a.fight = ['fight', 'elite', 'boss'].includes(a.type);
    const fr = (s * CQ_LAYERS.length + a.L) / (5 * CQ_LAYERS.length - 1), boss = a.type === 'boss', elite = a.type === 'elite';
    a.lvl = Math.min(85, Math.round(D.lvl[0] + (D.lvl[1] - D.lvl[0]) * fr) + (boss ? 3 : elite ? 2 : 0));
    a.relic = Math.min(7, Math.round(D.relic[0] + (D.relic[1] - D.relic[0]) * fr) + (boss && D.relic[1] ? 1 : 0));
    a.pow = (D.pow[0] + (D.pow[1] - D.pow[0]) * fr) * (boss ? 1.2 : elite ? 1.1 : 1);
    a.enemy = []; a.mods = [];
    if (!a.fight) continue;
    if (boss) a.enemy = SE.boss.slice();
    else if (elite) a.enemy = SE.boss.slice(1).concat(SE.pool[0]).slice(0, 5);
    else { const sz = a.L >= 5 ? 5 : 4; a.enemy = Array.from({ length: sz }, () => SE.pool[Math.floor(r() * SE.pool.length)]); }
    const li = a.enemy.findIndex(id => CH[id].leader); if (li > 0) a.enemy.unshift(a.enemy.splice(li, 1)[0]);
    const nm = boss ? (C.diff === 'hard' ? 1 : 0) : elite ? 1 : 0, mk = modKeys.slice();
    if (boss) a.mods.push(`b${s}a`, `b${s}b`);
    for (let k = 0; k < nm; k++) a.mods.push(mk.splice(Math.floor(r() * mk.length), 1)[0]);
  }
  return snapshot ? nodes : (CQ_MEMO[mk0] = nodes);
}
const cqNode = key => cqLayout(+key.split('-')[0]).find(n => n.key === key);
const cqFoes = a => a.enemy.map(id => ({ ...enemyProg(id, a.lvl), relic: a.relic, pow: a.pow, gl: a.type === 'boss' && id === 'erasmus' && cq().diff !== 'easy' }));
// enemies still standing at a node (with their remembered HP / shield), and their indices in the full line-up
function cqLive(a) { const C = cq(), st = C.done[a.key] ? null : C.foe[a.key], all = cqFoes(a), idx = all.map((_, k) => k).filter(k => !st || !st[k] || st[k].h > 0); return { all, idx, foes: idx.map(k => all[k]), st }; }
// J1: unlocks belong to the account; a final boss victory opens the NEXT week's selection.
function cqDifficultyAccess(diff) {
  const D = CQ_DIFF[diff], lvl = S.acc?.lvl || 0;
  if (!D || lvl < D.acc) return false;
  if (diff === 'easy') return true;
  const prerequisite = diff === 'normal' ? 'easy' : 'normal';
  const completedWeek = S.cqUnlock?.[prerequisite];
  if (!completedWeek || completedWeek === cqWeek()) return false;
  // Preserve legacy J1 migration's non-date unlock markers, but never
  // allow them to bypass an actual rollback of the current Conquest run.
  if (S.conq && cqWeekAfter(S.conq.wk, cqWeek())) return false;
  return !Number.isFinite(Date.parse(completedWeek)) || cqWeekAfter(cqWeek(), completedWeek);
}
function cqRecordFinalBoss(a) {
  if (!a || a.s !== 4 || a.L !== CQ_LAST || a.type !== 'boss') return false;
  const C = cq();
  if (C.diff !== 'easy' && C.diff !== 'normal') return false;
  S.cqUnlock ??= {};
  S.cqUnlock[C.diff] ??= C.wk; // earliest qualifying victory is permanent
  return true;
}
// Only one newly completed node per layer can commit a route. Legacy completed
// nodes remain replayable; a committed route cannot be bypassed at a merge.
const cqRoute = s => cq().route[s] || {};
const cqRouteBlocked = a => {
  const C = cq(), selected = cqRoute(a.s)[a.L];
  return !!selected && selected !== a.key && !C.done[a.key];
};
function cqCommitRoute(a) {
  const C = cq();
  const path = (C.route[a.s] ??= {});
  path[a.L] ??= a.key;
}
function cqOpen(a, snapshot = null, layout = null) {
  // Array.filter(cqOpen) passes an index and array, not a save snapshot.
  if (!snapshot || typeof snapshot !== 'object' || Array.isArray(snapshot)) { snapshot = null; layout = null; }
  const C = snapshot || cq();
  if (C.wk !== cqWeek() || !a || !C.diff || C.pick || a.s > (C.open ?? 0)) return false;
  if (C.done?.[a.key]) return true; // also preserves replay of pre-J1 completed paths
  const route = C.route?.[a.s] || {};
  if (route[a.L] && route[a.L] !== a.key) return false;
  if (a.L === 0) return true;
  return (layout || cqLayout(a.s,snapshot)).some(p => p.L === a.L - 1 && p.next.includes(a.key) &&
    C.done?.[p.key] && (!route[p.L] || route[p.L] === p.key));
}
const cqTypeN = t => ({ boss: 'Босс сектора', elite: 'Элита', cache: 'Тайник контрабандистов', disk: 'Тайник с дисками', fight: 'Бой' })[t];
function cqTrack() {       // [{at, kind: 'st'|'chest', i}] — 4 промежуточные награды перед каждым сундуком
  const out = []; let prev = 0, j = 0;
  CQ_CHESTS.forEach((at, i) => { for (let q = 1; q <= 4; q++) out.push({ at: Math.round(prev + (at - prev) * q / 5), kind: 'st', i: j++ }); out.push({ at, kind: 'chest', i }); prev = at; });
  return out;
}
function cqStatic(j, difficulty = cq().diff) {
  const m = (CQ_DIFF[difficulty] || CQ_DIFF.easy).mult, t = j % 4, g = Math.floor(j / 4);
  return [[['sol', Math.round(3000 * m * (1 + g * .3))], ['cry', 10 * m + 3 * g], ['folio', 2 * m], ['shard', 2 * m, g % 2 ? 'cymek' : 'robot']][t], ['jt', (10 + 2 * g) * m]];
}
function cqChest(i, difficulty = cq().diff) { // fix: guaranteed; any: one random reward
  const D = CQ_DIFF[difficulty] || CQ_DIFF.easy, m = D.mult, fix = [['sol', Math.round(10000 * m * (1 + i * .4))], ['cry', 40 * m + 15 * i]];
  const ei = CQ_ERI.indexOf(i); if (ei >= 0) fix.push(['shard', D.er[ei], 'erasmus']);
  if (i >= 3) fix.push([i < 5 ? 'legacy_thread' : 'age_resonance', (i - 1) * m]); if (i >= 5) fix.push(['seal', m]); if (i === 6 && m >= 2) fix.push(['wol', m - 1]);
  const any = [['shard', 6 * m, 'robot'], ['shard', 6 * m, 'cymek'], ['folio', 4 * m + i], ['pl', 10 * m + 3 * i], ['cry', 50 * m]];
  return { fix, any };
}
const cqCanClaim = i => { const C = cq(); return C.wk === cqWeek() && !!C.diff && cqScore() >= CQ_CHESTS[i] && !C.tk['c' + i]; };
function cqSyncTrack() {}      // промежуточные награды больше не начисляются сами — «доступно», забираются по тапу
const cqStCan = j => { const C = cq(); if (C.wk !== cqWeek() || !C.diff || C.tk['s' + j]) return false; const T = cqTrack().find(x => x.kind === 'st' && x.i === j); return !!T && cqScore() >= T.at; };
const cqStReady = () => cqTrack().filter(x => x.kind === 'st' && cqStCan(x.i)).length;
const cqHot = () => { if (!S) return false; const C = cq(); return S.acc.lvl >= CQ_DIFF.easy.acc && (!C.diff || !!C.pick || CQ_CHESTS.some((t, i) => cqCanClaim(i)) || cqStReady() > 0); };


const cqRfN = () => (S.cqRf && S.cqRf.d === todayKey()) ? S.cqRf.n : 0;
const cqRfCost = () => refillPrice(cqRfN());

// B4b2: read-only *purchase eligibility* mirror of the SHA-frozen Conquest
// shop view. Expose by lazy rule seam; do not change the pinned ESM export graph.
// Acceptance asserts key/price/sold parity against frozen cqShopItems().
// Do not perform any purchase here: write only on writer's detached save.
function cqShopOffer(C = cq()) {
  const bought = S.cqShop && S.cqShop.wk === C.wk ? S.cqShop.b : {},
    own = new Set(C.disks.map(x => x.k)), rng = sRng(ghash(C.wk + 'jshop'));
  const disks = [];
  for (const [rarity, count] of [['r', 3], ['l', 2]]) {
    const pool = Object.keys(CQ_DISKS).filter(k => CQ_DISKS[k].r === rarity);
    for (let n = 0; n < count && pool.length; n++)
      disks.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
  }
  const price = { c: 150, r: 220, l: 480 };
  return [
    { key: 'med', price: 30, sold: false },
    { key: 'med3', price: 80, sold: false },
    ...disks.map(k => ({
      key: 'd:' + k, price: price[CQ_DISKS[k].r],
      sold: !!bought?.['d:' + k] || own.has(k),
    })),
  ];
}

// B4-B4a: stable logic-owned read-only rule access for existing UI imports.
// Do not alter Conquest formulas, frozen view, named ESM bindings or graph.
cq.claimRules = () => Object.freeze({ cq, cqCanClaim, cqChest, cqStCan, cqStatic, CQ_CHESTS,
  cqDifficultyAccess, cqDiskPick, cqAddDisk, cqNode, cqNodeDisks, cqOpen, cqCommitRoute,
  CQ_DISKS, cqRar, notes: NOTES,
  cqGoods, cqEn, cqEnSpend, cqCanOn, cqSta, cqStaSet,
  cqRfN, cqRfCost, CQ_EN, CQ_STA, CQ_DMAX, CQ_MED: 50, CQ_RF_AMT: 50,
  CQ_REFILL_MAX: 15, cqShopOffer });

export { cqWeek, cq, cqEn, cqEnSpend, cqEnNext, cqEnTxt, cqSta, cqStaSet, cqStaPen, cqStaCol, cqDiskOn, CQ_DROP, cqDropW, cqDiskPick, cqLegOn, cqCanOn, cqAddDisk, cqNodeDisks, CQ_GOODS, cqGoods, CQ_MEMO, CQ_MEMO_CLR, cqLayout, cqNode, cqFoes, cqLive, cqDifficultyAccess, cqRecordFinalBoss, cqRoute, cqRouteBlocked, cqCommitRoute, cqOpen, cqTypeN, cqTrack, cqStatic, cqChest, cqCanClaim, cqSyncTrack, cqStCan, cqStReady, cqRfN, cqRfCost, cqK, cqModD, cqScore, cqBump, cqHot };
