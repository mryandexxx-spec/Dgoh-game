// FIND-C1: pure read-only query contract. No DOM, save writer, RNG or action execution.
const KINDS = new Set(['gear','fragment','shard','resource','part']);
function resourceRef(kind, id) {
  if (!KINDS.has(kind) || typeof id !== 'string' || !id.trim() || id !== id.trim())
    throw new TypeError('Invalid resource reference');
  return Object.freeze({kind,id});
}
const resourceKey = ref => JSON.stringify([ref.kind,ref.id]);
function resolveSources(ref, providers, snapshot) {
  const target = resourceRef(ref.kind,ref.id), seen = new Set(), rows = [];
  for (const provider of providers) {
    for (const row of provider(target,snapshot)) {
      if (!row || typeof row.id !== 'string' || !row.id || !row.kind)
        throw new TypeError('Invalid source descriptor');
      if (seen.has(row.id)) throw new Error('Duplicate source ID: '+row.id);
      seen.add(row.id);
      rows.push({...row});
    }
  }
  // Keep locked and unaffordable sources. Never truncate results or
  // compare prices across currencies. Preserve provider order within status.
  const rank = row => row.available === true ? 0 : row.available === false ? 2 : 1;
  return rows.sort((a,b)=>rank(a)-rank(b));
}
function gearSourceProvider({gearSources,mission}) {
  return (ref,snapshot) => {
    if (ref.kind !== 'gear' && ref.kind !== 'fragment') return [];
    return gearSources(ref.id,ref.kind === 'gear'?'complete':'fragment').map(src=>{
      if (src.type === 'mission') {
        const m = mission(src.id,snapshot);
        return {id:'mission:'+src.id,kind:'mission',nodeId:src.id,energy:src.energy,
          chance:src.chance,reward:src.reward,quantity:1,...m};
      }
      if (src.type === 'sietch') return {id:'sietch:'+ref.id,kind:'shop',
        currency:src.currency,price:src.price,quantity:src.qty,chance:1};
      if (src.type === 'raid') return {id:'raid:'+src.tier,kind:'raid',tier:src.tier,
        random:true};
      throw new Error('Unsupported GE1 source: '+src.type);
    });
  };
}
const amount = (bag,key) => Math.max(0,Number(bag?.[key]||0));
// The authoritative crafting calculation controls readiness and total cost.
// Use its missing rows to display the exact allocation of legacy stock.
function gearRequirementView(id,snapshot,craftRequirements) {
  const {inventory={},parts={},currencies={},owned={},equipped=false} = snapshot;
  const calc = craftRequirements(id,inventory,parts,currencies,owned);
  if (!calc) return null;
  const components = (calc.recipe.parts || []).map(part=>{
    const f=part.materials[0], built=amount(parts,part.id)>0;
    const miss=calc.missing.find(x=>x.kind==='fragment'&&x.id===f.id);
    return {id:part.id,name:part.name,target:resourceRef('fragment',f.id),
      need:f.count,have:built?null:miss?miss.have:f.count,built,
      missing:built||!miss?0:miss.need-miss.have};
  });
  if (!calc.recipe.parts) {
    const f=calc.recipe.materials[0], miss=calc.missing.find(x=>x.kind==='fragment'&&x.id===f.id);
    components.push({id:f.id,name:calc.recipe.name,target:resourceRef('fragment',f.id),
      need:f.count,have:miss?miss.have:f.count,built:false,missing:miss?miss.need-miss.have:0});
  }
  const action=equipped?'equipped':calc.complete?'equip':calc.ready?'craft': 'blocked';
  const missing=equipped||calc.complete?[]:calc.missing.map(x=>({...x}));
  const first=missing.find(x=>x.kind==='fragment')||missing[0];
  return {id,action,components,missing,cost:equipped||calc.complete?{sol:0,pl:0}:{...calc.currencies},
    target:first?resourceRef(first.kind==='fragment'?'fragment':'resource',first.id):resourceRef('gear',id)};
}
// FIND-D1: single sequential plan on detached copies. A resource spent
// on an earlier slot cannot make a later one appear independently affordable.
function gearSetPlan(ids, equipped, snapshot, craftAndEquip) {
  const inventory={...snapshot.inventory}, parts={...snapshot.parts},
    currencies={...snapshot.currencies}, owned={...snapshot.owned}, slots=[];
  const eq=[...equipped];
  for(let k=0;k<ids.length;k++){
    if(eq[k])continue;
    const result=craftAndEquip(ids[k],inventory,parts,currencies,owned);
    if(result.ok){eq[k]=true;slots.push(k);}
  }
  return {slots,equipped:eq,inventory,parts,currencies,owned};
}
export { resourceRef, resourceKey, resolveSources, gearSourceProvider, gearRequirementView, gearSetPlan };
