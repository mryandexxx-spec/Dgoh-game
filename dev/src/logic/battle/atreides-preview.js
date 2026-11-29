// ABIL-01D/A pilot: opt-in real-engine R3 base command loop, not the complete numeric kit.
// No dependency on DOM, saves or other battle modules: engine operations are injected.
import { atreidesEligible, breachFor, placeAtreidesBreach, setAtreidesCover, spendAtreides, consumeAtreidesBreach, reserveAtreidesHelper, creditAtreidesAid } from './atreides.js';
const atrLive = (B,side) => B.units.filter(u=>u.alive&&u.side===side);
const atrOrder = xs => xs.slice().sort((a,b)=>a.hp/a.maxHp-b.hp/b.maxHp||a.idx-b.idx);
const atrOther = (B,u) => atrLive(B,u.side).filter(x=>x!==u&&(atreidesEligible(B,x)||x.def.f.includes('atr')));
const atrWeak = (B,u) => atrOrder(atrOther(B,u))[0];
const atrEnemies = (B,u) => atrOrder(B.units.filter(x=>x.alive&&x.side!==u.side));
const atrByUid = (xs,id) => xs.find(x=>x.uid===id);
const atrHelpers = (B,u) => atrOther(B,u).filter(x=>atreidesEligible(B,x)&&!x.fx.isolation&&!x.fx.stun&&!x.fx.fear&&!x.fx.voiced).sort((a,b)=>b.dmg-a.dmg||a.idx-b.idx);
function atrMark(B,u,t,ops){if(!t?.alive||t.side===u.side||t.fx.debuffImmune)return false;const tag='atrBreach'+u.side;return placeAtreidesBreach(B,u,t,t.def.boss||!ops.resist(B,u,t,tag));}
function atrShield(t,f){if(t?.alive&&t.maxShield)t.shield=Math.min(t.maxShield,t.shield+Math.round(t.maxShield*f));}
function atrHeal(B,u,t,f){if(!t?.alive)return;const h=Math.min(t.maxHp-t.hp,Math.round(t.maxHp*f));t.hp+=h;creditAtreidesAid(B,u,t,{healed:h});}
function atrForesight(B,u,t,ops){if(t)ops.applyFx(B,u,t,'foresight',2);}
function atrTargetForIntent(B,u){const others=atrOther(B,u), enemies=atrEnemies(B,u).sort((a,b)=>b.tm-a.tm||a.idx-b.idx);return others.find(a=>enemies[0]?.intent?.target===a.uid)||atrWeak(B,u)||u;}
function atrDirectAssist(B,u,t,h,ops){if(!t?.alive||B.over||!reserveAtreidesHelper(B,u,h))return false;const b=ops.abFor(h,'basic');if(!b?.dt)return false;return ops.hit(B,h,t,b.dt==='laser'?'fast':b.dt,b.m*.6*(b.flatM?1:ops.skMult(ops.skLv(h,'basic'))));}
function atrRoleResponse(B,u,t,ops){const side=B.atreides.sides[u.side];if(side.leader!=='muaddib')return;const others=atrHelpers(B,u).filter(x=>!B.atreides.root.helpers.includes(x.uid));const wounded=atrWeak(B,u);const rank=x=>wounded?.hp/wounded?.maxHp<.5?(x.def.role==='heal'||x.def.role==='sup'?0:x.def.role==='tank'?1:2):(t?.alive&&x.def.role==='att'?0:x.def.role==='sup'?1:2);const h=others.sort((a,b)=>rank(a)-rank(b)||a.idx-b.idx)[0];if(!h)return;const atr=h.def.f.includes('atr');if(atr&&h.def.role==='att')atrDirectAssist(B,u,t,h,ops);else if(atr&&h.def.role==='tank'){const w=atrOrder(atrOther(B,h))[0];if(w&&!side.cover)setAtreidesCover(B,h,w);else if(w)ops.applyFx(B,h,w,'defUp',2);}else if(atr){const a=atrOther(B,h).filter(x=>atreidesEligible(B,x)).sort((a,b)=>Math.max(b.cd.special||0,b.cd.ult||0)-Math.max(a.cd.special||0,a.cd.ult||0)||a.idx-b.idx)[0];if(a){const k=(a.cd.special||0)>=(a.cd.ult||0)?'special':'ult';if(a.cd[k]>0)a.cd[k]--;else ops.applyFx(B,h,a,'defUp',2);}}else if(h.def.role==='att')ops.applyFx(B,h,h,'stealth',2);else if(h.def.role==='tank')ops.applyFx(B,h,h,'defUp',3);else{const w=atrOrder(atrOther(B,h))[0];atrHeal(B,h,w,.1);}}
function previewAtreidesAction(B,u,key,ab,targetUid,choice,ops){
 if(!B.atreides||!['leto','duncan','paul','jessica','gurney','thufir','muaddib'].includes(u.def.id))return null;
 const id=u.def.id, others=atrOther(B,u), enemies=atrEnemies(B,u), legalEnemies=ops.validTargets(B,u,{tgt:'enemy'}), priority=atrByUid(legalEnemies,targetUid)||legalEnemies[0]||null;
 let ally=atrByUid(others,choice?.allyUid)||atrWeak(B,u), target=priority, cost=0, kind='', can=false;
 if(id==='duncan'&&key==='special'&&ally&&choice?.cover!==false){kind='cover';cost=2;can=!u.fx.isolation&&!ally.fx.isolation;ab={...ab,fx:(ab.fx||[]).filter(f=>f[0]!=='taunt')};}
 if(id==='duncan'&&key==='ult'){kind='duncanAttack';cost=3;can=!!priority&&atrHelpers(B,u).length>0;}
 if(id==='paul'&&key==='special'){kind='vision';cost=2;can=others.length>=2;}
 if(id==='jessica'&&key==='special'){kind='voice';cost=2;can=!!priority;}
 if(id==='gurney'&&key==='special'){kind='gurneyAttack';cost=3;const marked=legalEnemies.find(t=>breachFor(B,u,t));if(marked)target=marked;can=!!marked&&atrHelpers(B,u).length>0;}
 if(id==='thufir'&&key==='special'){target=atrByUid(enemies,targetUid)||enemies[0]||null;}
 if(id==='thufir'&&key==='ult'){kind='protocol';cost=2;ally=atrByUid(others.filter(x=>x.cd.special>0||(ops.skLv(u,'ult')>=6&&x.cd.ult>0)),choice?.allyUid)||others.filter(x=>x.cd.special>0||(ops.skLv(u,'ult')>=6&&x.cd.ult>0)).sort((a,b)=>Math.max(b.cd.special||0,b.cd.ult||0)-Math.max(a.cd.special||0,a.cd.ult||0)||a.idx-b.idx)[0];can=!!ally;}
 if(id==='leto'&&key==='special'){kind='shield';cost=2;can=others.some(x=>x.shield<x.maxShield)||others.some(x=>x.def.role==='tank');}
 if(id==='leto'&&key==='ult'){kind='order';cost=3;can=others.length>0;}
 if(id==='muaddib'&&key==='special'){kind='legendVision';cost=2;can=others.length>=2;}
 if(id==='muaddib'&&key==='ult'&&ops.skLv(u,'ult')>=7){kind='legendAttack';cost=3;can=!!priority&&atrHelpers(B,u).length>0;}
 const enhanced=choice?.enhanced===true&&spendAtreides(B,u,cost,kind,can);
 return {ab,ally,target,kind,enhanced,id,key};
}
function finishPreviewAtreides(B,u,p,actual,landed,ops){
 if(!p||!u.alive||B.over)return;
 const {id,key,kind,enhanced,ally,target}=p;
 if(id==='duncan'&&key==='special'&&kind==='cover')setAtreidesCover(B,u,ally,enhanced);
 if(id==='paul'&&key==='special'||id==='muaddib'&&key==='special'){const a=atrTargetForIntent(B,u);atrForesight(B,u,a,ops);if(enhanced)atrForesight(B,u,atrOrder(atrOther(B,u).filter(x=>x!==a))[0],ops);}
 if(id==='paul'&&key==='ult'&&landed)atrMark(B,u,actual,ops);
 if(id==='jessica'&&key==='ult')atrMark(B,u,target,ops);
 if(id==='thufir'&&key==='special'){const t=ops.validTargets(B,u,{tgt:'enemy'});atrMark(B,u,t.includes(target)?target:t[0],ops);}
 if(id==='leto'&&key==='basic'&&landed&&atrWeak(B,u))ops.applyFx(B,u,atrWeak(B,u),'defUp',2);
 if(!enhanced)return;
 if(kind==='voice'&&actual?.alive&&landed){atrMark(B,u,actual,ops);ops.applyFx(B,u,actual,'atrBuffBlock',ops.skLv(u,'special')>=6?2:1);}
 if(kind==='shield'){for(const a of atrLive(B,u.side).filter(x=>atreidesEligible(B,x)))atrShield(a,.2);const d=atrOther(B,u).find(x=>x.def.role==='tank');if(d){const w=atrOrder(atrOther(B,d))[0];if(w)setAtreidesCover(B,d,w);}}
 if(kind==='order'){const tank=atrOther(B,u).find(x=>x.def.role==='tank');if(tank){const w=atrOrder(atrOther(B,tank))[0];if(w)setAtreidesCover(B,tank,w);}const h=atrHelpers(B,u).find(x=>x.def.role==='att');if(h)atrDirectAssist(B,u,target,h,ops);const sup=atrOther(B,u).find(x=>x.def.role==='sup'||x.def.role==='heal');if(sup)atrHeal(B,sup,atrOrder(atrOther(B,sup))[0],.1);}
 if(kind==='protocol'&&ally?.alive){if(ally.cd.special>0)ally.cd.special--;if(ops.skLv(u,'ult')>=6&&ally.cd.ult>0)ally.cd.ult--;if(ops.skLv(u,'ult')>=7)ally.tm=Math.min(999,ally.tm+250);}
 if((kind==='gurneyAttack'||kind==='duncanAttack')&&landed){if(kind==='gurneyAttack')consumeAtreidesBreach(B,u,actual,true);const n=kind==='gurneyAttack'&&ops.skLv(u,'special')>=6?2:1;for(const h of atrHelpers(B,u).slice(0,n))atrDirectAssist(B,u,actual,h,ops);}
 if(kind==='legendAttack'){const t=target?.alive?target:ops.validTargets(B,u,{tgt:'enemy'})[0];atrDirectAssist(B,u,t,atrHelpers(B,u)[0],ops);}
 atrRoleResponse(B,u,actual?.alive?actual:target,ops);
}
// Explicit preview planner: normal live UI is unchanged until full kits and controls are accepted.
function atreidesPreviewChoice(B,u,key,targetUid){if(!B.atreides)return undefined;const s=B.atreides.sides[u.side];return {enhanced:s.points>=2,cover:true};}
export { previewAtreidesAction, finishPreviewAtreides, atreidesPreviewChoice };
