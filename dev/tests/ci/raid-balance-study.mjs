// RAID-03 research-only: existing compiled combat engine, no save/reward/UI mutations.
// Candidate tier data is injected into the isolated VM only. Never merge this research PR.
import assert from 'node:assert/strict';
import { loadGame } from '../lib/load.mjs';
const g=loadGame(process.argv[2]||'dist/pwa/index.html'), get=n=>g.get(n);
const CH=get('CH'), CHARS=get('CHARS'), oldTiers=get('RAID_TIERS'), skMax=get('skMax');
const createBattle=get('createBattle'), nextActor=get('nextActor'), startTurn=get('startTurn'), act=get('act'), endTurn=get('endTurn'), aiPlan=get('aiPlan'), choice=get('atreidesPreviewChoice'), enabled=get('atreidesLiveEnabled');
const candidates=[
 [150000,380,95],[260000,480,100],[450000,650,105],
 [800000,800,110],[1400000,1000,115],[2100000,1200,120]
].map(([hp,dmg,spd],i)=>({hp,dmg,spd,n:'research-'+(i+1)}));
const offset=oldTiers.length, before=JSON.stringify(oldTiers), storeBefore=JSON.stringify([...g.store]);
assert.equal(offset,3,'rebase the study if live tier count changed');
const playable=CHARS.filter(c=>!c.npc&&!c.boss);
const A=['leto','duncan','paul','jessica','gurney'];
const F=['stilgar','chani','kynes','fedaykin','fenring'];
const H=['baron','feyd','rabban','piter','trooper'];
const C=['shaddam','bashar','legion','mohiam','margot'];
const reserve=['thufir','yue','robot','cymek'];
const FL=['muaddib','stilgar','chani','kynes','fedaykin'];
const HL=['baron_legend','feyd','rabban','piter','trooper'];
const profiles=[
 {name:'early',lvl:25,stars:4,gear:6,relic:0,skill:3,legend:false},
 {name:'mid',lvl:45,stars:5,gear:10,relic:0,skill:5,legend:false},
 {name:'gear13',lvl:60,stars:7,gear:13,relic:0,skill:5,legend:false},
 {name:'dp3',lvl:75,stars:7,gear:13,relic:3,skill:6,legend:true},
 {name:'dp7',lvl:85,stars:7,gear:13,relic:7,skill:7,legend:true},
];
function progress(ids,p){return ids.map(id=>({id,lvl:p.lvl,stars:p.stars,gear:p.gear,relic:p.relic,
 eq:Array(6).fill(true),sk:Object.fromEntries(['basic','special','ult','passive','leader'].map(k=>[k,Math.min(p.skill,skMax(CH[id],k))])),gl:!!(p.legend&&CH[id].gl)}));}
function validate(teams){const ids=teams.flat();assert.equal(ids.length,new Set(ids).size,'unique roster');for(const team of teams){assert.ok(team.length>=1&&team.length<=5);assert.ok(team.filter(id=>CH[id]?.legendary).length<=1);for(const id of team)assert.ok(playable.some(c=>c.id===id),'playable '+id);}}
function attempt(ids,p,tier,remaining,seed,diagnostic='live'){
 const T=oldTiers[tier], squad=progress(ids,p);
 const B=createBattle(squad,[],{desert:true,seed,boss:{tier,hp:remaining,maxHp:T.hp},atreidesR3:enabled({mode:'raid'},squad,[])});
 const boss=B.units.find(u=>u.def.boss);
 if(diagnostic!=='live')boss.immune=[...(boss.immune||[]),...(diagnostic==='bleed'?['bleed']:diagnostic==='stun'?['stun']:['bleed','stun'])];
 let turns=0,bleed=0,stuns=0,bossTurns=0,frenzies=0,devours=0,phase=[0,0,0,0];
 while(!B.over&&turns<1000){
   const u=nextActor(B);assert.ok(u);turns++;
   const hp0=boss.hp, wasBleed=u===boss&&!!boss.fx.bleed, wasStun=u===boss&&!!boss.fx.stun;
   const rr=startTurn(B,u);
   if(wasBleed)bleed+=Math.max(0,Math.max(0,hp0)-Math.max(0,boss.hp));
   if(wasStun&&rr.skip)stuns++;
   if(!B.over){
     if(!rr.skip){const plan=aiPlan(B,u);if(u===boss){bossTurns++;phase[boss.hp/boss.maxHp>.75?0:boss.hp/boss.maxHp>.5?1:boss.hp/boss.maxHp>.25?2:3]++;}
       act(B,u,plan.key,plan.target?.uid,B.atreides?choice(B,u,plan.key,plan.target?.uid):undefined);}
     endTurn(B,u);
   }
   for(const e of B.log){if(e.text.includes('Ритм шагов привёл'))frenzies++;if(e.text.includes('Шаи-Хулуд поглощает'))devours++;}
   B.log.length=0;B.events.length=0;
   for(const x of B.units)for(const k of ['hp','shield','tm','dmg','spd'])assert.ok(Number.isFinite(x[k]),'nonfinite '+k+' '+x.def.id+' seed '+seed);
 }
 return {damage:remaining-Math.max(0,boss.hp),turns,bleed,stuns,bossTurns,frenzies,devours,phase,timeout:!B.over};
}
function expedition(teams,p,tier,seed,diagnostic='live'){
 let hp=oldTiers[tier].hp,turns=0,used=0,attacks=0,bleed=0,stuns=0,bossTurns=0,frenzies=0,devours=0,timeout=0,phase=[0,0,0,0],byTeam=[];
 for(const ids of teams){
   if(hp<=0)break;
   const r=attempt(ids,p,tier,hp,seed+attacks*10007,diagnostic);
   assert.ok(r.damage>=0&&r.damage<=hp);hp-=r.damage;turns+=r.turns;used+=ids.length;attacks++;
   bleed+=r.bleed;stuns+=r.stuns;bossTurns+=r.bossTurns;frenzies+=r.frenzies;devours+=r.devours;timeout+=Number(r.timeout);r.phase.forEach((v,i)=>phase[i]+=v);byTeam.push(r.damage);
 }
 return {pct:100*(1-hp/oldTiers[tier].hp),kill:hp===0,turns,used,attacks,bleed,stuns,bossTurns,frenzies,devours,timeout,phase,byTeam};
}
const percentile=(rows,k,q)=>rows.map(x=>x[k]).sort((a,b)=>a-b)[Math.ceil(rows.length*q)-1];
const mean=(rows,k)=>+(rows.reduce((s,x)=>s+x[k],0)/rows.length).toFixed(2);
const SEEDS=24;let scenarios=0,expeditions=0,attempts=0,timeouts=0;
function report(teams,p,tier,label,diagnostic='live',seeds=SEEDS){
 validate(teams);const rows=Array.from({length:seeds},(_,i)=>expedition(teams,p,tier,20261202+i*101,diagnostic));
 const killed=rows.filter(x=>x.kill).length,damage=rows.reduce((s,x)=>s+x.pct*oldTiers[tier].hp/100,0);
 const result={tier:tier-offset+1,profile:p.name,label,diagnostic,n:seeds,roster:teams.flat().length,teams,
   kills:killed,p10DamagePct:+percentile(rows,'pct',.1).toFixed(2),p50DamagePct:+percentile(rows,'pct',.5).toFixed(2),
   p90DamagePct:+percentile(rows,'pct',.9).toFixed(2),p50Turns:percentile(rows,'turns',.5),p90Turns:percentile(rows,'turns',.9),
   meanUsed:mean(rows,'used'),meanAttacks:mean(rows,'attacks'),meanBossTurns:mean(rows,'bossTurns'),
   bleedShare:damage?+(100*rows.reduce((s,x)=>s+x.bleed,0)/damage).toFixed(2):0,meanStunSkips:mean(rows,'stuns'),meanFrenzies:mean(rows,'frenzies'),meanDevours:mean(rows,'devours'),
   phaseTurns:[0,1,2,3].map(i=>rows.reduce((s,x)=>s+x.phase[i],0)),meanTeamDamage:teams.map((_,i)=>Math.round(rows.reduce((s,x)=>s+(x.byTeam[i]||0),0)/seeds)),
   timeouts:rows.reduce((s,x)=>s+x.timeout,0)};
 scenarios++;expeditions+=seeds;attempts+=rows.reduce((s,x)=>s+x.attacks,0);timeouts+=result.timeouts;
 console.log('RAID_BALANCE '+JSON.stringify(result));return result;
}
try{
 oldTiers.push(...candidates);
 // Exact comparison on original three tiers, same seed + stats; no engine fork.
 for(const [i,j] of [[0,0],[1,2],[2,4]])for(const p of [profiles[1],profiles[3]])assert.deepEqual(expedition([A],p,i,12345),expedition([A],p,offset+j,12345));
 assert.deepEqual(expedition([A,F,H],profiles[3],offset+5,12345),expedition([A,F,H],profiles[3],offset+5,12345),'seed reproducibility');
 console.log('RAID_ROSTER '+JSON.stringify({playable:playable.map(c=>c.id),profiles,seeds:SEEDS,candidate:candidates,matchedLegacy:[1,3,5]}));
 for(const p of profiles)for(let t=0;t<6;t++){
   const tier=offset+t;
   for(const [label,teams] of [['atreides',[A]],['fremen4',[F]],['harkonnen',[H]],['corrino-mixed',[C]],['wide15',[A,F,H]],['wide-reverse15',[H,F,A]],['wide24',[A,F,H,C,reserve]]])report(teams,p,tier,label);
   if(p.legend){report([FL],p,tier,'muaddib');report([HL],p,tier,'baron-legend');report([A,FL,HL,C,[...reserve,'erasmus']],p,tier,'wide25-legends');}
 }
 // Matched diagnostic cohorts: hypothetical immunity to application of bleed/stun only.
 // Not an approved design; bypass routes, if any, are deliberately exposed by metrics.
 for(const t of [2,4,5])for(const teams of [[A],[H],[A,F,H]])for(const diagnostic of ['bleed','stun','both'])report(teams,profiles[3],offset+t,'diagnostic-'+teams.flat().length+'-'+teams[0][0],diagnostic);
 console.log('RAID_STUDY_COMPLETE '+JSON.stringify({scenarios,expeditions,attempts,timeouts,seeds:SEEDS}));
 assert.equal(scenarios,273);
 assert.equal(expeditions,scenarios*SEEDS);
}finally{oldTiers.splice(offset);assert.equal(JSON.stringify(oldTiers),before);assert.equal(JSON.stringify([...g.store]),storeBefore,'research must not write saves');}
