// ABIL-01D/A real engine experimental cohort. Run with node; no assets or browser needed.
// Uses existing kit coefficients plus the R3 core/base command pilot, NOT final R2/R3 matrix.
import assert from 'node:assert/strict';
import { createBattle,nextActor,advanceWave,hit } from '../src/logic/battle/engine.js';
import { startTurn,act,endTurn } from '../src/logic/battle/turns.js';
import { aiPlan } from '../src/logic/battle/ai.js';
import { CH } from '../src/data/chars.js';
import { atreidesPreviewChoice, atreidesResolved, previewAtreidesAction } from '../src/logic/battle/atreides-preview.js';
const squad=(ids,level)=>ids.map(id=>({id,lvl:50,stars:5,gear:8,sk:Object.fromEntries(['basic','special','ult','passive','leader'].map(k=>[k,Math.min(level,CH[id].z7?.includes(k)?7:6)]))}));
const candidates=['duncan','paul','jessica','gurney','thufir'];
// Use only verified roster IDs below (validated by createBattle).
const H=['baron','feyd','rabban','piter','mohiam'];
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
const aggregate=(rows)=>({n:rows.length,wins:rows.filter(x=>x.winner==='A').length,timeouts:rows.filter(x=>x.winner==='timeout').length,meanTurns:rows.reduce((a,x)=>a+x.turns,0)/rows.length,commands:rows.reduce((a,x)=>a+Object.values(x.stats?.commands||{}).reduce((b,n)=>b+n,0),0),causes:rows.reduce((a,x)=>{for(const [k,n] of Object.entries(x.stats?.causes||{}))a[k]=(a[k]||0)+n;return a;},{})});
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
