// logic/economy.js — строки 3057–3077 монолита (src/app.js прохода 1). Сгенерировано tools/modularize.mjs; дальше правится вручную.
import '../data/journeys.js'; // порядок исполнения
import { BATTLE_WATER, CANDLE_COST } from '../data/campaign-energy.js';
import { MAX_GEAR } from '../data/gear-cap.js';
import { S } from '../core/state.js';
import { CHARS } from '../data/chars.js';
import { NODES } from '../data/campaigns.js';
import { rollItems } from './gear.js';
import { SIGNAL_NODES, MEM_MATS } from '../data/memory-scrap.js';
import { RAID2_TIERS } from '../data/boss.js';

const RAID_REWARD = [ { teeth: 300, kill: 200, pl: 6, sol: 10000, cry: 60, cryK: 40, folio: 10, sealK: 2, wolK: 0 }, { teeth: 700, kill: 500, pl: 15, sol: 25000, cry: 140, cryK: 80, folio: 20, sealK: 3, wolK: 1 }, { teeth: 1500, kill: 1200, pl: 30, sol: 60000, cry: 300, cryK: 150, folio: 40, sealK: 5, wolK: 2 } ];
// Versioned raid settlement, shared by preview, source resolver and commit.
// Legacy RAID_REWARD is intentionally unchanged.
const RAID2_REWARD = Object.freeze([
 [500,10000,60,6,10,12,2,0,'ix_plate',5,[6,7,8]],
 [800,16000,90,10,15,16,2,0,'ix_plate',6,[7,8,9]],
 [1200,25000,120,15,20,22,3,1,'holtz_conductor',4,[9,10,11]],
 [1800,40000,160,22,30,28,4,1,'holtz_conductor',5,[10,11,12]],
 [2700,60000,200,30,40,36,5,2,'tleilax_matrix',3,[11,12,13]],
 [3200,75000,240,36,45,44,5,2,'tleilax_matrix',4,[11,12,13]],
].map(([teeth,sol,cry,pl,folio,frag,sealK,wolK,artifact,artifactQty,tiers])=>Object.freeze({teeth,sol,cry,pl,folio,frag,sealK,wolK,artifact,artifactQty,tiers:Object.freeze(tiers)})));
const RAID2_LIMIT = 3;
function raid2RareValid(r){return r==null||(Number.isSafeInteger(r.wk)&&Number.isInteger(r.seal)&&r.seal>=0&&r.seal<=5&&Number.isInteger(r.wol)&&r.wol>=0&&r.wol<=2);}
function raid2LedgerValid(save){
 const a=save.raid2Week,k=save.raid2Kills,r=save.raidRare,R=save.raid;
 if(a!=null&&(!Number.isSafeInteger(a.wk)||!Number.isInteger(a.started)||a.started<0||a.started>RAID2_LIMIT))return false;
 if(k!=null&&(!Array.isArray(k)||k.length!==6||!k.every(v=>typeof v==='boolean')))return false;
 if(save.raid2History!=null&&(!Array.isArray(save.raid2History)||save.raid2History.length>30||!save.raid2History.every(h=>h&&Number.isInteger(h.tier)&&!!RAID2_TIERS[h.tier]&&Number.isSafeInteger(h.damage)&&h.damage>=0&&h.damage<=RAID2_TIERS[h.tier].hp)))return false;
 if(R?.version===2&&!raid2RareValid(r))return false;
 if(R?.version===2){const T=RAID2_TIERS[R.tier];
  if(!T||R.maxHp!==T.hp||!Number.isSafeInteger(R.hp)||R.hp<0||R.hp>R.maxHp||!a||R.week!==a.wk||a.started<1||!Number.isInteger(R.slot)||R.slot!==a.started||!Array.isArray(R.used)||new Set(R.used).size!==R.used.length||!R.used.every(id=>typeof id==='string')||!Array.isArray(R.log)||!R.log.every(l=>l&&Array.isArray(l.squad)&&l.squad.every(id=>typeof id==='string')&&Number.isSafeInteger(l.dmg)&&l.dmg>=0)||!Number.isInteger(R.xp)||R.xp<0||R.xp>90||R.xp%30!==0)return false;
 }
 return true;
}
function raid2Kills(save){
 if(save.raid2Kills)return save.raid2Kills.slice();
 const k=save.raidKills||[],top=k[2]?4:k[1]?2:k[0]?0:-1;
 return RAID2_TIERS.map((_,i)=>i<=top);
}
function raid2Open(save,tier){return Number.isInteger(tier)&&!!RAID2_TIERS[tier]&&(tier===0||raid2Kills(save)[tier-1]);}
function raid2Budget(save,week=raidRareWeek()){
 if(!raid2LedgerValid(save)||!raid2RareValid(save.raidRare)||!Number.isSafeInteger(week))return {week,left:0,blocked:true};
 const old=save.raid2Week,high=Math.max(old?.wk??week,save.raidRare?.wk??week);
 if(week<high)return {week,left:0,blocked:true};
 const started=old?.wk===week?old.started:0;
 return {week,started,left:RAID2_LIMIT-started,blocked:false};
}
// Call only inside existing verified writer transaction.
function raid2Start(save,tier,week=raidRareWeek()){
 const budget=raid2Budget(save,week);
 if(save.raid||!raid2Open(save,tier)||budget.left<1)return false;
 const T=RAID2_TIERS[tier],slot=budget.started+1;
 save.raid2Kills=raid2Kills(save);
 save.raid2Week={wk:week,started:slot};
 save.raid={version:2,tier,week,slot,hp:T.hp,maxHp:T.hp,used:[],log:[],xp:0};
 save.raidPick=[];
 return true;
}
function raid2Quote(save,tier,damage,maxHp,week=raidRareWeek()){
 const r=RAID2_REWARD[tier];
 if(!r||!Number.isSafeInteger(damage)||!Number.isSafeInteger(maxHp)||maxHp<=0||damage<0||damage>maxHp||!Number.isSafeInteger(week))return null;
 const killed=damage===maxHp,scale=v=>killed?v:Math.floor(v*4*damage/(5*maxHp));
 const old=save.raidRare,blocked=old?.wk>week||!raid2LedgerValid(save)||!raid2RareValid(old);
 const current=old?.wk===week?old:{wk:week,seal:0,wol:0};
 const seal=blocked?0:Math.max(0,(killed?r.sealK:Math.floor(r.sealK*3*damage/(5*maxHp)))-current.seal);
 const wol=blocked?0:Math.max(0,(killed?r.wolK:0)-current.wol);
 return {teeth:scale(r.teeth),sol:scale(r.sol),cry:scale(r.cry),pl:scale(r.pl),folio:scale(r.folio),frag:scale(r.frag),seal,wol,artifact:r.artifact,artifactQty:scale(r.artifactQty),ledger:blocked?null:{wk:week,seal:current.seal+seal,wol:current.wol+wol}};
}
function raid2Claim(save,R){
 const q=raid2Quote(save,R.tier,R.maxHp-R.hp,R.maxHp,R.week);
 if(!q||!q.ledger)return null;
 save.raidRare=q.ledger;
 return q;
}
// Compatibility: store separate V2 flags; mirror legacy achievement indices.
function raid2Victory(save,tier){
 const k=raid2Kills(save);k[tier]=true;save.raid2Kills=k;
 if([0,2,4].includes(tier)&&!save.raidKills[tier/2])save.raidKills[tier/2]=true;
}
const REFILL_AMT = 120, REFILL_MAX = 15, CRY_WIN = 2, CRY_3STAR = 25, CRY_JOURNEY = 50;
const refillPrice = n => 50 * 2 ** Math.floor(n / 3);   // x2 after every 3rd refill, resets daily
// ARCH-02D-B2: one-operation, non-authoritative local wall-clock snapshot.
// Keep this seam on the existing todayKey export: no ESM module/order/export ABI
// change. The test VM provides a virtual Date without writing to save v1.
// Reading Date once prevents day/month/hero disagreement within an operation.
// B3: an ephemeral monotonic epoch for resource regeneration only.
// Persisted v1 timestamps retain their original wall-millisecond format.
// On the first booted read, Date.now() honors legacy offline regeneration;
// subsequently, wall-clock jumps cannot accelerate or reverse elapsed time.
// No browser-only monotonic clock can authenticate elapsed time after relaunch.
let regenAnchorWall = null, regenAnchorMono = null, regenLastMono = null;
function regenNow() {
  const mono = typeof performance === 'object' && performance &&
    typeof performance.now === 'function' ? performance.now() : NaN;
  if (regenAnchorWall === null) {
    regenAnchorWall = Date.now();
    if (!Number.isFinite(mono)) return regenAnchorWall; // ancient browser fallback
    regenAnchorMono = regenLastMono = mono;
    return regenAnchorWall;
  }
  if (regenAnchorMono === null) return Date.now(); // legacy fallback without performance
  // Ignore a nonfinite/regressing monotonic sample: never re-anchor to
  // untrusted Date.now() and thereby award a forward wall-clock jump.
  if (Number.isFinite(mono)) regenLastMono = Math.max(regenLastMono, mono);
  return Math.floor(regenAnchorWall + (regenLastMono - regenAnchorMono));
}
const gameClock = Object.freeze({
  now: () => Date.now(),
  regenNow,
  date: () => new Date(),
  snapshot: () => {
    const d = new Date(), year = d.getFullYear(), monthIndex = d.getMonth();
    return Object.freeze({
      now: d.getTime(), day: d.toDateString(), month: year + '-' + (monthIndex + 1),
      year, monthIndex, weekday: d.getDay(),
      daysInMonth: new Date(year, monthIndex + 1, 0).getDate(),
      nextMidnight: new Date(year, monthIndex, d.getDate() + 1).getTime(),
    });
  },
});
const todayKey = () => gameClock.date().toDateString();
todayKey.clock = gameClock;
// ABIL-01C: rare raid entitlement is a cumulative weekly maximum, not
// a reward per run. Optional v1 field, lazily committed alongside loot.
// Local Monday matches Conquest; wall time is not a trusted server clock.
// High-water week prevents reverse-clock claims, even after cold boot.
function raidRareWeek(date=gameClock.date()){
 const d=new Date(date.getTime());d.setDate(d.getDate()-((d.getDay()+6)%7));
 return Math.floor(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/86400000);
}
function raidRareQuote(save,tier,pct,killed,week=raidRareWeek()){
 const zero={seal:0,wol:0,ledger:null};
 if(!Number.isInteger(tier)||!RAID_REWARD[tier]||!Number.isFinite(pct)||!Number.isSafeInteger(week))return zero;
 const old=save.raidRare;
 if(old!==undefined&&old!==null){
  if(typeof old!=='object'||Array.isArray(old)||!Number.isSafeInteger(old.wk)||!Number.isInteger(old.seal)||old.seal<0||old.seal>5||!Number.isInteger(old.wol)||old.wol<0||old.wol>2||old.wk>week)return zero;
 }
 const current=old?.wk===week?old:{wk:week,seal:0,wol:0},r=RAID_REWARD[tier];
 const targetSeal=killed?r.sealK:Math.floor(Math.max(0,Math.min(1,pct))*r.sealK*.6);
 const targetWol=killed?r.wolK:0;
 const seal=Math.max(0,targetSeal-current.seal),wol=Math.max(0,targetWol-current.wol);
 return {seal,wol,ledger:{wk:week,seal:current.seal+seal,wol:current.wol+wol}};
}
function raidRareClaim(save,tier,pct,killed,week=raidRareWeek()){
 const q=raidRareQuote(save,tier,pct,killed,week);
 if(q.ledger&&(q.seal||q.wol))save.raidRare=q.ledger;
 return q;
}

// B4b2: retain spent daily entitlements across reversible calendar switches.
// Optional "days" contains ONLY inactive nonempty daily ledgers. No automatic
// pruning and no absolute-time claim: device-local dates remain untrusted.
const dayLedgerOwn = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const dayLedgerRecord = o => !!o && typeof o === 'object' && !Array.isArray(o);
const dayLedgerCounts = o => dayLedgerRecord(o) && Object.entries(o).every(([k, v]) =>
  !['__proto__', 'constructor', 'prototype'].includes(k) &&
  Number.isSafeInteger(v) && v >= 0);
function dayLedgerValid(o) {
  if (o == null) return true; // legacy v1 has optional ledgers
  if (!dayLedgerRecord(o) || (o.d !== undefined && typeof o.d !== 'string') ||
      (o.n !== undefined && !dayLedgerCounts(o.n)) ||
      (o.d && !o.n)) return false;
  if (o.days === undefined) return true;
  return dayLedgerRecord(o.days) && Object.entries(o.days).every(([day, counts]) =>
    day.length > 0 && day.length <= 64 &&
    !['__proto__', 'constructor', 'prototype'].includes(day) &&
    day !== o.d && dayLedgerCounts(counts));
}
function dayLedgerRead(o, day) {
  if (!dayLedgerValid(o)) return null; // never turn corrupt history into free stock
  return o?.d === day ? (o.n || {}) :
    o?.days && dayLedgerOwn(o.days, day) ? o.days[day] : {};
}
function dayLedgerSelect(o, day) {
  if (!dayLedgerValid(o)) return null;
  if (o?.d === day) return o;
  const days = Object.assign(Object.create(null), o?.days || {});
  if (o?.d && o.n && Object.keys(o.n).length) {
    if (dayLedgerOwn(days, o.d)) return null;
    days[o.d] = o.n; // entire prior day's spent entitlement is preserved
  }
  const n = dayLedgerOwn(days, day) ? days[day] : {};
  delete days[day]; // activated day lives in n, never duplicated in days
  const next = { ...(o || {}), d: day, n };
  if (Object.keys(days).length) next.days = days;
  else delete next.days;
  return next;
}
todayKey.dayLedgerValid = dayLedgerValid;
todayKey.dayLedgerRead = dayLedgerRead;
todayKey.dayLedgerSelect = dayLedgerSelect;
function refillN() { return S.refills.d === todayKey() ? S.refills.n : 0; }
function refillCost() { return refillPrice(refillN()); }
const SHOP = [
  ...['paul', 'jessica', 'gurney', 'stilgar', 'chani', 'kynes', 'leto', 'duncan', 'thufir', 'fedaykin'].map(id => ({ kind: 'sh', id, qty: 5, price: 60 })),
  { kind: 'pl', qty: 5, price: 80 }, { kind: 'sol', qty: 5000, price: 50 }, { kind: 'folio', qty: 5, price: 40 }, { kind: 'seal', qty: 1, price: 300, daily: 1 },
];
const ROSTER_IDS = CHARS.filter(c => !c.npc).map(c => c.id);
const RAID_SCENES = ['desert', 'saltflat', 'storm'];
const enemyProg = (id, lvl, boss) => ({ id, lvl, stars: Math.min(7, 1 + Math.floor(lvl / 5)), gear: Math.min(13, 1 + Math.floor(lvl / 6.2)), relic: lvl > 55 ? Math.min(7, Math.floor((lvl - 55) / 4.3)) : 0, pow: (1 + Math.max(0, lvl - 10) * .006) * (boss ? 1.1 : 1) });
const SHARDS_NEXT = [10, 15, 25, 30, 65, 85, 100];   // index = current stars
const STAR_COST = s => s * s * 500;
const LVL_COST = l => l * 40 + (l >= 30 ? (l - 29) ** 2 * 15 : 0);
const GEAR_COST = g => ({ sol: g * 1000, pl: g * 3 });
// ECON-01 approved: 24h base refill horizon; save v1 timestamps retain their format.
const MAX_LVL = 85, WATER_BASE = 360, WATER_SEC = 240, CANDLE_BASE = 288, CANDLE_SEC = 300, CANDLE_REFILL = 100;
const enCapStep = () => Math.floor((S && S.acc ? S.acc.lvl : 1) / 10), WMAX = () => WATER_BASE + 15 * enCapStep(), CMAX = () => CANDLE_BASE + 10 * enCapStep();
const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII'];
const RW_NAME = { wring: 'водяных колец', jt: 'трофеев Джихада', core: 'устаревших голосов предков', ...Object.fromEntries(Object.entries(MEM_MATS).map(([k, m]) => [k, m.label.toLowerCase()])), rid: 'ридулианских кристаллов', candle: 'Огней Хроник', sol: 'соляриев', cry: 'камней су', folio: 'фолиантов', seal: 'Печать Ландсраада', wol: 'Вода жизни', pl: 'пластали', teeth: 'зубов червя', water: 'Воды' };
// Shared thresholds for the random roll and read-only source projection.
const campShardRule = ch => ({zero:ch?.4:.5,oneEnd:ch?.78:.8,secondary:.3});
const campSealChance = n => n.camp === 'C' ? .08 : n.lvl >= 8 ? .04 : 0;
const campRidRange = n => n.camp === 'C' ? [8,15] : [0,0];
function rollShards(n, ch) {   // never more than 2 shards per attempt
  const rule=campShardRule(ch);
  const r = Math.random(), a = r < rule.zero ? 0 : r < rule.oneEnd ? 1 : 2, b = a < 2 && Math.random() < rule.secondary ? 1 : 0;
  return [[n.drops[0], a], [n.drops[1], b]].filter(x => x[1] > 0);
}
// Целевой фарм сигналов с гарантией после серии неудач. Счётчики хранятся в сейве.
function campSignalRule(n) {
  return Object.entries(SIGNAL_NODES).find(([key, cfg]) =>
    cfg.camps.includes(n.camp) && n.lvl >= (cfg.minLvl || 0) &&
    n.c + 1 >= (cfg.minChapter || 1) && n.c + 1 <= (cfg.maxChapter || 99));
}
function signalDrop(n) {
  const hit = campSignalRule(n);
  if (!hit) return null;
  const [key, cfg] = hit;
  S.signalPity ??= {};
  const misses = S.signalPity[key] || 0;
  const got = Math.random() < cfg.chance || misses >= Math.ceil(2 / cfg.chance);
  S.signalPity[key] = got ? 0 : misses + 1;
  return got ? key : null;
}
// Guaranteed victory amounts: read-only projection used by the campaign console.
function campRewardBase(i, st) {
  const n = NODES[i], ch = n.camp === 'C', L = n.lvl;
  return { sol: ch ? 300 + L * 60 : 400 + L * 110, pl: 1 + (st === 3 ? 1 : 0) + (L >= 14 ? 1 : 0), folio: ch ? 2 + (L >= 20 ? 1 : 0) : 1 + (L >= 14 ? 1 : 0) };
}
function campReward(i, st, preview = false) {
  const n = NODES[i], ch = n.camp === 'C', L = n.lvl;
  return { ...campRewardBase(i,st),
    seal: Math.random() < campSealChance(n) ? 1 : 0, rid: ch ? campRidRange(n)[0] + Math.floor(Math.random() * (campRidRange(n)[1] - campRidRange(n)[0] + 1)) : 0,
    core: 0, signals: preview ? null : signalDrop(n), drops: rollShards(n, ch), items: rollItems(i) };
}


export { RAID2_REWARD, RAID2_LIMIT, raid2LedgerValid, raid2Kills, raid2Open, raid2Budget, raid2Start, raid2Quote, raid2Claim, raid2Victory, raidRareWeek, raidRareQuote, raidRareClaim, RAID_REWARD, REFILL_AMT, REFILL_MAX, CRY_WIN, CRY_3STAR, CRY_JOURNEY, refillPrice, todayKey, refillN, refillCost, SHOP, ROSTER_IDS, RAID_SCENES, enemyProg, SHARDS_NEXT, STAR_COST, LVL_COST, GEAR_COST, MAX_LVL, MAX_GEAR, WATER_BASE, WATER_SEC, BATTLE_WATER, CANDLE_BASE, CANDLE_SEC, CANDLE_COST, CANDLE_REFILL, enCapStep, WMAX, CMAX, ROMAN, RW_NAME, rollShards, campReward, campRewardBase, campShardRule, campSealChance, campRidRange, campSignalRule };
