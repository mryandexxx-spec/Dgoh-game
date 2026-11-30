// FIND-C2a: actual bundled tables, state purity, no RNG, no truncation.
import assert from 'node:assert/strict';
import { loadGame } from '../lib/load.mjs';
const g=loadGame(process.argv[2]||'dist/pwa/index.html');
const run=s=>g.run(s), json=s=>JSON.parse(run('JSON.stringify('+s+')'));
run('set_S(newSave())');
const before=run('JSON.stringify(S)'), storage=[...g.store.entries()];
run('globalThis.__findRandom=Math.random; Math.random=()=>{throw Error("FIND query consumed RNG")};');
const refs=json("Object.values(ITEMS).flatMap(it=>[['gear',it.id],...((recipeFor(it.id).parts||[]).length?recipeFor(it.id).parts.map(p=>['fragment',p.materials[0].id]):[['fragment',it.id]])])");
for(const [kind,id] of refs){
  const found=json('findLiveSources('+JSON.stringify(kind)+','+JSON.stringify(id)+')');
  const expected=json('gearSources('+JSON.stringify(id)+','+JSON.stringify(kind==='gear'?'complete':'fragment')+')');
  assert.deepEqual(found.filter(x=>x.kind==='mission').map(x=>[x.nodeId,x.chance]).sort((a,b)=>a[0]-b[0]),expected.filter(x=>x.type==='mission').map(x=>[x.id,x.chance]).sort((a,b)=>a[0]-b[0]),id);
  assert.equal(found.filter(x=>x.kind==='shop').length,expected.filter(x=>x.type==='sietch').length,id);
  assert.equal(found.filter(x=>x.kind==='raid').length,expected.filter(x=>x.type==='raid').length,id);
}
assert.deepEqual(json("findLiveSources('fragment','frag:pad8:fake')"),[]);
assert.deepEqual(json("findLiveSources('fragment','pad8')"),[]);
const shards=json("Object.keys(CH)");
for(const id of shards){
  const rows=json("findLiveSources('shard',"+JSON.stringify(id)+")");
  const expected=json("NODES.map((n,i)=>n.drops.includes("+JSON.stringify(id)+")?i:-1).filter(i=>i>=0)");
  assert.deepEqual(rows.filter(x=>x.kind==='mission').map(x=>x.nodeId).sort((a,b)=>a-b),expected,id);
  for(const r of rows.filter(x=>x.kind==='mission')){
    const n=json('NODES['+r.nodeId+']'), ch=n.camp==='C';
    const p=n.drops[0]===n.drops[1]?(ch?.72:.65):n.drops[0]===id?(ch?.6:.5):(ch?.234:.24);
    assert.ok(Math.abs(r.chance-p)<1e-10,id+' chance');
  }
}
assert.equal(json("findLiveSources('resource','sol')").filter(r=>r.kind==='mission').length,210);
assert.equal(json("findLiveSources('resource','rid')").filter(r=>r.kind==='mission').length,70);
const shop=json("Object.keys(SHOPS).flatMap(m=>shopItems(m).map(o=>({...o,market:m,left:shopLeft(o),balance:getRes(o.cur)})))");
for(const o of shop){
  const r=json('findLiveSources('+JSON.stringify(o.kind==='sh'?'shard':'resource')+','+JSON.stringify(o.kind==='sh'?o.id:o.kind)+')').find(x=>x.offerKey===o.key);
  assert.ok(r,o.key);assert.equal(r.price,o.price);assert.equal(r.quantity,o.qty);assert.equal(r.left,o.left);assert.equal(r.balance,o.balance);
}
assert.equal(run('JSON.stringify(S)'),before);assert.deepEqual([...g.store.entries()],storage);
run('Math.random=__findRandom; delete globalThis.__findRandom; S.cleared[0]=3; S.water=120');
let row=json("findLiveSources('resource','sol')").find(r=>r.nodeId===0);
assert.equal(row.maxSim,20);assert.equal(row.available,true);assert.equal(row.canSim,true);
run('S.water=0');
row=json("findLiveSources('resource','sol')").find(r=>r.nodeId===0);
assert.equal(row.maxSim,0);assert.equal(row.reason,'funds');
assert.equal(json("findLiveSources('resource','sol')").find(r=>r.nodeId===2).reason,'locked');
console.log('FIND-C2a PASS: '+refs.length+' equipment targets, '+shards.length+' hero targets, 210 missions and '+shop.length+' real market lots; save and RNG unchanged');
