// Read-only seeded balance study; not a change to runtime gates/rewards.
import assert from 'node:assert/strict';
import { loadGame } from '../lib/load.mjs';
const g=loadGame(process.argv[2]||'dist/pwa/index.html');
const get=n=>g.get(n);
const {muaddib:M}=get('JREQ'), {muaddib:J}=get('JOURNEYS');
const B=get('BARON_BH9_ENCOUNTERS'), BR=Object.fromEntries(B.requirements.map(r=>[r.id,r.relic]));
const CH=get('CH'), skMax=get('skMax'), relicAt=get('RELIC_AT'), costs=get('MEM_COSTS');
const createBattle=get('createBattle'), nextActor=get('nextActor'), startTurn=get('startTurn'), act=get('act'), endTurn=get('endTurn'), aiPlan=get('aiPlan'), advanceWave=get('advanceWave'), enabled=get('atreidesLiveEnabled');
const caps=[2,3,4,5,7], seeds=48, seedBase=1000;
const profiles={muaddib:['mild','mild','medium','medium','mild'],baron:['medium','strong','strong','medium','strong']};
const tuningValues={mild:[5,1,.9],medium:[10,2,.8],strong:[15,3,.7]};
const sums=req=>Object.values(req).reduce((out,level)=>{for(let i=1;i<=level;i++)for(const [k,v] of Object.entries(costs[i]))out[k]=(out[k]||0)+v;return out;},{});
console.log('LEGEND_COSTS '+JSON.stringify({muaddib:sums(M),baron:sums(BR)}));
const baseTeams=[['leto','paul','duncan','jessica','gurney'],['stilgar','chani','kynes','paul','jessica']];
const progress=(id,req,i,full,lvl,skill)=>({id,lvl,stars:7,gear:13,eq:Array(6).fill(true),relic:full?req[id]:Math.min(req[id],caps[i]),sk:Object.fromEntries(['basic','special','ult','passive','leader'].map(k=>[k,Math.min(skill,skMax(CH[id],k))]))});
const results=[];
for(const [key,req,teamCount] of [['muaddib',M,2],['baron',BR,1]])for(let i=0;i<5;i++)for(let team=0;team<teamCount;team++){
  const ids=key==='muaddib'?baseTeams[team].slice(0,i>=3?4:5):B.stages[i].allies;
  const minLevel=relicAt[i===4?Math.max(...Object.values(req)):Math.max(...ids.map(id=>Math.min(req[id],caps[i])))];
  const tuning=profiles[key][i], [dl,dr,pow]=tuningValues[tuning];
  for(const [profile,full,lvl,skill] of [['candidate-floor',i===4,minLevel,4],['candidate-recommended',i===4,Math.min(85,key==='baron'&&i===2?80:minLevel+5),5],['candidate-85',i===4,85,5]]){
    const squad=ids.map(id=>progress(id,req,i,full,lvl,skill));
    if(key==='muaddib'&&i>=3)squad.push({id:'muaddib',lvl:85,stars:7,gear:13,relic:i===3?5:6,gl:false});
    const original=key==='muaddib'?[get('jFoes')('muaddib',i)]:get('baronBH9EnemyProgress')(i);
    const waves=original.map((w,wi)=>w.map(p=>({...p,lvl:Math.max(70,p.lvl-dl),relic:Math.max(0,p.relic-dr),pow:key==='baron'&&i===3?[.82,.83][wi]:Math.max(.8,+(p.pow*pow).toFixed(3))})));
    // Baron IV final .83 <= V final .833; preserve monotonic final-wave power.
    assert.ok(waves?.length);
    const mode=key==='muaddib'?'journey':'baron_legend';
    const desert=key==='muaddib'?!!J.tiers[i].desert:false; // match current battle adapters
    const atreidesR3=enabled({mode},squad,waves[0]);
    const winners={A:0,B:0,timeout:0,other:0}, turns=[];
    for(let seed=seedBase+1;seed<=seedBase+seeds;seed++){
      const battle=createBattle(structuredClone(squad),structuredClone(waves[0]),{seed,desert,waves:structuredClone(waves.slice(1)),atreidesR3});
      let n=0;
      while(!battle.over&&n<1500){
        if(battle.wavePending){assert.ok(advanceWave(battle));continue;}
        const u=nextActor(battle);assert.ok(u,'expected actor');n++;
        const rr=startTurn(battle,u);
        if(battle.over)break;
        if(!rr.skip){const p=aiPlan(battle,u);act(battle,u,p.key,p.target?.uid);}
        endTurn(battle,u);battle.events.length=0;
      }
      const result=battle.over||'timeout';winners[Object.hasOwn(winners,result)?result:'other']++;turns.push(n);
    }
    turns.sort((a,b)=>a-b);
    const row={key,stage:i+1,team:team+1,profile,tuning,lvl,skill,enemyProfiles:waves.map(w=>({lvl:w[0].lvl,relic:w[0].relic,pow:w[0].pow})),atreidesR3,ids,relic:squad.map(x=>x.relic),winners,p50Turns:turns[Math.floor(turns.length/2)],p90Turns:turns[Math.ceil(turns.length*.9)-1]};
    console.log('LEGEND_BALANCE '+JSON.stringify(row));results.push(row);
  }
}
assert.equal(results.length,45);
assert.equal(results.reduce((n,r)=>n+Object.values(r.winners).reduce((a,b)=>a+b,0),0),45*seeds);
console.log('LEGEND_STUDY_COMPLETE '+JSON.stringify({samples:45*seeds,scenarios:45,seeds,seedBase}));
