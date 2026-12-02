// Ix conversion: deterministic, pure inventory projections; no DOM or RNG.
import { MEM_MATS, SCRAP, SCRAP_MULT } from '../data/memory-scrap.js';
import { ITEMS, FRAG_NEED, gearPlan } from './gear.js';
import { gearRecipe } from '../data/gear-recipes.js';

const stock = (map, key) => {
  const n = Math.floor(Number(map?.[key] || 0));
  return Number.isSafeInteger(n) && n > 0 ? n : 0;
};
const ixRecipe = it => gearRecipe(it, FRAG_NEED, () => ({ sol: 0, pl: 0 }));
// Compatibility: existing callers pass item id + optional partId. GE1 uses the
// exact recipe's fragment id in that second argument, never a guessed prefix.
function ixSource(id, partId) {
  const it = ITEMS[id];
  if (!it || !Object.hasOwn(ITEMS,id)) return null;
  if (!partId) return { it, key:id, bag:'inv', part:null };
  const part = ixRecipe(it).parts?.find(p => p.id === partId || p.materials[0].id === partId);
  if (!part) return null;
  return { it, key:partId, bag:part.id === partId ? 'gearParts' : 'inv', part };
}
function scrapPoint(kind, id, partId) {
  const src = ixSource(id, partId), r = SCRAP[kind];
  if (!src || !Object.hasOwn(SCRAP,kind) || !r.base[src.it.t]) return 0;
  const each = Math.max(1, Math.round(r.base[src.it.t] * (SCRAP_MULT[src.it.kind] || 1)));
  // Preserve existing rates, including the approved historical +5% craft bonus.
  return src.bag === 'gearParts' ? Math.max(1, Math.floor(src.part.materials[0].count * each * 1.05)) : each;
}
function ixHeroes(state, extraHeroes = [], all = false) {
  const ids = [...(state.squad || []), ...(state.squadD || []), ...(state.squadC || []),
    ...(state.raidPick || []), ...extraHeroes];
  if (all) ids.push(...Object.keys(state.roster || {}));
  return [...new Set(ids)].filter(id => state.roster?.[id]?.stars > 0);
}
// Allocate complete items first, then ready parts, then dedicated fragments,
// finally legacy generic fragments. Attribute each actual held unit to a hero.
// Optional details is a read-only projection of those allocations for the UI.
function protectedStock(state, details = null, extraHeroes = [], all = false) {
  const held = {}, demand = new Map();
  for (const id of ixHeroes(state, extraHeroes, all)) {
    const p = state.roster[id], plan = gearPlan(id,p.gear);
    for (let slot = 0; slot < plan.length; slot++) {
      if (p.eq?.[slot] || !ITEMS[plan[slot]]) continue;
      if (!demand.has(plan[slot])) demand.set(plan[slot],[]);
      demand.get(plan[slot]).push(id);
    }
  }
  function allocate(key, hero, count) {
    if (!count) return;
    held[key] = (held[key] || 0) + count;
    if (details) {
      const byHero = details[key] ??= {};
      byHero[hero] = (byHero[hero] || 0) + count;
    }
  }
  for (const [id, heroes] of demand) {
    const it = ITEMS[id], recipe = ixRecipe(it);
    const missing = heroes.slice(stock(state.gearOwned,id));
    let legacy = stock(state.inv,id);
    if (!recipe.parts) {
      // Keep the demand projection for legacy callers even when the stock is
      // currently zero; availability is always clamped to actual holdings.
      for (const hero of missing) {
        const n = Math.min(legacy, FRAG_NEED[it.t]);
        allocate(id,hero,n); legacy -= n;
      }
      if (missing.length && !Object.hasOwn(held,id)) held[id] = 0;
      continue;
    }
    const requirements = [];
    for (const part of recipe.parts) {
      const ready = stock(state.gearParts,part.id);
      missing.slice(0,ready).forEach(hero=>allocate(part.id,hero,1));
      let specific = stock(state.inv,part.materials[0].id);
      for (const hero of missing.slice(ready)) {
        const need = part.materials[0].count, n = Math.min(specific,need);
        allocate(part.materials[0].id,hero,n); specific -= n;
        requirements.push({hero,need:need-n});
      }
    }
    for (const {hero,need} of requirements) {
      const n = Math.min(legacy,need);
      allocate(id,hero,n); legacy -= n;
    }
    if (missing.length && !Object.hasOwn(held,id)) held[id] = 0;
  }
  return held;
}
function scrapAvailable(state, id, partId, reserve, manual = false) {
  const src = ixSource(id,partId);
  if (!src || state.scrapLocks?.[src.key] || state.scrapLocks?.[id]) return 0;
  const owned = stock(state[src.bag],src.key);
  if (manual) return owned;
  return Math.max(0,owned - ((reserve || protectedStock(state))[src.key] || 0));
}
function scrapQuote(state, kind, entries, extraHeroes = []) {
  const r = SCRAP[kind];
  if (!Object.hasOwn(SCRAP,kind)) return {ok:false,reason:'kind'};
  const used = new Set(), reserve = protectedStock(state,null,extraHeroes), rows = [];
  let pts = 0;
  for (const entry of entries || []) {
    const id = entry.id, partId = entry.partId || null, src = ixSource(id,partId);
    const count = Number(entry.count), each = scrapPoint(kind,id,partId);
    if (!src || !each || used.has(src.key) || !Number.isSafeInteger(count) || count < 1 ||
        count > scrapAvailable(state,id,partId,reserve,true)) return {ok:false,reason:'stock'};
    const reserved = Math.max(0,count-scrapAvailable(state,id,partId,reserve));
    const consent = entry.reserveQty ?? 0;
    if (!Number.isSafeInteger(consent) || consent < 0 || reserved > consent)
      return {ok:false,reason:'reserve'};
    used.add(src.key);
    pts += each * count;
    if (!Number.isSafeInteger(pts)) return {ok:false,reason:'stock'};
    rows.push({id,partId,count,each,pts:each*count,reserved,key:src.key,bag:src.bag,
      owned:stock(state[src.bag],src.key),held:reserve[src.key] || 0});
  }
  const carry = stock(state.scrapCarry,kind), all = carry+pts;
  if (!Number.isSafeInteger(all) || !rows.length) return {ok:false,reason:'points',kind,carry,pts,
    threshold:r.threshold,output:0,remainder:carry,rows};
  const output = Math.floor(all/r.threshold);
  if (!Number.isSafeInteger(stock(state,kind)+output)) return {ok:false,reason:'stock'};
  return {ok:output>0,reason:output?null:'points',kind,carry,pts,threshold:r.threshold,output,
    remainder:all%r.threshold,rows};
}
function scrapCommit(state, kind, entries, extraHeroes = []) {
  const quote = scrapQuote(state,kind,entries,extraHeroes);
  if (!quote.ok) return quote;
  for (const {key,bag,count} of quote.rows) state[bag][key] -= count;
  state.scrapCarry ??= {};
  state.scrapCarry[kind] = quote.remainder;
  state[kind] = stock(state,kind)+quote.output;
  return quote;
}
function scrapAutoPick(state, kind, goal = 1, includeParts = false, extraHeroes = []) {
  if (!Object.hasOwn(SCRAP,kind) || !Number.isSafeInteger(goal) || goal < 1) return [];
  const threshold = SCRAP[kind].threshold;
  let remaining = goal*threshold-stock(state.scrapCarry,kind);
  if (!Number.isSafeInteger(remaining)) return [];
  const hard = protectedStock(state,null,extraHeroes), soft = protectedStock(state,null,extraHeroes,true);
  const options = [];
  for (const it of Object.values(ITEMS)) {
    if (!scrapPoint(kind,it.id)) continue;
    const refs = [null];
    for (const p of ixRecipe(it).parts || []) {
      refs.push(p.materials[0].id);
      if (includeParts) refs.push(p.id);
    }
    for (const partId of refs) {
      const key = partId || it.id, p = scrapPoint(kind,it.id,partId);
      const qty = scrapAvailable(state,it.id,partId,hard);
      if (qty) {
        const common = {id:it.id,partId,p,tier:it.t,key,ready:partId?.startsWith('part:') || false};
        // Consume true surplus across the roster first; soft needs remain
        // selectable only after lower opportunity-cost stock is exhausted.
        const surplus = Math.max(0,qty-Math.max(0,(soft[key]||0)-(hard[key]||0)));
        if (surplus) options.push({...common,qty:surplus,needed:false});
        if (qty>surplus) options.push({...common,qty:qty-surplus,needed:true});
      }
    }
  }
  options.sort((a,b)=>Number(a.ready)-Number(b.ready) ||
    Number(a.tier===12)-Number(b.tier===12) || Number(a.needed)-Number(b.needed) ||
    a.tier-b.tier || b.qty-a.qty || a.key.localeCompare(b.key));
  const chosen = new Map();
  for (const o of options) {
    if (remaining <= 0) break;
    const count = Math.min(o.qty,Math.ceil(remaining/o.p),Math.floor((remaining+threshold-1)/o.p));
    if (count < 1) continue;
    const existing = chosen.get(o.key);
    if (existing) existing.count += count;
    else chosen.set(o.key,{id:o.id,...(o.partId?{partId:o.partId}:{}),count});
    remaining -= count*o.p;
  }
  return [...chosen.values()];
}
export { MEM_MATS, SCRAP, scrapPoint, protectedStock, scrapAvailable, scrapQuote, scrapCommit, scrapAutoPick };
