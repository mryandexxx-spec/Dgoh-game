// logic/rewards.js — начисление наград без DOM (фаза 3a). Показ — ui/rewards; побочные эффекты UI — через rewardHooks.
import './skill-up.js'; // порядок исполнения
import { S } from '../core/state.js';
import { prog } from './progress.js';
import { RELIC_AT, unlockNeed } from './relics.js';
import { CH } from '../data/chars.js';
import { JOURNEYS, jSelectedReady } from '../data/journeys.js';
import { ACC_MAX, ACC_UPS, GEAR_CAP_AT, accNeed, accReward } from './account-rules.js';
import { CANDLE_BASE, CMAX, MAX_LVL, ROMAN, WATER_BASE, WMAX } from './economy.js';
// UI подписывается при загрузке (ui/overlays/squad-select): тот же момент вызова, что был в монолите
const rewardHooks = { unlock: id => {}, shardConv: n => {} };
function addRes(k, q) { if (k === 'sol') S.solari += q; else if (k === 'pl') S.plast += q; else if (k === 'water') S.water += q; else S[k] = (S[k] || 0) + q; }
const RING_RATE = 10;   // 1 осколок героя на 7★ = 10 водяных колец
function grantShards(id, k) {
  const p = prog(id);
  if (p.stars >= 7) { const n = k * RING_RATE; S.wring = (S.wring || 0) + n; rewardHooks.shardConv(n); return false; }
  p.shards += k;
  const un = unlockNeed(CH[id]);
  if (p.stars === 0 && p.shards >= un && !['muaddib','baron_legend'].includes(id)) { p.shards -= un; p.stars = un > 10 ? 7 : 1; rewardHooks.unlock(id); return true; }
  return false;
}
// First clear is the only shard grant. Mutations are part of the existing writer settlement.
function awardMuaddibFirstClear(k,t,ids,won) {
  if (!won || k!=='muaddib' || !jSelectedReady(k,t,ids)) return {ok:false,reason:'locked'};
  const hero=prog(k), done=S.journeys?.[k]||{};
  if (!hero || !Number.isInteger(hero.shards) || hero.shards<0 || ![0,7].includes(hero.stars)) return {ok:false,reason:'roster'};
  if (done[t]) return {ok:true,firstClear:false,shardsGranted:0,newlyUnlocked:false};
  const grant=JOURNEYS[k].tiers[t].sh, total=hero.shards+grant;
  if (!hero.stars && t===4 && total<330) return {ok:false,reason:'shards'};
  S.journeys ??= {};
  S.journeys[k]={...done,[t]:true};
  const newlyUnlocked=hero.stars===0 && t===4;
  if (newlyUnlocked) { hero.stars=7; hero.shards=total-330; }
  else if (!hero.stars) hero.shards=total;
  else S.wring=(S.wring||0)+grant*RING_RATE; // preserve legacy owned first-clear conversion
  return {ok:true,firstClear:true,shardsGranted:grant,newlyUnlocked};
}
// начислить список наград; вернуть записи для показа (порядок и побочные эффекты — как в прежнем giveRewards)
function applyRewards(list) {
  const out = [];
  for (const [k, q, id] of list) {
    if (k === 'shard') out.push({ k, q, id, unlocked: grantShards(id, q) });
    else { addRes(k, q); out.push({ k, q }); }
  }
  return out;
}
// опыт аккаунта: начисляет уровни и награды, кладёт открытия в ACC_UPS; возвращает достигнутые уровни
// Existing account notification queue is presentation-only, not save data.
accGain.pendingQueue = ACC_UPS;
function accGain(n) {
  if (!n || S.acc.lvl >= ACC_MAX) return [];
  S.acc.xp += Math.round(n); const out = [];
  while (S.acc.lvl < ACC_MAX && S.acc.xp >= accNeed(S.acc.lvl)) {
    S.acc.xp -= accNeed(S.acc.lvl); S.acc.lvl++;
    const L = S.acc.lvl, rw = accReward(L), got = applyRewards(rw), un = [];
    if (L <= MAX_LVL) un.push(['hero', `Потолок уровня героев: ${L - 1} → ${L}`]);
    for (const [t, l] of Object.entries(GEAR_CAP_AT)) if (l === L) un.push(['gear', `Открыто снаряжение ${ROMAN[t]}`]);
    RELIC_AT.forEach((l, r) => { if (r && l === L) un.push(['gear', `Открыта Другая память ${r}`]); });
    if (L % 10 === 0) un.push(['energy', `Запас Воды ${WATER_BASE + 15 * (L / 10 - 1)} → ${WMAX()}, Огней Хроник ${CANDLE_BASE + 10 * (L / 10 - 1)} → ${CMAX()}`]);
    ACC_UPS.push({ L, rw, un });
    out.push(L);
  }
  if (S.acc.lvl >= ACC_MAX) S.acc.xp = 0;
  return out;
}


export { awardMuaddibFirstClear, rewardHooks, addRes, RING_RATE, grantShards, applyRewards, accGain };
