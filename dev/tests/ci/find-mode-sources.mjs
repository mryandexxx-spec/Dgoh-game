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
assert.equal(source('resource','wol').filter(r=>r.kind==='raid').length,4);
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
// Exact current-week Conquest rows, using production map/offer logic.
run('S.conq={...cqFresh(cqWeek()),diff:"normal",pick:null,open:4,en:100};');
const C0=run('JSON.stringify(S)'), memo0=run('JSON.stringify(CQ_MEMO)');
const allNodes=json('Array.from({length:5},(_,i)=>cqLayout(i,S.conq)).flat()');
const battles=allNodes.filter(a=>a.fight);
const solRows=source('resource','sol').filter(r=>r.id.startsWith('conq:node:'));
assert.equal(solRows.length,battles.length);
for(const a of battles){
  const row=solRows.find(r=>r.nodeKey===a.key);
  assert.equal(row.quantity,Math.round((1500+a.lvl*40)*2));
  assert.equal(row.available,a.L===0);
}
const robot=source('shard','robot').filter(r=>r.id.startsWith('conq:node:'));
assert.equal(robot.length,battles.filter(a=>a.s===4).length);
assert.ok(robot.every(r=>r.chance===.25&&r.quantity===2));
// Slots 0/1 are always consumables; the three other lots rotate by week/node.
// Verify the complete actual reward assortment, not an assumed slot index.
const caches=allNodes.filter(a=>a.type==='cache');
assert.ok(caches.length);
let sample=null, checked=0;
for(const node of caches){
  const offers=json('cqGoods('+JSON.stringify(node.key)+',S.conq)');
  for(const [index,offer] of offers.entries()){
    if(!offer.rw)continue;
    for(const [kind,qty,hero] of offer.rw){
      const targetKind=kind==='shard'?'shard':'resource', targetId=kind==='shard'?hero:kind;
      const row=source(targetKind,targetId).find(r=>r.nodeKey===node.key&&r.offerIndex===index);
      assert.ok(row,'missing actual cache offer '+node.key+':'+index);
      assert.equal(row.quantity,qty);
      assert.equal(row.price,offer.cost[1]);
      assert.equal(row.currency,offer.cost[0]);
      assert.equal(row.available,false);
      checked++;
      if(!sample)sample={node,index,targetKind,targetId,currency:offer.cost[0]};
    }
  }
}
assert.ok(checked>0&&sample);
assert.equal(run('JSON.stringify(S)'),C0);
assert.equal(run('JSON.stringify(CQ_MEMO)'),memo0);
g.ctx.__cacheKey=sample.node.key;g.ctx.__cacheIndex=sample.index;
run('S.conq.done[__cacheKey]=1; S.cry=1000000; S.solari=1000000');
const selectedOffer=()=>source(sample.targetKind,sample.targetId).find(r=>r.nodeKey===sample.node.key&&r.offerIndex===sample.index);
assert.equal(selectedOffer().available,true);
run('S.conq.buy[__cacheKey]=[__cacheIndex]');
assert.equal(selectedOffer().reason,'sold');
const first=battles.find(a=>a.L===0);
g.ctx.__firstKey=first.key;
run('S.conq.done[__firstKey]=3');
assert.equal(source('resource','sol').find(r=>r.nodeKey===first.key&&r.id.startsWith('conq:node:')).reason,'claimed');
run('Math.random=__modeRandom; delete globalThis.__modeRandom');
// Same map and offer sequence with and without the snapshot input.
for(let i=0;i<5;i++)assert.deepEqual(json('cqLayout('+i+',S.conq)'),json('cqLayout('+i+')'));
assert.deepEqual(json('cqGoods(__cacheKey,S.conq)'),json('cqGoods(__cacheKey)'));
for(const a of allNodes){g.ctx.__node=a;assert.equal(run('cqOpen(__node,S.conq)'),run('cqOpen(__node)'));}
console.log('FIND-C2c PASS: exact current-week '+battles.length+' battles, caches, sold/claimed status, deterministic map parity, no save or memo mutation');
function click(value){const button={tagName:'BUTTON',dataset:{fbuy:value}};const event={target:{closest:s=>s==='button, [data-fxu], .unit.tgt, .detail'?button:null},preventDefault(){},stopPropagation(){},stopImmediatePropagation(){}};for(const f of listeners.click||[])f(event);}
assert.ok(listeners.click?.length,'real delegated click listener');
for(const invalid of ['frag:pad8:fake:1','frag:pad3:core:1','frag:pad8:core:extra:1','frag:pad8:core:0']){
  const old=run('JSON.stringify(S)');click(invalid);assert.equal(run('JSON.stringify(S)'),old,invalid);
}
console.log('FIND-C2b PASS: trials, raids, daily, calendar, journeys, story, recycler, regen/refill, conversion, conquest; invalid fragment purchase rejected; read-only save/RNG');
