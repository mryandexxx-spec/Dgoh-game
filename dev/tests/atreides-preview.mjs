// ABIL-01D/A real engine experimental cohort. Run with node; no assets or browser needed.
// Uses existing kit coefficients plus the R3 core/base command pilot, NOT final R2/R3 matrix.
import assert from 'node:assert/strict';
import { createBattle,nextActor,advanceWave } from '../src/logic/battle/engine.js';
import { startTurn,act,endTurn } from '../src/logic/battle/turns.js';
import { aiPlan } from '../src/logic/battle/ai.js';
import { atreidesPreviewChoice } from '../src/logic/battle/atreides-preview.js';
const squad=(ids,level)=>ids.map(id=>({id,lvl:50,stars:5,gear:8,sk:{basic:level,special:level,ult:level,passive:level,leader:level}}));
const candidates=['duncan','paul','jessica','gurney','thufir'];
// Use only verified roster IDs below (validated by createBattle).
const H=['baron','feyd','rabban','piter','mohiam'];
function run(A,seed,enabled,level){
 const B=createBattle(squad(A,level),squad(H,level),{seed,atreidesR3:enabled});
 let turns=0;
 while(!B.over&&turns<400){turns++;const u=nextActor(B),s=startTurn(B,u);
  if(!s.skip&&!B.over){const p=aiPlan(B,u);act(B,u,p.key,p.target?.uid,enabled?atreidesPreviewChoice(B,u,p.key,p.target?.uid):undefined);}
  endTurn(B,u);
  if(B.wavePending)advanceWave(B);
  if(B.atreides)for(const x of Object.values(B.atreides.sides)){assert.ok(x.points>=0&&x.points<=x.cap);assert.equal(x.stats.initial+x.stats.earned-x.stats.spent-x.stats.reset,x.points);}
 }
 const stats=B.atreides?.sides.A.stats;
 return {winner:B.over||'timeout',turns,stats};
}
const aggregate=(rows)=>({n:rows.length,wins:rows.filter(x=>x.winner==='A').length,timeouts:rows.filter(x=>x.winner==='timeout').length,meanTurns:rows.reduce((a,x)=>a+x.turns,0)/rows.length,commands:rows.reduce((a,x)=>a+Object.values(x.stats?.commands||{}).reduce((b,n)=>b+n,0),0),causes:rows.reduce((a,x)=>{for(const [k,n] of Object.entries(x.stats?.causes||{}))a[k]=(a[k]||0)+n;return a;},{})});
const reports=[];
for(const leader of ['leto','muaddib'])for(const level of [1,5,6]){
 const old=[],pilot=[];
 for(let omit=0;omit<candidates.length;omit++)for(let seed=1;seed<=20;seed++){const team=[leader,...candidates.filter((_,i)=>i!==omit)];old.push(run(team,seed,false,level));pilot.push(run(team,seed,true,level));}
 assert.deepEqual(run([leader,...candidates.slice(0,4)],42,true,level),run([leader,...candidates.slice(0,4)],42,true,level));
 reports.push({leader,level,baseline:aggregate(old),pilot:aggregate(pilot)});
}
console.log('ABIL-01D/A actual battle pilot (not final balance):',JSON.stringify(reports,null,2));
assert.ok(reports.every(x=>x.pilot.commands>0),'pilot must exercise enhanced commands in every cohort');
assert.ok(reports.every(x=>x.pilot.timeouts===0&&x.baseline.timeouts===0),'unexpected 400-turn limit; inspect printed cohort');
