// FIND-C2b: compiled mode sources, read-only day/week projections and writer guard.
import assert from 'node:assert/strict';
import { loadGame } from '../lib/load.mjs';
const listeners={};
const g=loadGame(process.argv[2]||'dist/pwa/index.html',{onDocumentListener:(type,fn)=>(listeners[type]??=[]).push(fn)});
const run=s=>g.run(s),json=s=>JSON.parse(run('JSON.stringify('+s+')'));
const source=(kind,id)=>json('findLiveSources('+JSON.stringify(kind)+','+JSON.stringify(id)+')');
// A fresh pre-meta save is a supported read-only query input.
run('set_S(newSave())');
const rawFresh=run('JSON.stringify(S)');
assert.equal(source('resource','folio').filter(r=>r.kind==='trial'&&r.trialId==='folio').length,6);
assert.equal(run('JSON.stringify(S)'),rawFresh);
run('metaFill(S); S.acc.lvl=55; S.teeth=1000; S.cry=500;');
const before=run('JSON.stringify(S)'), disk=[...g.store.entries()];
run('globalThis.__modeRandom=Math.random; Math.random=()=>{throw Error("FIND mode RNG")};');
const folio=source('resource','folio');
assert.equal(folio.filter(r=>r.kind==='trial'&&r.trialId==='folio').length,6);
assert.equal(folio.filter(r=>r.kind==='daily').length,2);
assert.ok(folio.some(r=>r.kind==='calendar'));
assert.ok(folio.some(r=>r.kind==='conquest'));
assert.equal(source('resource','wol').filter(r=>r.kind==='raid').length,2);
assert.equal(source('resource','water').filter(r=>r.kind==='regen').length,1);
assert.ok(source('resource','candle').some(r=>r.kind==='refill'&&r.quantity===100));
assert.ok(source('resource','null_cell').some(r=>r.kind==='recycler'));
assert.ok(source('resource','wring').some(r=>r.kind==='conversion'&&r.quantity===10));
assert.equal(source('shard','muaddib').filter(r=>r.kind==='journey').length,5);
assert.equal(source('shard','baron_legend').filter(r=>r.kind==='journey').length,5);
assert.equal(source('shard','margot').filter(r=>r.kind==='event').length,4);
assert.ok(source('fragment','pad3').some(r=>r.kind==='trial'&&r.random));
assert.deepEqual(source('fragment','frag:pad8:fake'),[]);
assert.deepEqual(source('fragment','pad8'),[]);
assert.equal(run('JSON.stringify(S)'),before);assert.deepEqual([...g.store.entries()],disk);
run('S.daily={d:todayKey(),c:{camp:8},got:{},chest:false}; S.conq={v:2,v3:1,wk:cqWeek(),diff:"normal",stars:320,pts:0,tk:{c6:1},disks:[]};');
assert.equal(source('resource','folio').find(r=>r.id==='daily:camp').available,true);
assert.equal(source('resource','wol').find(r=>r.id==='conq:normal:c6').reason,'claimed');
assert.equal(source('resource','seal').find(r=>r.id==='conq:normal:c5').quantity??source('resource','seal').find(r=>r.id==='conq:normal:c5').minQty,2);
const fresh=run('JSON.stringify(S)');
run('S.trials={folio:{0:3}}; S.trialRuns={d:todayKey(),n:{folio:2}}');
const trial=source('resource','folio').find(r=>r.id==='trial:folio:0');
assert.equal(trial.stars,3); assert.equal(trial.maxSim,1);
run('S.trialRuns={d:todayKey(),n:{folio:3}}');
assert.equal(source('resource','folio').find(r=>r.id==='trial:folio:0').reason,'limit');
g.ctx.__findFresh=JSON.parse(fresh);run('set_S(__findFresh)');
source('resource','med');source('resource','water');source('resource','seal');
assert.equal(run('JSON.stringify(S)'),fresh);
run('Math.random=__modeRandom; delete globalThis.__modeRandom');
function click(value){const button={tagName:'BUTTON',dataset:{fbuy:value}};const event={target:{closest:s=>s==='button, [data-fxu], .unit.tgt, .detail'?button:null},preventDefault(){},stopPropagation(){},stopImmediatePropagation(){}};for(const f of listeners.click||[])f(event);}
assert.ok(listeners.click?.length,'real delegated click listener');
for(const invalid of ['frag:pad8:fake:1','frag:pad3:core:1','frag:pad8:core:extra:1','frag:pad8:core:0']){
  const old=run('JSON.stringify(S)');click(invalid);assert.equal(run('JSON.stringify(S)'),old,invalid);
}
console.log('FIND-C2b PASS: trials, raids, daily, calendar, journeys, story, recycler, regen/refill, conversion, conquest; invalid fragment purchase rejected; read-only save/RNG');
