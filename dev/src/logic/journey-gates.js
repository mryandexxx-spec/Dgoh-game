// ARCH-01C1b: journey eligibility and saved-state selectors belong to logic.
// data/journeys.js exposes an unchanged callable compatibility port for the locked camp UI.
import { JOURNEYS, JREQ, jRelic, bindJourneyRuntime } from '../data/journeys.js';
import { MAX_GEAR } from '../data/gear-cap.js';
import { S } from '../core/state.js';
import { prog } from './progress.js';

// Stage eligibility is read-only. Final requires the complete original roster.
const jHeroOkRule = (k, id, t) => { const p = prog(id); return !!p && p.stars >= 7 && p.gear >= MAX_GEAR && (p.relic || 0) >= jRelic(k, id, t); };
const jGateReadyRule = k => !!prog(k)?.stars || !!JOURNEYS[k] && JOURNEYS[k].req.every(id => jHeroOkRule(k,id,4));
const jStageValid = (k,t) => Number.isInteger(t) && t >= 0 && t < (JOURNEYS[k]?.tiers.length || 0);
const jPriorReady = (k,t) => Array.from({length:t},(_,i)=>i).every(i=>!!S.journeys?.[k]?.[i]);
const jReadyRule = (k,t) => {
  if (!jStageValid(k,t) || !jPriorReady(k,t)) return false;
  const owned = !!prog(k)?.stars;
  if (owned) return JOURNEYS[k].req.filter(id=>prog(id)?.stars>0).length >= (t>=3?4:1);
  if (t===4 && !jGateReadyRule(k)) return false;
  return JOURNEYS[k].req.filter(id=>jHeroOkRule(k,id,t)).length >= (t>=3?4:5);
};
const jSelectedReadyRule = (k,t,ids) => {
  if (!jReadyRule(k,t) || !Array.isArray(ids) || new Set(ids).size!==ids.length) return false;
  const replay = !!S.journeys?.[k]?.[t], owned = !!prog(k)?.stars;
  if (t>=3 ? ids.length!==4 : ids.length>5 || ids.length<((replay||owned)?1:5)) return false;
  return ids.every(id=>JOURNEYS[k].req.includes(id) && !!prog(id)?.stars && (prog(k).stars > 0 || jHeroOkRule(k, id, t)));
};
// First clear is the only shard grant. Mutations are part of the existing writer settlement.
function awardMuaddibFirstClear(k,t,ids,won) {
  if (!won || k!=='muaddib' || !jSelectedReadyRule(k,t,ids)) return {ok:false,reason:'locked'};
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
  else S.wring=(S.wring||0)+grant*10; // preserve legacy owned first-clear conversion
  return {ok:true,firstClear:true,shardsGranted:grant,newlyUnlocked};
}
const JKRule = () => JOURNEYS[S.jKey] ? S.jKey : 'muaddib';
const JRRule = () => JOURNEYS[JKRule()];
const JPRule = () => (S.journeys[JKRule()] ??= {});

// Register closures only, do not read S/prog or mutate save at module evaluation.
bindJourneyRuntime({
  jHeroOk: jHeroOkRule, jGateReady: jGateReadyRule, jReady: jReadyRule,
  jSelectedReady: jSelectedReadyRule, JK: JKRule, JR: JRRule, JP: JPRule,
});

export { awardMuaddibFirstClear };
