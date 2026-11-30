// FIND-C2a: read-only actual table projection; no random rolls, UI or save writes.
import { resourceRef, resourceKey, resolveSources, gearSourceProvider } from './find-core.js';

function findMissionDrops(i,d) {
  const n=d.nodes[i], ch=n.camp==='C', first=d.campRewardBase(i,1), three=d.campRewardBase(i,3);
  const entries=[];
  const add=(kind,id,minQty,maxQty,chance=1,extra={})=>entries.push({target:resourceRef(kind,id),minQty,maxQty,chance,...extra});
  for(const id of ['sol','pl','folio'])add('resource',id,first[id],three[id]);
  add('resource','cry',d.cryWin,d.cryWin);
  const seal=d.campSealChance(n);
  if(seal>0)add('resource','seal',1,1,seal);
  const [lo,hi]=d.campRidRange(n);
  if(hi>0)add('resource','rid',lo,hi);
  const rule=d.campShardRule(ch);
  if(n.drops[0]===n.drops[1]){
    add('shard',n.drops[0],1,2,1-rule.zero+rule.zero*rule.secondary);
  }else{
    add('shard',n.drops[0],1,2,1-rule.zero);
    add('shard',n.drops[1],1,1,rule.oneEnd*rule.secondary);
  }
  const signal=d.campSignalRule(n);
  if(signal)add('resource',signal[0],1,1,signal[1].chance,{pityAfter:Math.ceil(2/signal[1].chance)});
  for(const id of d.nodeItems[i])add('fragment',id,1,1,d.nodeChance(i));
  for(const id of d.completeNodeItems[i])add('gear',id,1,1,d.completeRate[d.items[id].t]);
  return entries;
}
function findTableProviders(d) {
  function mission(i,s) {
    const n=d.nodes[i], open=d.nodeOpen(i), stars=s.cleared[i]||0, energy=d.nodeEn(i), cost=d.nodeCost(i);
    const balance=s.balance(energy), canSim=stars===3;
    return {title:d.nodeTitle(i),camp:n.camp,scene:d.nodeScenes?.[i]||n.scene,energy,cost,stars,open,canSim,
      available:open&&balance>=cost,maxSim:canSim?Math.min(50,Math.max(0,Math.floor(balance/cost))):0,
      reason:!open?'locked':balance<cost?'funds':null,
      drops:findMissionDrops(i,d)};
  }
  const ge=gearSourceProvider({gearSources:d.gearSources,mission});
  const validGear=ref=>{
    if(ref.kind==='gear')return !!d.items[ref.id];
    const id=ref.id.startsWith('frag:')?ref.id.split(':')[1]:ref.id;
    const recipe=d.recipeFor(id);
    return !!recipe&&(recipe.parts?recipe.parts.some(p=>p.materials[0].id===ref.id):recipe.materials[0].id===ref.id);
  };
  const gear=(ref,s)=>{
    if(!['gear','fragment'].includes(ref.kind)||!validGear(ref))return [];
    return ge(ref,s).map(row=>{
      if(row.kind==='shop'){
        const balance=s.balance(row.currency);
        return {...row,market:'sietch',route:'fbuy',fragmentId:ref.id,balance,
          available:balance>=row.price,reason:balance<row.price?'funds':null,
          maxPurchase:Math.max(0,Math.floor(balance/row.price))};
      }
      return row;
    });
  };
  const campaign=(ref,s)=>{
    if(ref.kind!=='shard'&&ref.kind!=='resource')return [];
    const key=resourceKey(ref), rows=[];
    for(let i=0;i<d.nodes.length;i++){
      const drops=findMissionDrops(i,d), hit=drops.find(x=>resourceKey(x.target)===key);
      const first=ref.kind==='resource'&&((ref.id==='seal'&&!s.sealClaim?.[i])||(ref.id==='cry'&&!s.cryClaim?.[i]));
      if(!hit&&!first)continue;
      rows.push({id:'mission:'+i,kind:'mission',nodeId:i,...mission(i,s),
        ...(hit?{chance:hit.chance,minQty:hit.minQty,maxQty:hit.maxQty,pityAfter:hit.pityAfter}:{chance:0,minQty:0,maxQty:0}),
        ...(first?{firstThreeStar:ref.id==='seal'?1:d.cryThreeStar}:{}),
        repeatable:!!hit});
    }
    return rows;
  };
  const market=(ref,s)=>{
    if(ref.kind!=='shard'&&ref.kind!=='resource')return [];
    return s.offers.filter(o=>ref.kind==='shard'?o.kind==='sh'&&o.id===ref.id:o.kind===ref.id&&o.kind!=='sh')
      .map(o=>{const left=o.left, balance=o.balance, available=left!==0&&balance>=o.price;
        return {id:'offer:'+o.key,kind:'shop',market:o.market,route:o.route,offerKey:o.key,
          currency:o.cur,price:o.price,quantity:o.qty,chance:1,left,balance,available,
          reason:left===0?'sold':balance<o.price?'funds':null,
          maxPurchase:Math.max(0,Math.min(left<0?Infinity:left,Math.floor(balance/o.price)))};
      });
  };
  return [gear,campaign,market];
}
function findTableSources(ref,d,snapshot){return resolveSources(ref,findTableProviders(d),snapshot);}
export { findMissionDrops, findTableSources };
