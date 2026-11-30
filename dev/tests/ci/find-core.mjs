import assert from 'node:assert/strict';
import { resourceRef, resourceKey, resolveSources, gearSourceProvider, gearRequirementView } from '../../src/logic/find-core.js';

assert.throws(()=>resourceRef('bio','a'));
assert.throws(()=>resourceRef('gear',''));
assert.notEqual(resourceKey(resourceRef('gear','x')),resourceKey(resourceRef('fragment','x')));
const nodes=Array.from({length:12},(_,i)=>({type:'mission',id:i,chance:.18,energy:'water',reward:'fragment'}));
const gear=gearSourceProvider({gearSources:(id,type)=>type==='complete'?[]:[...nodes,{type:'sietch',currency:'teeth',price:20,qty:1},{type:'raid',tier:0,random:true}],
  mission:i=>({available:i%2===0,cost:6})});
const rows=resolveSources(resourceRef('fragment','frag:pad8:lens'),[gear],{});
assert.equal(rows.length,14);
assert.deepEqual(rows.slice(0,6).map(x=>x.nodeId),[0,2,4,6,8,10]);
assert.equal(rows.find(x=>x.kind==='shop').chance,1);
assert.equal(rows.find(x=>x.kind==='raid').chance,undefined);
assert.equal(resolveSources(resourceRef('gear','pad8'),[gear],{}).length,0);
assert.throws(()=>resolveSources(resourceRef('fragment','x'),[gear,gear],{}),/Duplicate/);
assert.deepEqual(resolveSources(resourceRef('shard','thufir'),[gear],{}),[]);

const recipe={name:'pad8',parts:[
  {id:'part:pad8:core',name:'core',materials:[{id:'frag:pad8:core',count:5}]},
  {id:'part:pad8:lens',name:'lens',materials:[{id:'frag:pad8:lens',count:5}]}
]};
const snap=Object.freeze({inventory:Object.freeze({pad8:3,'frag:pad8:core':2}),parts:Object.freeze({}),currencies:Object.freeze({sol:10000,pl:10}),owned:Object.freeze({})});
const requirements=()=>({recipe,complete:false,ready:false,currencies:{sol:4960,pl:5},missing:[{kind:'fragment',id:'frag:pad8:lens',have:0,need:5}]});
const state=gearRequirementView('pad8',snap,requirements);
assert.deepEqual(state.components.map(x=>[x.have,x.missing]),[[5,0],[0,5]]);
assert.equal(state.target.id,'frag:pad8:lens');
assert.equal(state.action,'blocked');
assert.deepEqual(state.cost,{sol:4960,pl:5});
assert.equal(gearRequirementView('pad8',snap,()=>({...requirements(),complete:true})).action,'equip');
assert.deepEqual(gearRequirementView('pad8',snap,()=>({...requirements(),complete:true})).cost,{sol:0,pl:0});
assert.equal(gearRequirementView('pad8',{...snap,equipped:true},requirements).action,'equipped');
assert.equal(gearRequirementView('pad8',snap,()=>({...requirements(),missing:[],ready:true})).action,'craft');
assert.equal(gearRequirementView('pad8',snap,()=>({...requirements(),missing:[{kind:'currency',id:'sol',have:0,need:4960}]})).target.kind,'resource');
assert.equal(gearRequirementView('invalid',snap,()=>null),null);
console.log('FIND-C1 source contract PASS');
