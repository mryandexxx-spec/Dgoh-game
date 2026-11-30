// ABIL-01D/A real engine experimental cohort. Run with node; no assets or browser needed.
// Uses existing kit coefficients plus the R3 core/base command pilot, NOT final R2/R3 matrix.
import assert from 'node:assert/strict';
import { createBattle,nextActor,advanceWave,hit,applyFx,validTargets,resist,kill } from '../src/logic/battle/engine.js';
import { startTurn,act,endTurn } from '../src/logic/battle/turns.js';
import { aiPlan } from '../src/logic/battle/ai.js';
import { CH } from '../src/data/chars.js';
import { atreidesLiveEnabled, atreidesPreviewChoice, atreidesResolved, previewAtreidesAction, atreidesCommandOptions, atreidesCoverCandidate, atreidesSkillLines } from '../src/logic/battle/atreides-preview.js';
import { abFor,skLv,skMult } from '../src/logic/battle/skills.js';
import { setAtreidesCover } from '../src/logic/battle/atreides.js';
const squad=(ids,level)=>ids.map(id=>({id,lvl:50,stars:5,gear:8,sk:Object.fromEntries(['basic','special','ult','passive','leader'].map(k=>[k,Math.min(level,CH[id].z7?.includes(k)?7:6)]))}));
const candidates=['duncan','paul','jessica','gurney','thufir'];
// Use only verified roster IDs below (validated by createBattle).
const H=['baron','feyd','rabban','piter','mohiam'];
// Every ordinary mode shares the same release selection, including enemy-only
// and future-wave participation. Pinned authored events are deliberately excluded.
for(const mode of ['camp','trial','raid','conq','journey']){
 assert.equal(atreidesLiveEnabled({mode},squad(['leto'],1),squad(['feyd'],1)),true);
 assert.equal(atreidesLiveEnabled({mode},squad(['feyd'],1),squad(['leto'],1)),true);
 assert.equal(atreidesLiveEnabled({mode},squad(['baron'],1),squad(['feyd'],1)),false);
 assert.equal(atreidesLiveEnabled({mode,atreidesR3:false},squad(['leto'],1),[]),false);
 assert.equal(atreidesLiveEnabled({mode,waves:[squad(['paul'],1)]},squad(['baron'],1),[]),true);
}
for(const mode of ['story_unlock','baron_legend'])assert.equal(atreidesLiveEnabled({mode},squad(['leto'],1),[]),false);
console.log('ABIL-01D/H live mode selection: 27 checks');
// Exhaustively exercise the pure ability resolver before any long battle cohort.
let resolvedCount=0;
for(const id of ['leto','duncan','paul','jessica','gurney','thufir','muaddib']){
 for(const key of ['basic','special','ult']){
  const def=CH[id], original=def[key];if(!original)continue;
  const before=JSON.stringify(original);
  for(let level=1;level<=(def.z7?.includes(key)?7:6);level++){
   const result=atreidesResolved({atreides:{}},{def,sk:{[key]:level}},key,original);
   assert.ok(result&&result.flatM,id+':'+key+':'+level);
   assert.equal(JSON.stringify(original),before);
   resolvedCount++;
  }
 }
}
console.log('Atreides resolver all active levels:',resolvedCount);
let descriptionCount=0;
for(const id of ['leto','duncan','paul','jessica','gurney','thufir','muaddib']){
 const def=CH[id];
 for(const key of ['basic','special','ult','passive','leader'].filter(k=>def[k]))for(let l=1;l<=(def.z7?.includes(key)?7:6);l++){
  const u={def,sk:{[key]:l}},ab=abFor(u,key),lines=atreidesSkillLines(def,key,l,ab);
  assert.ok(lines.length&&lines.every(x=>typeof x==='string'&&x.length>0&&!/NaN|undefined/.test(x)),id+':'+key+':'+l);
  if(['basic','special','ult'].includes(key)){
    const a=atreidesResolved({atreides:true},u,key,ab);
    if(a.dt)assert.ok(lines[0].includes(String(Math.round(a.m*10000)/100).replace('.',',')+'%'));
    if(a.cd)assert.ok(lines.includes('Перезарядка: '+(a.cd-(l>=7?1:0))+' х.'));
  }
  descriptionCount++;
 }
}
assert.equal(descriptionCount,192);console.log('ABIL-01D/F resolved level descriptions:',descriptionCount);
{
 const B=createBattle(squad(['leto','jessica','gurney'],7),squad(['baron'],7),{seed:31,atreidesR3:true});
 const j=B.units.find(u=>u.def.id==='jessica'),e=B.units.find(u=>u.side==='B');
 B.atreides.sides.A.points=3;startTurn(B,j);j.cd.ult=0;
 const plan=previewAtreidesAction(B,j,'ult',j.def.ult,e.uid,{enhanced:true},{validTargets:()=>[e],skLv:(u,k)=>u.sk[k]});
 assert.equal(plan.kind,'jessicaOrder');assert.equal(plan.enhanced,true);assert.equal(B.atreides.sides.A.points,0);
 endTurn(B,j);
}
// Regression: Voice on a support-only basic used to corrupt ally HP/shield to NaN.
for(const enabled of [false,true]){
 const B=createBattle(squad(['jessica'],7),squad(['baron_legend','feyd'],7),{seed:31,atreidesR3:enabled});
 const baron=B.units.find(u=>u.def.id==='baron_legend'),feyd=B.units.find(u=>u.def.id==='feyd');
 const initial=[feyd.hp,feyd.shield];
 baron.fx.voiced=1;
 assert.equal(startTurn(B,baron).skip,true);
 assert.deepEqual([feyd.hp,feyd.shield],initial,'Voice must not execute a non-damaging basic');
 endTurn(B,baron);
 assert.equal(hit(B,baron,feyd,undefined,undefined),false,'invalid direct hit rejected');
 assert.deepEqual([feyd.hp,feyd.shield],initial);
}
// Manual command inspection and invalid selection: no mutations, no silent fallback spend.
{
 const B=createBattle(squad(['leto','duncan','paul','thufir'],7),squad(['feyd'],7),{seed:12,atreidesR3:true});
 const d=B.units.find(u=>u.def.id==='duncan'),p=B.units.find(u=>u.def.id==='paul'),e=B.units.find(u=>u.side==='B');
 const ops={validTargets,applyFx,hit,resist,abFor,skLv,skMult};startTurn(B,d);
 const side=B.atreides.sides.A;side.points=3;side.stats.initial=3;
 const before=JSON.stringify(B);
 const options=atreidesCommandOptions(B,d,'special',abFor(d,'special'),e.uid,ops);
 assert.ok(options.some(x=>x.allyUid===p.uid&&x.cost===2&&x.affordable));
 assert.equal(JSON.stringify(B),before,'inspection must not change battle state');
 const invalid=previewAtreidesAction(B,d,'special',abFor(d,'special'),e.uid,{manual:true,enhanced:true,cover:true,allyUid:'missing'},ops);
 assert.equal(invalid.enhanced,false);assert.equal(side.points,3);
 d.fx={};d.cd.special=0;act(B,d,'special',null,{manual:true,enhanced:true,cover:true,allyUid:p.uid});endTurn(B,d);
 assert.equal(side.points,1);assert.equal(side.cover.target,p.uid);
 // clear prior taunts so the declared enemy target is legal.
 for(const x of B.units)delete x.fx.taunt;
 B.rng=()=>.99;const hp=p.hp,shield=p.shield;startTurn(B,e);act(B,e,'basic',p.uid);endTurn(B,e);
 assert.equal(p.hp,hp);assert.equal(p.shield,shield);assert.equal(side.cover,null);assert.equal(side.stats.coverTriggered,1);assert.equal(side.points,2);
}
// A real forecast favors a feasible Cover over a needless taunt, not a random weak ally.
{
 const B=createBattle(squad(['leto','duncan','paul','jessica'],1),squad(['feyd'],1),{seed:55,atreidesR3:true});
 const d=B.units.find(u=>u.def.id==='duncan'),p=B.units.find(u=>u.def.id==='paul'),e=B.units.find(u=>u.side==='B');
 startTurn(B,d);d.cd.special=0;d.cd.ult=0;e.tm=990;p.tm=0;e.intent={key:'basic',target:p.uid};
 assert.equal(atreidesCoverCandidate(B,d),p);
 assert.equal(aiPlan(B,d).key,'special');
 assert.equal(atreidesPreviewChoice(B,d,'special').allyUid,p.uid);
 d.fx.taunt=2;assert.equal(atreidesCoverCandidate(B,d),null);delete d.fx.taunt;
 e.fx.fear=1;assert.equal(atreidesCoverCandidate(B,d),null);delete e.fx.fear;
 endTurn(B,d);
}
// Without a faction leader, ordinary Cover remains available, but not enhanced orders.
{
 const B=createBattle(squad(['jessica','duncan','paul'],1),squad(['feyd'],1),{seed:56,atreidesR3:true});
 const d=B.units.find(u=>u.def.id==='duncan'),p=B.units.find(u=>u.def.id==='paul'),e=B.units.find(u=>u.side==='B');
 const ops={validTargets,applyFx,hit,resist,abFor,skLv,skMult};startTurn(B,d);
 const options=atreidesCommandOptions(B,d,'special',abFor(d,'special'),e.uid,ops);
 assert.ok(options.some(x=>x.allyUid===p.uid&&x.cover&&!x.enhanceLegal&&!x.affordable));
 act(B,d,'special',null,{manual:true,enhanced:false,cover:true,allyUid:p.uid});endTurn(B,d);
 assert.equal(B.atreides.sides.A.cover.target,p.uid);assert.equal(B.atreides.sides.A.points,0);
}
// Raid direct bite and multiwave reset preserve finite combat and account the pool.
{
 const B=createBattle(squad(['leto','duncan','paul'],1),[],{seed:17,atreidesR3:true,boss:{tier:0,hp:150000,maxHp:150000}});
 const d=B.units.find(u=>u.def.id==='duncan'),p=B.units.find(u=>u.def.id==='paul'),boss=B.units.find(u=>u.def.boss);
 p.hp=Math.floor(p.maxHp*.8);startTurn(B,d);assert.equal(setAtreidesCover(B,d,p),true);endTurn(B,d);
 B.rng=()=>.99;const hp=p.hp,sh=p.shield;startTurn(B,boss);act(B,boss,'basic',p.uid);endTurn(B,boss);
 assert.equal(p.hp,hp);assert.equal(p.shield,sh);assert.equal(B.atreides.sides.A.stats.coverTriggered,1);
}
{
 const B=createBattle(squad(['leto','duncan','paul'],1),squad(['feyd'],1),{seed:27,atreidesR3:true,waves:[squad(['baron'],1)]});
 const d=B.units.find(u=>u.def.id==='duncan'),p=B.units.find(u=>u.def.id==='paul'),e=B.units.find(u=>u.side==='B');
 startTurn(B,d);setAtreidesCover(B,d,p);kill(B,e,d);endTurn(B,d);assert.ok(B.wavePending);
 assert.ok(advanceWave(B));assert.equal(B.atreides.sides.A.points,0);assert.equal(B.atreides.sides.A.cover,null);assert.ok(!p.fx.atrCover);assert.equal(B.atreides.sides.A.stats.reset,1);assert.equal(B.units.find(x=>x.def.id==='paul'),p);
}
function run(A,seed,enabled,level,opponents=H,opts={}){
 const team=squad(A,level),enemy=squad(opponents,level);if(opts.gl)for(const x of [...team,...enemy])if(CH[x.id].gl)x.gl=true;
 const B=createBattle(team,enemy,{seed,atreidesR3:enabled,desert:!!opts.desert});
 let turns=0;
 while(!B.over&&turns<400){turns++;const u=nextActor(B),s=startTurn(B,u);
  if(!s.skip&&!B.over){const p=aiPlan(B,u);act(B,u,p.key,p.target?.uid,enabled?atreidesPreviewChoice(B,u,p.key,p.target?.uid):undefined);}
  endTurn(B,u);
  for(const x of B.units)for(const stat of ['hp','shield','tm','dmg','spd'])assert.ok(Number.isFinite(x[stat]),'Non-finite '+stat+' '+x.def.id+' seed='+seed+' turn='+turns+' actor='+u.def.id+' action='+B.lastKey);
  if(B.wavePending)advanceWave(B);
  if(B.atreides)for(const x of Object.values(B.atreides.sides)){assert.ok(x.points>=0&&x.points<=x.cap);assert.equal(x.stats.initial+x.stats.earned-x.stats.spent-x.stats.reset,x.points);}
 }
 const stats=B.atreides?.sides.A.stats;
 if(!B.over)console.log('TIMEOUT detail',JSON.stringify({seed,level,enabled,A,opponents,units:B.units.filter(x=>x.alive).map(x=>({id:x.def.id,hp:x.hp,maxHp:x.maxHp,shield:x.shield,fx:x.fx,cd:x.cd,tm:x.tm})),tail:B.log.slice(-12)}));
 return {winner:B.over||'timeout',turns,stats};
}
const aggregate=(rows)=>({n:rows.length,wins:rows.filter(x=>x.winner==='A').length,timeouts:rows.filter(x=>x.winner==='timeout').length,meanTurns:rows.reduce((a,x)=>a+x.turns,0)/rows.length,commands:rows.reduce((a,x)=>a+Object.values(x.stats?.commands||{}).reduce((b,n)=>b+n,0),0),coverPlaced:rows.reduce((a,x)=>a+(x.stats?.coverPlaced||0),0),coverTriggered:rows.reduce((a,x)=>a+(x.stats?.coverTriggered||0),0),causes:rows.reduce((a,x)=>{for(const [k,n] of Object.entries(x.stats?.causes||{}))a[k]=(a[k]||0)+n;return a;},{})});
const reports=[];
for(const leader of ['leto','muaddib'])for(const level of [1,5,6,7]){
 const old=[],pilot=[];
 for(let omit=0;omit<candidates.length;omit++)for(let seed=1;seed<=20;seed++){const team=[leader,...candidates.filter((_,i)=>i!==omit)];old.push(run(team,seed,false,level));pilot.push(run(team,seed,true,level));}
 assert.deepEqual(run([leader,...candidates.slice(0,4)],42,true,level),run([leader,...candidates.slice(0,4)],42,true,level));
 reports.push({leader,level,baseline:aggregate(old),pilot:aggregate(pilot)});
}
console.log('ABIL-01D/B numeric kit pilot (not final balance):',JSON.stringify(reports,null,2));
assert.ok(reports.every(x=>x.pilot.commands>0),'pilot must exercise enhanced commands in every cohort');
assert.ok(reports.every(x=>x.pilot.timeouts===0&&x.baseline.timeouts===0),'unexpected 400-turn limit; inspect printed cohort');

const hard=[];
for(const leader of ['leto','muaddib']){const team=[leader,'duncan','paul','jessica','gurney'];const opponent=['baron_legend','baron','feyd','rabban','piter'];for(const level of [5,7]){const rows=Array.from({length:40},(_,i)=>run(team,101+i,true,level,opponent));hard.push({leader,level,...aggregate(rows)});}}
console.log('ABIL-01D/B legendary opponent:',JSON.stringify(hard));
assert.ok(hard.every(x=>x.timeouts===0));

const factionChecks=[];
for(const [name,team] of [['fremen',['muaddib','stilgar','chani','kynes','fedaykin']],['mixed',['muaddib','duncan','chani','kynes','gurney']],['mirror',['muaddib','duncan','paul','jessica','thufir']]]){
 const opponent=name==='mirror'?team:['baron_legend','baron','feyd','rabban','piter'];
 const rows=Array.from({length:30},(_,i)=>run(team,201+i,true,7,opponent,{gl:true,desert:true}));
 factionChecks.push({name,...aggregate(rows)});
}
console.log('ABIL-01D/C GL faction cohorts:',JSON.stringify(factionChecks));
assert.ok(factionChecks.every(x=>x.timeouts===0&&x.commands>0));
