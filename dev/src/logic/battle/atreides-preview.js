// ABIL-01D/A pilot: opt-in real-engine R3 base command loop, not the complete numeric kit.
// No dependency on DOM, saves or other battle modules: engine operations are injected.
import { atreidesEligible, breachFor, placeAtreidesBreach, setAtreidesCover, spendAtreides, consumeAtreidesBreach, reserveAtreidesHelper, creditAtreidesAid } from './atreides.js';

// R2/R3: explicit final coefficients, no second skMult. Existing z7 entitlements remain.
const ATR_DAMAGE = {
 leto:{basic:[100,106,112,118,124,130]},
 duncan:{basic:[90,95,100,105,110,110],ult:[220,233.2,246.4,259.6,272.8,286,332.2]},
 paul:{basic:[100,106,112,118,124,130],special:[220,230,240,250,260,270],ult:[300,315,330,345,360,375,400]},
 jessica:{basic:[80,86,92,98,104,110],special:[60,66,72,78,84,90],ult:[80,86,92,98,104,110,120]},
 gurney:{basic:[110,116,122,128,134,140],special:[180,190,200,210,220,235,255],ult:[110,116,122,128,134,140,155]},
 thufir:{basic:[90,96,102,108,114,120]},
 muaddib:{basic:[130,138,146,154,162,170],ult:[25,26.5,28,29.5,31,32.5,37.75]}
};
const atrLvl=(u,k)=>Math.max(1,Math.min(u.def.z7?.includes(k)?7:6,u.sk?.[k]||1));
const atrVal=(u,k,arr)=>arr[Math.min(arr.length,atrLvl(u,k))-1];
function atreidesResolved(B,u,key,ab){
 if(!B.atreides||!ATR_DAMAGE[u.def.id]||!ab)return ab;
 const id=u.def.id,l=atrLvl(u,key),n={...ab,flatM:true,fx:(ab.fx||[]).map(x=>x.slice())},coeff=ATR_DAMAGE[id][key];
 if(coeff){if(id==='muaddib'&&key==='ult'){n.wormCall=atrVal(u,key,coeff)/100;n.atrBossM=12*n.wormCall;}else n.m=atrVal(u,key,coeff)/100;}
 if(id==='leto'&&key==='special')n.tm={allies:10*atrVal(u,key,[25,25,25,25,25,25])};
 if(id==='leto'&&key==='ult'){n.tm={allies:10*atrVal(u,key,[30,30,30,30,30,30,30])};n.heal=atrVal(u,key,[20,21,21,22,23,25,25])/100;}
 if(id==='paul'&&key==='ult'&&l>=7)n.atrMarkedBypass=true;
 if(id==='jessica'&&key==='basic')n.fx.push(['damageDown',l>=6?2:1,'t']);
 if(id==='thufir'&&key==='special')n.tm={allies:10*atrVal(u,key,[25,26,27,28,30,30])};
 if(id==='thufir'&&key==='ult')n.tm={allies:10*atrVal(u,key,[40,42,44,46,48,50,50]),enemies:-10*atrVal(u,key,[20,20,20,20,20,20,20])};
 if(id==='muaddib'&&key==='special')n.tm={allies:10*atrVal(u,key,[30,32,34,36,38,40])};
 return n;
}
function atreidesPassiveStats(def,sk){
 const l=Math.max(1,Math.min(def.z7?.includes('passive')?7:6,sk.passive||1)),id=def.id;
 if(!ATR_DAMAGE[id]||id==='duncan')return null;
 const i=l-1, hp=({paul:[0,2,2,2,2,2,2],jessica:[0,2,2,6,6,6],thufir:[0,2,2,6,6,6],muaddib:[0,2,2,2,2,2]})[id]?.[i]||0;
 const dmg=({paul:[0,0,3,3,5,5,5],gurney:[0,2,2,6,6,6],muaddib:[0,0,3,3,6,6]})[id]?.[i]||0;
 return {hp:1+hp/100,dmg:1+dmg/100,eva:id==='paul'&&l>=4?.03:id==='muaddib'&&l>=4?.02:0,crit:id==='gurney'?(l>=5?.05:l>=3?.02:0):0};
}
function atreidesLeaderStats(u,ld){
 const l=atrLvl(ld,'leader'),id=ld.def.id;
 if(!['leto','muaddib'].includes(id)||!u.def.f.some(f=>ld.def.f.includes(f)))return false;
 const hp=id==='leto'?(l>=5?.09:l>=2?.06:.03):(l>=5?.09:l>=4?.06:l>=2?.03:0);
 u.maxHp=Math.round(u.maxHp*(1+hp));u.hp=u.maxHp;
 if(id==='leto'){u.arm+=l>=3?.05:.03;u.dmgBonus+=l>=4?.05:.03;}
 else u.dmgBonus+=l>=5?.10:l>=3?.05:0;
 return true;
}
function atreidesTeamBonus(src,key){const id=src.def.id;if(id==='leto'&&key==='teamShield')return atrVal(src,'passive',[20,22,24,26,28,30])/100;if(id==='jessica'&&key==='teamTen')return atrVal(src,'passive',[15,15,17,17,20,20])/100;if(id==='thufir'&&key==='teamStartTM')return atrVal(src,'passive',[150,150,170,170,200,200]);return src.def[key];}
function atrThreatened(B,u){const others=atrOther(B,u).filter(x=>!x.fx.isolation&&!x.fx.atrBuffBlock), enemies=atrEnemies(B,u).filter(x=>!x.def.boss).sort((a,b)=>b.tm-a.tm||a.idx-b.idx);for(const e of enemies){const ab=e.def[e.intent?.key];if(ab?.tgt==='enemy'&&['blade','fast','laser'].includes(ab.dt)){const x=others.find(a=>e.intent.target===a.uid);if(x)return x;}}return atrOrder(others)[0];}
function atrCleanseOne(t){if(!t?.alive)return false;const priority=['stun','isolation','horror','bleed','poison','fear','voiced','damageDown','armDown','critDown','atrBreachA','atrBreachB','atrBuffBlock'];const k=priority.find(k=>t.fx[k]);if(!k)return false;delete t.fx[k];return true;}
function atrBreachBonus(B,u,t,key,fromStealth){if(!B.atreides||key!=='basic')return 1;return (u.def.id==='paul'&&atrLvl(u,key)>=6&&breachFor(B,u,t)||u.def.id==='muaddib'&&(breachFor(B,u,t)||fromStealth))?1.25:1;}
function atreidesOnCover(B,p,t,ops){if(!B.atreides)return;const allies=atrLive(B,p.side);const leto=allies.find(x=>x.def.id==='leto'&&atrLvl(x,'passive')>=6);if(leto)atrShield(p,.1);const g=allies.find(x=>x.def.id==='gurney'&&x!==t&&atrLvl(x,'passive')>=6);if(g)g.atrNextAttack=true;atreidesTempo(B,t);}
function atreidesTempo(B,t){const h=atrLive(B,t.side).find(x=>x.def.id==='thufir'&&atrLvl(x,'passive')>=6);const root=B.atreides?.root;if(!h||!root||root.tempo?.[t.side]||!atreidesEligible(B,t))return;const w=atrLive(B,t.side).filter(x=>x!==t&&atreidesEligible(B,x)).sort((a,b)=>a.tm-b.tm||a.idx-b.idx)[0];if(w){w.tm=Math.min(999,w.tm+100);(root.tempo||={})[t.side]=true;}}
function atreidesOnForesight(B,att,t,ops){if(!B.atreides)return;const allies=atrLive(B,t.side),root=B.atreides.root;if(!root)return;const paul=allies.find(x=>x.def.id==='paul'&&atrLvl(x,'passive')>=6);if(paul&&t.def.f.includes('atr')&&!root.paulBreach?.[t.side]){(root.paulBreach||={})[t.side]=true;atrMark(B,paul,att,ops);}const m=allies.find(x=>x.def.id==='muaddib'&&atrLvl(x,'passive')>=6&&x.glOn&&!x.glUsed);if(m&&atreidesEligible(B,t)&&!root.muadCharge?.[t.side]){(root.muadCharge||={})[t.side]=true;m.ultM=Math.min(100,m.ultM+4);}if(t.atrPaulVision&&t.atrPaulVision.valid){t.atrPaulVision.valid=false;t.tm=Math.min(999,t.tm+150);}atreidesTempo(B,t);}
function atreidesAfterSpend(B,u){const ld=B.units.find(x=>x.side===u.side&&x.idx===0&&x.def.id==='leto');if(ld&&B.leader[u.side]==='leto'&&atrLvl(ld,'leader')>=7){const a=atrLive(B,u.side).filter(x=>x!==u&&atreidesEligible(B,x)).sort((a,b)=>a.tm-b.tm||a.idx-b.idx)[0];if(a)a.tm=Math.min(999,a.tm+150);}}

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
function atrTargetForIntent(B,u){const others=atrOther(B,u), enemies=atrEnemies(B,u).sort((a,b)=>b.tm-a.tm||a.idx-b.idx);return atrThreatened(B,u)||u;}
function atrDirectAssist(B,u,t,h,ops){if(!t?.alive||B.over||!h||!ops.validTargets(B,h,{tgt:'enemy'}).includes(t)||!reserveAtreidesHelper(B,u,h))return false;const b=atreidesResolved(B,h,'basic',ops.abFor(h,'basic'));if(!b?.dt)return false;const outcome={landed:false};ops.hit(B,h,t,b.dt==='laser'?'fast':b.dt,b.m*.6*(b.flatM?1:ops.skMult(ops.skLv(h,'basic'))),{atrOutcome:outcome});return outcome.landed;}
function atrRoleResponse(B,u,t,ops){const side=B.atreides.sides[u.side];if(side.leader!=='muaddib')return;const others=atrHelpers(B,u).filter(x=>!B.atreides.root.helpers.includes(x.uid));const wounded=atrWeak(B,u);const rank=x=>wounded?.hp/wounded?.maxHp<.5?(x.def.role==='heal'||x.def.role==='sup'?0:x.def.role==='tank'?1:2):(t?.alive&&x.def.role==='att'?0:x.def.role==='sup'?1:2);const h=others.filter(x=>!(x.def.f.includes('atr')&&x.def.role==='att')||t?.alive&&ops.validTargets(B,x,{tgt:'enemy'}).includes(t)).sort((a,b)=>rank(a)-rank(b)||a.idx-b.idx)[0];if(!h)return;const atr=h.def.f.includes('atr');if(!(atr&&h.def.role==='att')&&!reserveAtreidesHelper(B,u,h))return;if(atr&&h.def.role==='att')atrDirectAssist(B,u,t,h,ops);else if(atr&&h.def.role==='tank'){const w=atrThreatened(B,h);if(w&&!side.cover)setAtreidesCover(B,h,w);else if(w)ops.applyFx(B,h,w,'defUp',2);}else if(atr){const a=atrOther(B,h).filter(x=>atreidesEligible(B,x)).sort((a,b)=>Math.max(b.cd.special||0,b.cd.ult||0)-Math.max(a.cd.special||0,a.cd.ult||0)||a.idx-b.idx)[0];if(a){const k=(a.cd.special||0)>=(a.cd.ult||0)?'special':'ult';if(a.cd[k]>0)a.cd[k]--;else ops.applyFx(B,h,a,'defUp',2);}}else if(h.def.role==='att')ops.applyFx(B,h,h,'stealth',2);else if(h.def.role==='tank')ops.applyFx(B,h,h,'defUp',3);else{const w=atrOrder(atrOther(B,h))[0];atrHeal(B,h,w,.1);}}
function previewAtreidesAction(B,u,key,ab,targetUid,choice,ops){
 if(!B.atreides||!['leto','duncan','paul','jessica','gurney','thufir','muaddib'].includes(u.def.id))return null;
 ab=atreidesResolved(B,u,key,ab);
 const id=u.def.id, others=atrOther(B,u), enemies=atrEnemies(B,u), legalEnemies=ops.validTargets(B,u,ab.tgt==='enemy'?ab:{tgt:'enemy'}), priority=atrByUid(legalEnemies,targetUid)||legalEnemies[0]||null;
 const explicitAlly=choice?.allyUid!==undefined&&choice.allyUid!==null;
 let ally=explicitAlly?atrByUid(others,choice.allyUid):atrWeak(B,u), target=priority, cost=0, kind='', can=false;
 if(id==='duncan'&&key==='special'&&ally&&choice?.cover===true){kind='cover';cost=2;can=!u.fx.isolation&&!ally.fx.isolation&&!ally.fx.atrBuffBlock;if(can)ab={...ab,fx:(ab.fx||[]).filter(f=>f[0]!=='taunt')};else kind='';}
 if(id==='duncan'&&key==='ult'){kind='duncanAttack';cost=3;can=!!priority&&atrHelpers(B,u).length>0;}
 if(id==='paul'&&key==='special'){kind='vision';cost=2;can=others.filter(x=>!x.fx.isolation&&!x.fx.atrBuffBlock).length>=2;}
 if(id==='jessica'&&key==='special'){kind='voice';cost=2;can=!!priority;}
 if(id==='gurney'&&key==='special'){kind='gurneyAttack';cost=3;const marked=legalEnemies.find(t=>breachFor(B,u,t));can=!!marked&&atrHelpers(B,u).length>0&&(!choice?.manual||priority===marked);if(choice?.enhanced===true&&can&&!choice?.manual)target=marked;}
 if(id==='thufir'&&key==='special'){target=atrByUid(enemies,targetUid)||enemies[0]||null;}
 if(id==='thufir'&&key==='ult'){kind='protocol';cost=2;{const eligible=others.filter(x=>x.cd.special>0||(ops.skLv(u,'ult')>=6&&x.cd.ult>0));ally=explicitAlly?atrByUid(eligible,choice.allyUid):eligible.sort((a,b)=>Math.max(b.cd.special||0,b.cd.ult||0)-Math.max(a.cd.special||0,a.cd.ult||0)||a.idx-b.idx)[0];}can=!!ally;}
 if(id==='leto'&&key==='special'){kind='shield';cost=2;can=others.some(x=>x.shield<x.maxShield)||others.some(x=>x.def.role==='tank');}
 if(id==='leto'&&key==='ult'){kind='order';cost=3;can=others.length>0;}
 if(id==='muaddib'&&key==='special'){kind='legendVision';cost=2;can=others.filter(x=>!x.fx.isolation&&!x.fx.atrBuffBlock).length>=2;}
 if(id==='jessica'&&key==='ult'&&atrLvl(u,'ult')>=7){kind='jessicaOrder';cost=3;can=!!priority&&atrHelpers(B,u).some(x=>x.def.role==='att');}
 if(id==='muaddib'&&key==='ult'&&ops.skLv(u,'ult')>=7){kind='legendAttack';cost=3;can=!!priority&&atrHelpers(B,u).length>0;}
 const side=B.atreides.sides[u.side];
 const price=cost?Math.max(1,cost-(side.discount?1:0)):0;
 const legal=!!(kind&&can&&atreidesEligible(B,u)&&side.cap&&(!choice?.manual||!targetUid||ab.tgt!=='enemy'||priority?.uid===targetUid));
 const affordable=legal&&side.points>=price;
 const enhanced=!choice?.inspect&&choice?.enhanced===true&&affordable&&spendAtreides(B,u,cost,kind,true);
 if(enhanced)atreidesAfterSpend(B,u);
 if(enhanced&&kind==='gurneyAttack'&&atrLvl(u,key)>=7)ab={...ab,atrArmorIgnore:.25};
 return {ab,ally,target,kind,enhanced,id,key,price,legal,affordable};
}
function finishPreviewAtreides(B,u,p,actual,landed,ops){
 if(!p||!u.alive||B.over)return;
 const {id,key,kind,enhanced,ally,target}=p;
 if(id==='duncan'&&key==='special'){if(kind==='cover')setAtreidesCover(B,u,ally,enhanced);atrShield(u,atrVal(u,key,[0,5,5,10,15,15])/100);}
 if(id==='paul'&&key==='special'||id==='muaddib'&&key==='special'){const a=atrTargetForIntent(B,u);atrForesight(B,u,a,ops);if(id==='paul'&&atrLvl(u,key)>=6)ops.applyFx(B,u,a,'defUp',2);if(enhanced){const b=atrOrder(atrOther(B,u).filter(x=>x!==a&&!x.fx.isolation&&!x.fx.atrBuffBlock))[0];atrForesight(B,u,b,ops);if(id==='paul'&&atrLvl(u,'passive')>=7&&b){ops.applyFx(B,u,b,'defUp',2);const tag={valid:true};if(a.fx.foresight)a.atrPaulVision=tag;if(b.fx.foresight)b.atrPaulVision=tag;}}if(id==='muaddib'&&atrLvl(u,key)>=6){const w=atrWeak(B,u);if(atrCleanseOne(w))creditAtreidesAid(B,u,w,{cleansed:1});}}
 if(id==='paul'&&key==='ult'&&landed){if(atrLvl(u,key)>=6&&breachFor(B,u,actual)){const k=Object.keys(actual.fx).find(k=>['defUp','attackUp','counter','evaUp','foresight','debuffImmune','stealth','taunt','atrCover'].includes(k));if(k)delete actual.fx[k];}atrMark(B,u,actual,ops);}
 if(id==='jessica'&&key==='ult'&&target?.alive){atrMark(B,u,target,ops);if(atrLvl(u,key)>=6){const k=Object.keys(target.fx).find(k=>!['poison','fear','voiced','stun','horror','isolation','bleed','damageDown','armDown','critDown','atrBreachA','atrBreachB','atrBuffBlock'].includes(k));if(k)delete target.fx[k];}}
 if(id==='thufir'&&key==='special'){const ts=ops.validTargets(B,u,{tgt:'enemy'}),t=ts.includes(target)?target:ts[0];atrMark(B,u,t,ops);if(t&&!t.def.boss&&atrLvl(u,key)>=6)t.tm=Math.max(0,t.tm-150);}
 if(id==='leto'&&key==='basic'&&landed&&atrWeak(B,u)){const a=atrWeak(B,u);ops.applyFx(B,u,a,'defUp',atrLvl(u,key)>=6?2:1);if(atrLvl(u,key)>=6)atrShield(a,.1);}
 if(id==='leto'&&key==='ult'&&atrLvl(u,key)>=6)for(const a of atrLive(B,u.side))if(atrCleanseOne(a))creditAtreidesAid(B,u,a,{cleansed:1});
 if(id==='jessica'&&key==='special'&&actual?.alive&&landed&&actual.fx.voiced&&atrLvl(u,key)>=6&&!enhanced)ops.applyFx(B,u,actual,'atrBuffBlock',2);
 if(id==='gurney'&&key==='ult'){const allies=atrLive(B,u.side).filter(x=>x.def.f.includes('atr'));if(atrLvl(u,key)>=6)for(const a of allies)ops.applyFx(B,u,a,'attackUp',2);else{const a=atrOrder(allies.filter(x=>x!==u&&x.def.role==='att'))[0];if(a)ops.applyFx(B,u,a,'attackUp',1);}if(atrLvl(u,key)>=7)B.atreides.sides[u.side].discount={owner:u.uid,root:B.atreides.root.id};}
 if(id==='thufir'&&key==='basic'&&landed)B.atreides.sides[u.side].prep={owner:u.uid,improved:atrLvl(u,key)>=6};
 if(id==='muaddib'&&key==='basic'&&landed&&atrLvl(u,key)>=6)atrForesight(B,u,atrWeak(B,u),ops);
 if(id==='muaddib'&&key==='ult'&&atrLvl(u,key)>=6)for(const a of atrLive(B,u.side).filter(x=>atreidesEligible(B,x)))ops.applyFx(B,u,a,'attackUp',1);
 if(!enhanced)return;
 if(kind==='voice'&&actual?.alive&&landed){atrMark(B,u,actual,ops);ops.applyFx(B,u,actual,'atrBuffBlock',ops.skLv(u,'special')>=6?2:1);}
 if(kind==='shield'){for(const a of atrLive(B,u.side).filter(x=>atreidesEligible(B,x)))atrShield(a,atrVal(u,key,[20,20,25,25,25,30])/100);const d=atrOther(B,u).find(x=>x.def.role==='tank');if(d){const w=atrThreatened(B,d);if(w&&setAtreidesCover(B,d,w)&&atrLvl(u,key)>=6)atrForesight(B,u,w,ops);}}
 if(kind==='order'){const tank=atrOther(B,u).find(x=>x.def.role==='tank');if(tank){const w=atrThreatened(B,tank);if(w)setAtreidesCover(B,tank,w);}const h=atrHelpers(B,u).find(x=>x.def.role==='att');if(h)atrDirectAssist(B,u,target,h,ops);const sup=atrOther(B,u).find(x=>x.def.role==='sup'||x.def.role==='heal');if(sup)atrHeal(B,sup,atrOrder(atrOther(B,sup))[0],.1);}
 if(kind==='order'&&atrLvl(u,key)>=7){const w=atrWeak(B,u);if(w){atrForesight(B,u,w,ops);atrShield(w,.15);}}
 if(kind==='jessicaOrder'&&target?.alive&&breachFor(B,u,target)){const h=atrHelpers(B,u).find(x=>x.def.role==='att');if(atrDirectAssist(B,u,target,h,ops))consumeAtreidesBreach(B,u,target,true);}
 if(kind==='protocol'&&ally?.alive){if(ally.cd.special>0)ally.cd.special--;if(ops.skLv(u,'ult')>=6&&ally.cd.ult>0)ally.cd.ult--;if(ops.skLv(u,'ult')>=7)ally.tm=Math.min(999,ally.tm+250);}
 if((kind==='gurneyAttack'||kind==='duncanAttack')&&landed){if(kind==='gurneyAttack')consumeAtreidesBreach(B,u,actual,true);const n=kind==='gurneyAttack'&&ops.skLv(u,'special')>=6?2:1;for(const h of atrHelpers(B,u).slice(0,n))atrDirectAssist(B,u,actual,h,ops);}
 if(kind==='legendAttack'){const t=target?.alive?target:ops.validTargets(B,u,{tgt:'enemy'})[0];atrDirectAssist(B,u,t,atrHelpers(B,u)[0],ops);}
 const responseTarget=actual?.alive?actual:target?.alive?target:ops.validTargets(B,u,{tgt:'enemy'})[0];
 atrRoleResponse(B,u,responseTarget,ops);
 const side=B.atreides.sides[u.side],ld=B.units.find(x=>x.side===u.side&&x.idx===0&&x.def.id==='muaddib');
 if(side.leader==='muaddib'&&ld&&atrLvl(ld,'leader')>=7&&!side.extraResponseUsed){side.extraResponseUsed=true;atrRoleResponse(B,u,responseTarget,ops);}
}
// Explicit preview planner: normal live UI is unchanged until full kits and controls are accepted.
function atreidesPreviewChoice(B,u,key,targetUid){if(!B.atreides)return undefined;const s=B.atreides.sides[u.side];const cover=u.def.id==='duncan'&&key==='special'&&!s.cover&&!u.fx.taunt&&!!atrThreatened(B,u);return {enhanced:s.points>=1,cover,allyUid:cover?atrThreatened(B,u)?.uid:undefined};}
// Inspect command affordance without modifying battle state. UI selects from returned legal choices.
function atreidesCommandOptions(B,u,key,ab,targetUid,ops){
 if(!B.atreides||!u?.alive||!ab||B.over)return [];
 const others=atrOther(B,u);
 const variants=u.def.id==='duncan'&&key==='special'?others.map(a=>({cover:true,allyUid:a.uid})):u.def.id==='thufir'&&key==='ult'?others.map(a=>({allyUid:a.uid})): [{}];
 return variants.map(v=>{const p=previewAtreidesAction(B,u,key,ab,targetUid,{...v,manual:true,inspect:true,enhanced:true},ops);return p&&p.legal?{kind:p.kind,cost:p.price,affordable:p.affordable,allyUid:p.ally?.uid&&v.allyUid?p.ally.uid:null,targetUid:p.target?.uid||null,cover:!!v.cover}:null;}).filter(Boolean);
}
export { atreidesCommandOptions, previewAtreidesAction, finishPreviewAtreides, atreidesPreviewChoice, atreidesResolved, atreidesPassiveStats, atreidesLeaderStats, atreidesTeamBonus, atrBreachBonus, atreidesOnCover, atreidesOnForesight };
