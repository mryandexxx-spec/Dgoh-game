// ui/overlays/info.js — строки 3550–3667 монолита (src/app.js прохода 1). Сгенерировано tools/modularize.mjs; дальше правится вручную.
import '../memory-screen.js'; // порядок исполнения
import { detailCid, openDetail } from '../hero-card.js';
import { itemCtx, openItem } from './detail.js';
import { renderNotes } from '../notifications.js';
import { SPOT_ICONS } from '../views/lobby.js';
import { SHOPS, shopItems, shopLeft } from '../views/shop.js';
import { crefillCost, crefillN } from './sim.js';
import { nextShards } from '../views/squad.js';
import { enGet, getRes, prog } from '../../logic/progress.js';
import { S, tickWater } from '../../core/state.js';
import { CRAFT, FRAG_NEED, ITEMS, NODE_ITEMS, RAID_FRAGS, SHOP_FRAG, TIER_COL, TIER_NAME, gearPlan, nodeChance } from '../../logic/gear.js';
import { unlockNeed, sideName } from '../../logic/relics.js';
import { unitPower, unitStats } from '../../logic/battle/stats.js';
import { ptRound } from '../portrait.js';
import { CANDLE_REFILL, CMAX, CRY_3STAR, CRY_JOURNEY, CRY_WIN, REFILL_AMT, REFILL_MAX, ROMAN, ROSTER_IDS, STAR_COST, WATER_SEC, WMAX, refillCost, refillN } from '../../logic/economy.js';
import { JOURNEYS } from '../../data/journeys.js';
import { NODES, NODE_SCENES, nodeCost, nodeEn, nodeOpen, nodeTitle } from '../../data/campaigns.js';
import { BIOS } from '../../data/story.js';
import { sceneThumb } from '../../render2d/scenes.js';
import { figureSVG, portrait } from '../../render2d/figures.js';
import { CH } from '../../data/chars.js';
import { FACTIONS, ROLES } from '../../data/fx.js';
import { amt, fmt, ic } from '../../core/format.js';
import { $ } from '../../core/dom.js';
import { itemIcon, starStr, thumb } from '../common.js';
import { campaignMapPreset } from '../../data/campaign-map-presets.js';
import { RING_RATE } from '../../logic/rewards.js';
import { gearSources } from '../../logic/gear-sources.js';
import { MEM_MATS, SIGNAL_NODES } from '../../data/memory-scrap.js';
import { findTableSources } from '../../logic/find-providers.js';
import { resourceRef, resourceKey, resolveSources, gearRequirementView, gearSetPlan } from '../../logic/find-core.js';
import { recipeFor, craftRequirements, craftAndEquip } from '../../logic/gear-crafting.js';
import { COMPLETE_NODE_ITEMS, COMPLETE_RATE } from '../../logic/gear.js';
import { campRewardBase, campShardRule, campSealChance, campRidRange, campSignalRule } from '../../logic/economy.js';
import { marketOffers } from '../views/shop-catalog.js';
import { assetUrl } from '../../assets/models.js';
import { gearBonus } from '../../data/gear-bonuses.js';

// Lazily read current save and daily offers. No mutation, regeneration, RNG
// or purchase authority here. UI R6 will consume this in FIND-D.
function findLiveSources(kind,id) {
  const ref=resourceRef(kind,id);
  const offers=Object.keys(SHOPS).flatMap(market=>marketOffers(shopItems(market),shopLeft,getRes).map(o=>({...o,market})));
  const table = findTableSources(ref,{nodes:NODES,items:ITEMS,recipeFor,gearSources,nodeOpen,nodeTitle,nodeCost,nodeEn,
    nodeScenes:NODE_SCENES,nodeItems:NODE_ITEMS,completeNodeItems:COMPLETE_NODE_ITEMS,completeRate:COMPLETE_RATE,nodeChance,
    campRewardBase,campShardRule,campSealChance,campRidRange,campSignalRule,cryWin:CRY_WIN,cryThreeStar:CRY_3STAR},
    {cleared:S.cleared,sealClaim:S.sealClaim,cryClaim:S.cryClaim,balance:getRes,offers});
  return resolveSources(ref,[()=>table.map(row=>row.kind==='raid'&&openInfo.findRaidAvailability?{...row,...openInfo.findRaidAvailability(row.tier)}:row),()=>openInfo.findExtraSources?.(ref) ?? []],{});
}

// R6 runtime model: only real live state, no demo stock or reward rules.
function findGearSnapshot() {
  return {inventory:S.inv,parts:S.gearParts||{},owned:S.gearOwned||{},
    currencies:{sol:S.solari,pl:S.plast}};
}
function findGearContext(cid,k,selection=null) {
  const p=S.roster?.[cid];
  if(!Object.prototype.hasOwnProperty.call(CH,cid)||!p||!Number.isInteger(k)||k<0||k>=6)return null;
  const snapshot=findGearSnapshot(), ids=gearPlan(cid,p.gear);
  const slots=ids.map((id,index)=>{
    const it=ITEMS[id], recipe=gearRequirementView(id,{...snapshot,equipped:!!p.eq?.[index]},craftRequirements);
    return {index,item:{...it},...recipe,completeStock:snapshot.owned[id]||0,
      unlocked:!!p.stars};
  });
  const selected=slots[k];
  const choices=[resourceRef('gear',selected.id),...selected.components.map(c=>c.target),
    resourceRef('resource','sol'),resourceRef('resource','pl')];
  const key=selection&&choices.some(c=>resourceKey(c)===resourceKey(selection))?selection:selected.target;
  const set=p.stars?gearSetPlan(ids,p.eq||Array(6).fill(false),snapshot,craftAndEquip):{slots:[]};
  return {cid,hero:CH[cid].sn,tier:p.gear,slot:k,slots,selected,target:key,
    wallet:{sol:S.solari,pl:S.plast,water:S.water,candle:S.candle,teeth:S.teeth},
    equipped:slots.filter(s=>s.action==='equipped').length,readySlots:set.slots,
    sources:findLiveSources(key.kind,key.id)};
}
function findResourceContext(kind,id) {
  const ref=resourceRef(kind,id);
  let name,have,need=null,conversion=null,ingredients=null,note=null;
  if(kind==='shard'){
    const p=S.roster?.[id];if(!CH[id]||!p)return null;
    name=CH[id].n;have=p.shards;need=p.stars?nextShards(p):unlockNeed(CH[id]);
    if(p.stars===7)conversion=RING_RATE;
  }else if(kind==='gear'){
    if(!Object.prototype.hasOwnProperty.call(ITEMS,id))return null;
    name=ITEMS[id].n;have=S.gearOwned?.[id]||0;
  }else if(kind==='fragment'||kind==='part'){
    const itemId=/^(frag|part):/.test(id)?id.split(':')[1]:id;
    const it=ITEMS[itemId], recipe=recipeFor(itemId);
    if(!it||!recipe)return null;
    const part=recipe.parts?.find(p=>kind==='part'?p.id===id:p.materials[0].id===id);
    if(kind==='part'){
      if(!part)return null;
      name=it.n+' · '+part.name+' (готовая деталь)';have=S.gearParts?.[id]||0;
      ingredients=part.materials;note='Изготавливается из фрагментов; прямых источников нет.';
    }else if(recipe.parts&&id===itemId){
      name=it.n+' · универсальные фрагменты (старый запас)';have=S.inv?.[id]||0;
      ingredients=recipe.parts.flatMap(p=>p.materials);note='Старый запас. Сейчас добываются отдельные фрагменты деталей.';
    }else{
      if(recipe.parts?!part:recipe.materials[0].id!==id)return null;
      name=it.n+(part?' · '+part.name:' · фрагменты');
      have=S.inv?.[id]||0;need=part?part.materials[0].count:recipe.materials[0].count;
    }
  }else{
    const R=RES_INFO[id]||MEM_MATS[id];
    if(!R)return null;name=R.n;have=getRes(id);
  }
  return {ref,name,have,need,conversion,ingredients,note,sources:ingredients?[]:findLiveSources(kind,id)};
}
// The R6 renderer and existing delegated actions consume these read models.
openInfo.findGearContext=findGearContext;
openInfo.findResourceContext=findResourceContext;
openInfo.findGearSnapshot=findGearSnapshot;
openInfo.findGearSetPlan=cid=>{
  const p=S.roster?.[cid];
  if(!Object.prototype.hasOwnProperty.call(CH,cid)||!p?.stars)return null;
  return gearSetPlan(gearPlan(cid,p.gear),p.eq||Array(6).fill(false),findGearSnapshot(),craftAndEquip);
};


// FIND-D2 — port of the accepted R6 screen, using the existing writer actions.
// The old generic bio/energy-deficit dialogs remain separate.
let FIND_UI=null;
const findEsc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const findFmt=v=>fmt(v??0);
const FIND_REASON={locked:'Закрыто',funds:'Недостаточно валюты',sold:'Куплено',claimed:'Получено',route:'Выбрана другая ветка',schedule:'Не сегодня',limit:'Лимит исчерпан',requirements:'Требования не выполнены',account:'Уровень аккаунта',progress:'Нужен прогресс',future:'Позднее',difficulty:'Выберите сложность',energy:'Недостаточно решимости',clock:'Ограничение времени','active-raid':'Активен другой рейд','weekly-limit':'Недельный лимит','open-cache':'Откройте тайник','locate-cache':'Найдите тайник','locate-node':'Выберите узел',full:'Запас полон',stock:'Недостаточно материалов'};
const FIND_SKINS={primary:'ui/shop/button-primary.png',disabled:'ui/shop/button-disabled.png',slab:'ui/shop/slab.png',slabsel:'ui/shop/slab.png',atrium:'ui/shop/atrium-plate.jpeg',pedestal:'ui/shop/pedestal.png',c3:'ui/shop/c3-844-normal.png',c3off:'ui/shop/c3-844-disabled.png',c3small:'ui/shop/c3-667-normal.png',c3smalloff:'ui/shop/c3-667-disabled.png',frame:'ui/campaign/dossier.png',surface:'ui/find/surface.webp',cta:'ui/find/cta.webp'};
function findSkin(){return Object.entries(FIND_SKINS).map(([k,p])=>'--fasset-'+k+':url('+assetUrl(p)+')').join(';');}
function findImg(path,cls){const u=assetUrl(path);return u?'<img class="'+cls+'" src="'+findEsc(u)+'" alt="" draggable="false">':'';}
function findGearArt(it){return findImg('ui/find/'+it.kind+'.webp','item-icon')||itemIcon(it,60);}
function findPartArt(id){const k=/^(frag|part):/.test(id)?id.split(':')[2]:'direct';return findImg('ui/shop/postrelease/'+(k==='direct'?'frag':'part-'+k)+'.webp','part-icon');}
function findIcon(k){
  if(['water','sol','pl','candle'].includes(k))return findImg('ui/shop/'+k+'.png','ico');
  if(['teeth','rid','wring','jt','wol','frag','ix_plate','holtz_conductor','legacy_thread','age_resonance'].includes(k))return findImg('ui/shop/postrelease/'+k+'.webp','ico');
  return ic(k);
}
function findMoney(k,n){return findIcon(k)+' '+findEsc(findFmt(n));}
function findTargetName(ref){
  if(ref.kind==='gear')return ITEMS[ref.id]?.n||ref.id;
  if(ref.kind==='shard')return CH[ref.id]?.n||ref.id;
  if(ref.kind==='resource')return RES_INFO[ref.id]?.n||MEM_MATS[ref.id]?.n||ref.id;
  const id=/^(frag|part):/.test(ref.id)?ref.id.split(':')[1]:ref.id,it=ITEMS[id];
  const p=recipeFor(id)?.parts?.find(x=>x.id===ref.id||x.materials[0].id===ref.id);
  return (it?.n||id)+' · '+(p?.name||'Фрагменты');
}
function findTargetArt(ref){
  if(ref.kind==='gear')return ITEMS[ref.id]?findGearArt(ITEMS[ref.id]):findIcon('frag');
  if(ref.kind==='fragment'||ref.kind==='part')return findPartArt(ref.id);
  if(ref.kind==='shard')return portrait(CH[ref.id],88,TIER_COL[S.roster[ref.id]?.gear]);
  return findIcon(ref.id);
}
function findStatus(s){
  if(!s.unlocked)return ['Герой не открыт','warn'];
  if(s.action==='equipped')return ['Надето','good'];
  if(s.action==='equip')return ['Готовый предмет','good'];
  if(s.action==='craft')return ['Можно собрать','good'];
  const n=s.components.reduce((a,c)=>a+c.missing,0);
  return [n?'Не хватает '+n+' фрагм.':'Не хватает валюты','warn'];
}
function findSlot(s,active){const [label,cls]=findStatus(s);return '<button class="slot '+(active?'sel':'')+'" data-findslot="'+s.index+'">'+findGearArt(s.item)+'<div><b>'+findEsc(s.item.n.replace(/ мк\..*$/,''))+'</b><span class="'+cls+'">'+findEsc(label)+'</span></div></button>';}
function findCategory(row){return row.kind==='mission'?'mission':row.kind==='shop'?'shop':'mode';}
function findTitle(row){return row.title|| (row.kind==='shop'?(SHOPS[row.market]?.n||'Лавка Джихада'):row.kind==='raid'?'Шаи-Хулуд · Т'+(row.tier+1):'Источник');}
function findSourceStamp(row){
  if(row.kind==='mission'){
    const n=NODES[row.nodeId], u=assetUrl('ui/find/cover-'+n.camp+'.webp');
    return '<span class="stamp mission-stamp" style="--cover:url('+findEsc(u)+')"><span>'+findEsc((n.c+1)+'-'+(n.m+1))+'</span></span>';
  }
  return '<span class="stamp">'+findIcon(row.currency||(row.kind==='raid'?'teeth':row.kind==='conquest'?'jt':row.kind==='trial'?'folio':'seal'))+'</span>';
}
// Distinguish access to a battle from eligibility for simulation.
function findMissionStatus(row){
  if(!row.open)return {label:'Закрыто · предыдущая миссия',state:'locked'};
  if(row.available!==true)return {label:'Не хватает '+(row.energy==='candle'?'Огней Хроник':'Воды'),state:'funds'};
  if(!row.canSim)return {label:(row.stars?row.stars+'★ · ':'')+'В бой · симуляция после 3★',state:'battle-only'};
  return {label:'3★ · симуляция доступна',state:'sim-ready'};
}
function findRow(row,active){
  const q=row.quantity??row.maxQty;
  const chance=Number.isFinite(row.chance)?row.chance===1?'Гарантированно':(row.chance*100).toLocaleString('ru-RU',{maximumFractionDigits:2})+'%':row.random?'Случайно':'';
  const cost=row.kind==='mission'?findMoney(row.energy,row.cost):row.currency&&row.price?findMoney(row.currency,row.price):'';
  const extra=row.firstThreeStar?' · впервые 3★: +'+row.firstThreeStar:'';
  const mission=row.kind==='mission'?findMissionStatus(row):null;
  const status=mission?mission.label:row.reason?FIND_REASON[row.reason]||'Условия режима':row.available===true?'Доступно':row.random?'Случайная награда':'';
  return '<button class="source '+(active?'sel ':'')+(mission?'find-mission-'+mission.state:'')+'" data-findsource="'+findEsc(row.id)+'" '+(mission?'data-findmission="'+mission.state+'"':'')+' aria-pressed="'+active+'">'+findSourceStamp(row)+'<div class="src-text"><b>'+findEsc(findTitle(row))+'</b><small>'+cost+' <span class="find-source-status">'+findEsc(status+extra)+'</span></small></div><div class="chance '+(row.chance===1?'good':'')+'">'+findEsc(chance|| (q!=null?'×'+q:''))+'<small>'+findEsc(q!=null&&chance?'×'+q:row.minQty!=null&&row.maxQty!=null?row.minQty+'–'+row.maxQty:'')+'</small></div></button>';
}
function findMax(row){if(!row||row.available!==true)return 0;if(row.kind==='mission')return row.canSim?row.maxSim||0:0;if(row.route==='fbuy')return Math.min(row.maxPurchase||0,9999);return 0;}
function findQty(row){
  const max=findMax(row),n=Math.max(1,Math.min(FIND_UI.qty,max||1));FIND_UI.qty=n;
  if(!max)return '';
  return '<button class="step" data-findqty="-1" '+(n<=1?'disabled':'')+'>−</button><span class="count-display">'+n+'</span><button class="step" data-findqty="1" '+(n>=max?'disabled':'')+'>+</button><button class="num max-control" data-findqty="max">МАКС<small>'+max+'</small></button>';
}
function findAction(row){
  if(!row)return '';
  const count=findQty(row),n=FIND_UI.qty;
  if(row.kind==='mission'){
    const state=findMissionStatus(row).state;
    if(state==='locked')return '<div class="find-action-status" role="status"><b>Миссия закрыта</b><small>Сначала пройдите '+findEsc(nodeTitle(row.nodeId-1))+'</small></div>';
    if(state==='funds')return '<div class="find-action-status" role="status"><b>'+findEsc(findMissionStatus(row).label)+'</b><small>Нужно '+findMoney(row.energy,row.cost)+'</small></div><button class="primary" data-iswitch="'+findEsc(row.energy)+'">Пополнить</button>';
    const battle='<button class="find-secondary-action" data-node="'+row.nodeId+'">В бой<small>'+findMoney(row.energy,row.cost)+'</small></button>';
    if(state==='battle-only')return '<button class="primary find-battle-only" data-node="'+row.nodeId+'">В бой<small>'+findMoney(row.energy,row.cost)+'</small></button><div class="find-action-status" role="status"><b>Симуляция закрыта</b><small>Пройдите миссию на 3★</small></div>';
    return count+battle+'<button class="primary" data-xsim="'+row.nodeId+':'+n+'">Симуляция ×'+n+'<small>'+findMoney(row.energy,n*row.cost)+'</small></button>';
  }
  if(row.kind==='shop')return count+'<button class="find-secondary-action" data-findnav="'+findEsc(row.id)+'">В лавку</button><button class="primary" data-findbuy="1" '+(row.available===true?'':'disabled')+'>Купить ×'+(row.route==='fbuy'?n:row.quantity||1)+'<small>'+findMoney(row.currency,row.price*(row.route==='fbuy'?n:1))+'</small></button>';
  if(row.kind==='refill')return '<button class="primary" data-findbuy="1" '+(row.available?'':'disabled')+'>Пополнить +'+row.quantity+'<small>'+findMoney(row.currency,row.price)+'</small></button>';
  if(row.kind==='regen')return '<span class="notice">Восстановление: 1 за '+row.secondsPerUnit+' сек.</span>';
  return '<button class="primary" data-findnav="'+findEsc(row.id)+'">К источнику ›</button>';
}
function findReadyPanel(s,m){
  const bonus=gearBonus(s.item.kind)||{},names={hp:'Здоровье',shield:'Щит',dmg:'Урон',spd:'Скорость',crit:'Крит. шанс'};
  const stats=Object.entries(bonus).filter(([,v])=>v>0).map(([k,v])=>'<span>'+names[k]+'<b>+'+(k==='spd'?v.toFixed(2):(100*v).toLocaleString('ru-RU',{maximumFractionDigits:2})+'%')+'</b></span>').join('');
  return '<div class="ready-panel"><div class="ready-content"><div class="ready-top"><div class="ready-mark">'+(s.action==='equipped'?'УСТАНОВЛЕНО':'ГОТОВО К УСТАНОВКЕ')+'</div><h3>Результат установки</h3><small>'+findEsc(s.item.n)+'</small></div><div class="bonus">'+stats+'</div><div class="ready-cost"><b>'+(s.action==='equip'?'Установка бесплатна':s.action==='equipped'?'Предмет надет':'Стоимость сборки')+'</b><span>'+(s.action==='craft'?findMoney('sol',s.cost.sol)+' '+findMoney('pl',s.cost.pl):'')+'</span><small>После установки: '+findMoney('sol',m.wallet.sol-s.cost.sol)+' '+findMoney('pl',m.wallet.pl-s.cost.pl)+'</small></div></div></div>';
}
function findGearLeft(m){
  const s=m.selected,[label,cls]=findStatus(s);
  if(FIND_UI.overview)return '<div class="overview">'+m.slots.map(x=>findSlot(x,false)).join('')+'</div><div class="assemble"><div class="price">Доступно к установке: '+m.readySlots.length+'</div><button class="primary" data-findallquote="1" '+(m.readySlots.length?'':'disabled')+'>Надеть доступное</button></div>';
  const selected=FIND_UI.target||m.target;
  const parts=s.components.map(c=>'<button class="part '+(selected&&resourceKey(selected)===resourceKey(c.target)?'sel':'')+'" data-findtarget="'+findEsc(c.target.id)+'" data-gearpart="'+findEsc(c.id)+'">'+findPartArt(c.target.id)+'<b>'+findEsc(c.name===''+s.item.n?'Фрагменты':c.name)+(c.built?' ✓':'')+'</b><small class="'+(c.missing?'warn':'good')+'">'+(c.built?'Изготовлен':c.have+'/'+c.need+(c.missing?' · Найти ›':' · Собрано'))+'</small></button>').join('');
  const n=s.components.reduce((a,c)=>a+c.missing,0),ready=s.unlocked&&['craft','equip'].includes(s.action);
  return '<div class="tree"><button class="root '+(selected?.kind==='gear'?'sel':'')+'" data-findroot="1">'+ '<span class="root-art">'+findGearArt(s.item)+'</span><div class="desc"><h2>'+findEsc(s.item.n)+'</h2><small class="'+cls+'">'+findEsc(label)+'</small><small>'+ (s.item.t<=10?'Готовый предмет: '+s.completeStock+'/1':'Только через сборку')+'</small>'+(s.item.t<=10?'<span class="find">Найти целый ›</span>':'')+'</div></button><div class="branches '+(s.components.length===1?'one':'')+'"></div><div class="parts '+(s.components.length===1?'one':'')+'">'+parts+'</div><div class="statusline"><span>'+(n?'Дефицит: '+n+' фрагм.':findEsc(label))+'</span></div></div><div class="assemble"><div class="price e3cost">'+(s.action==='equip'?'Установка бесплатна':s.action==='equipped'?'':findMoney('sol',s.cost.sol)+' '+findMoney('pl',s.cost.pl))+'</div><button class="primary" data-craft="1" '+(ready?'':'disabled')+'>'+(s.action==='equipped'?'Надето':s.action==='equip'?'Надеть бесплатно':!s.unlocked?'Герой не открыт':s.action==='craft'?'Собрать и надеть':'Собрать — '+(n?'не хватает материалов':'не хватает валюты'))+'</button></div>';
}
function findSetRows(m){
  const grouped=new Map();
  for(const s of m.slots){
    if(s.action==='equipped')continue;
    for(const c of s.components.filter(c=>c.missing)){
      for(const row of findLiveSources(c.target.kind,c.target.id).filter(r=>r.kind==='mission')){
        const name=s.item.n+' · '+c.name;
        const existing=grouped.get(row.id);
        if(existing){if(!existing.names.includes(name))existing.names.push(name);}
        else grouped.set(row.id,{...row,slot:s.index,target:c.target,title:findTitle(row),names:[name]});
      }
    }
  }
  return [...grouped.values()].map(row=>({...row,farmName:row.names.join(' · ')})).sort((a,b)=>Number(b.available===true)-Number(a.available===true)||b.names.length-a.names.length);
}
function findDialog(root,title,kicker,content,confirm='',label='Продолжить',quote=null){
  const overlay=root.querySelector('.overlay'),panels=[...root.children].filter(e=>e!==overlay),prev=document.activeElement;
  overlay.hidden=false;panels.forEach(e=>e.inert=true);
  overlay.innerHTML='<section class="dialog r6" role="dialog" aria-modal="true" aria-labelledby="find-dialog-title"><div class="dhead"><div><small>'+findEsc(kicker)+'</small><h2 id="find-dialog-title">'+findEsc(title)+'</h2></div><button id="find-cancel" data-finddismiss="1" aria-label="Закрыть">×</button></div><div class="dcontent">'+content+'</div><div class="buttons">'+(confirm?'<button data-finddismiss="1">Отмена</button>':'')+'<button class="primary" '+(confirm||'data-finddismiss="1"')+'>'+findEsc(label)+'</button></div></section>';
  root.findQuote=quote;root.findClose=()=>{overlay.hidden=true;overlay.removeAttribute('id');overlay.innerHTML='';panels.forEach(e=>e.inert=false);overlay.onkeydown=null;root.findQuote=null;if(prev?.isConnected&&!prev.disabled)prev.focus({preventScroll:true});const after=root.findAfterClose;root.findAfterClose=null;after?.();};
  overlay.onkeydown=e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();root.findClose();}if(e.key==='Tab'){const b=[...overlay.querySelectorAll('button:not(:disabled)')];if(e.shiftKey&&document.activeElement===b[0]){e.preventDefault();b.at(-1)?.focus();}else if(!e.shiftKey&&document.activeElement===b.at(-1)){e.preventDefault();b[0]?.focus();}}};
  overlay.querySelector('#find-cancel').focus({preventScroll:true});
}
function findShowPurchase(root,row,ref){
  const n=row.route==='fbuy'?FIND_UI.qty:1, cost=row.price*n,balance=getRes(row.currency);
  const model=findResourceContext(ref.kind,ref.id);
  const content='<div class="dhero">'+findTargetArt(ref)+'<div><b>'+findEsc(model?.name||findTitle(row))+' ×'+(row.route==='fbuy'?n:row.quantity||1)+'</b><small>'+findEsc(findTitle(row))+'</small><strong>Гарантированное получение</strong></div></div><div class="dprice">'+[['У вас',balance],['Стоимость',cost],['Останется',balance-cost]].map(([k,v],i)=>'<div class="'+(i===2?'balance':'')+'"><small>'+k+'</small><b>'+findMoney(row.currency,v)+'</b></div>').join('')+'</div>';
  const data=row.route==='fbuy'?'data-fbuy="'+findEsc(row.fragmentId+':'+n)+'"':row.kind==='refill'?'data-refill="'+(ref.id==='candle'?'candle':'1')+'"':row.route==='cqjbuy'?'data-cqjbuy="'+findEsc(row.offerKey)+'"':'data-buy="'+findEsc(row.offerKey)+'"';
  findDialog(root,'Подтвердите покупку','Лавка / пополнение',content,'data-findconfirm="1" '+data,'Купить',{ref,rowId:row.id,price:row.price,qty:n,currency:row.currency,quantity:row.quantity});
}
function findLoot(root,row,ref){
  if(!row?.drops)return;
  const drops=row.drops.filter(d=>d.maxQty>0).sort((a,b)=>Number(resourceKey(b.target)===resourceKey(ref))-Number(resourceKey(a.target)===resourceKey(ref)));
  const content='<div class="dsub">'+findEsc(findTitle(row))+' · вероятность за бой</div><div class="dgrid">'+drops.map(d=>{
    const name=findTargetName(d.target);
    return '<div class="ditem '+(resourceKey(d.target)===resourceKey(ref)?'focused':'')+'">'+findTargetArt(d.target)+'<div><b>'+findEsc(name)+'</b><small>'+findEsc(d.minQty===d.maxQty?'×'+d.maxQty:d.minQty+'–'+d.maxQty)+'</small></div><strong>'+findEsc((d.chance*100).toLocaleString('ru-RU',{maximumFractionDigits:2}))+'%</strong></div>';
  }).join('')+'</div><div class="dmicro">Повторяемые награды миссии. Разовые награды за первые три звезды отображаются отдельно.</div>';
  findDialog(root,'Возможная добыча','Выбранная миссия',content);
}
function findPanel(host,m,resource=null){
  const isGear=!!m, ref=isGear?m.target:resource.ref, s=m?.selected;
  const ready=isGear&&!FIND_UI.overview&&!FIND_UI.target&&['equip','craft','equipped'].includes(s.action);
  const overview=isGear&&FIND_UI.overview;
  let rows=overview?findSetRows(m):isGear?m.sources:resource.sources;
  const filter=FIND_UI.filter;
  if(!overview&&filter!=='all')rows=rows.filter(row=>findCategory(row)===filter);
  if(!rows.some(row=>row.id===FIND_UI.sourceId))FIND_UI.sourceId=rows[0]?.id??null;
  const row=rows.find(x=>x.id===FIND_UI.sourceId), old=$(host+' .find-r6 .sources'), scroll=old?.scrollTop||0;
  const current=isGear?findResourceContext(ref.kind,ref.id):resource;
  const part=isGear&&s.components.find(c=>resourceKey(c.target)===resourceKey(ref));
  const recipe=isGear&&recipeFor(s.id);
  const partRecipe=part&&recipe?.parts?.find(p=>p.id===part.id);
  const build=!!partRecipe&&s.action!=='equipped'&&!s.completeStock&&!part.built&&!part.missing;
  const canBuild=build&&s.unlocked&&S.solari>=partRecipe.cost.sol&&S.plast>=partRecipe.cost.pl;
  const action=overview||ready?'':build?'<button class="primary" data-buildpart="'+findEsc(partRecipe.id)+'" '+(canBuild?'':'disabled')+'>Изготовить деталь<small>'+findMoney('sol',partRecipe.cost.sol)+' '+findMoney('pl',partRecipe.cost.pl)+'</small></button>':findAction(row);
  const title=overview?'Фарм комплекта':ready?'Снаряжение готово':current?.name||s?.item.n||'Источники';
  const strip=isGear?'<button class="summary '+(overview?'sel':'')+'" data-findoverview="1"><strong>Комплект</strong><span>'+m.equipped+'/6 надето</span></button>'+(overview?'<div class="set-progress"><strong>Уровень '+ROMAN[m.tier]+'</strong><span class="set-segments">'+m.slots.map(x=>'<i class="'+(x.action==='equipped'?'filled':'')+'"></i>').join('')+'</span><span>'+m.equipped+' из 6 надето</span></div>':m.slots.map(x=>findSlot(x,x.index===m.slot)).join('')):findEsc(resource.name)+' · поиск источников';
  const left=isGear?findGearLeft(m):'<div class="resource-left">'+findTargetArt(ref)+'<h2>'+findEsc(resource.name)+'</h2><b class="resource-amount">'+findEsc(findFmt(resource.have))+(resource.need?'/'+resource.need:'')+'</b><p class="resource-note">'+(resource.note?findEsc(resource.note):resource.conversion?'Каждый новый осколок → '+resource.conversion+' водяных колец':'В наличии')+'</p>'+(ref.kind==='shard'&&S.roster[ref.id]?.stars&&resource.need?'<button class="primary" data-star="'+findEsc(ref.id)+'" '+(resource.have>=resource.need&&S.solari>=STAR_COST(S.roster[ref.id].stars)?'':'disabled')+'>Повысить звёзды<small>'+findMoney('sol',STAR_COST(S.roster[ref.id].stars))+'</small></button>':'')+(resource.ingredients||[]).map(p=>'<button class="primary" data-findingredient="'+findEsc(p.id)+'">'+findEsc(findTargetName(resourceRef('fragment',p.id)))+' ×'+p.count+' ›</button>').join('')+'</div>';
  const sources=ready?findReadyPanel(s,m):rows.length?rows.map(x=>overview?'<button class="source" data-findfarm="'+findEsc(x.id)+'">'+findSourceStamp(x)+'<div><b>'+findEsc(findTitle(x))+'</b><small>'+findEsc(x.farmName)+'</small></div><div class="chance">›</div></button>':findRow(x,x.id===FIND_UI.sourceId)).join(''):'<div class="notice">Нет источников в выбранной категории. '+(ref.kind==='gear'?'Предмет можно собрать из компонентов.':'')+'</div>';
  const close=isGear&&host==='#overlay2'?'data-iback="'+findEsc(m.cid)+'"':isGear?'data-close="1"':'data-iclose="1"';
  const back=!isGear&&INFO_BACK?'data-ibk="1"':close;
  const rootClass='sheet find-r6 '+(isGear?'isheet e3sheet ':'infosheet ')+(overview?'set-mode ':ready?'ready-mode ':'');
  $(host).innerHTML='<div class="detail '+(host==='#overlay2'?'info-layer':'')+'" '+(host==='#overlay2'?'data-iclose':'data-close')+'="1"><main class="'+rootClass+'" style="'+findSkin()+'" role="dialog" aria-modal="true" aria-label="'+findEsc(isGear?'Снаряжение':'Поиск ресурсов')+'"><header><button class="back" '+back+' aria-label="Назад">‹</button><h1>'+ (isGear?'Снаряжение':'Поиск')+'</h1><span class="hero">'+findEsc(isGear?m.hero+' · '+ROMAN[m.tier]:resource.name)+'</span><div class="wallet"><span>'+findMoney('water',S.water)+'</span><span>'+findMoney('sol',S.solari)+'</span><span>'+findMoney('pl',S.plast)+'</span></div></header><nav class="strip '+(!isGear?'resource-strip':'')+'">'+strip+'</nav><section class="body"><section class="recipe '+(!isGear?'resource-left':'')+'">'+left+'</section><section class="right '+(ready||overview?'no-filter':'')+'"><div class="find-rhead"><div><h2 title="'+findEsc(title)+'">'+findEsc(title)+'</h2><small>'+findEsc(isGear?s.item.n:resource.name)+'</small></div>'+(row?.kind==='mission'&&!overview&&!ready?'<button class="loot" data-findloot="1" aria-label="Возможная добыча выбранной миссии">Добыча миссии ›</button>':'<span class="fixture">'+rows.length+' ист.</span>')+'</div><nav class="filters" '+(ready||overview?'hidden':'')+'>'+[['all','Все'],['mission','Кампании'],['shop','Лавки'],['mode','Режимы']].map(([k,v])=>'<button class="'+(filter===k?'sel':'')+'" data-findfilter="'+k+'">'+v+'</button>').join('')+'</nav><div class="sources">'+sources+'</div><div class="actions" '+(ready||overview?'hidden':'')+'>'+action+'</div></section></section><div class="overlay" hidden></div></main></div>';
  const root=$(host+' .find-r6');root.querySelector('.sources').scrollTop=scroll;
  const redraw=()=>isGear?openItem(m.cid,FIND_UI.slot,FIND_UI.partId):openInfo(infoKey,true);
  root.addEventListener('click',e=>{
    const b=e.target.closest('button');if(!b||b.disabled)return;const d=b.dataset;
    const stop=()=>{e.preventDefault();e.stopPropagation();};
    if(d.finddismiss||d.rwok){stop();root.findClose?.();return;}
    if(d.isim&&root.findAfterClose){root.findClose?.();return;}
    if(d.findconfirm){
      const quote=root.findQuote;
      if(quote){
        const fresh=findLiveSources(quote.ref.kind,quote.ref.id).find(x=>x.id===quote.rowId);
        if(!fresh||fresh.available!==true||fresh.price!==quote.price||fresh.currency!==quote.currency||fresh.quantity!==quote.quantity||(fresh.route==='fbuy'&&findMax(fresh)<quote.qty)){stop();root.findClose?.();redraw();return;}
      }
      root.findClose?.();return;
    }
    if(d.findslot!==undefined){stop();FIND_UI.slot=+d.findslot;FIND_UI.target=null;FIND_UI.partId=null;FIND_UI.overview=false;FIND_UI.sourceId=null;return redraw();}
    if(d.findoverview){stop();FIND_UI.overview=true;FIND_UI.sourceId=null;return redraw();}
    if(d.findfarm){stop();const f=rows.find(x=>x.id===d.findfarm);if(!f)return;FIND_UI.slot=f.slot;FIND_UI.target=f.target;FIND_UI.partId=f.target.id.startsWith('frag:')?f.target.id.replace(/^frag:/,'part:'):null;FIND_UI.sourceId='mission:'+f.nodeId;FIND_UI.overview=false;FIND_UI.filter='all';return redraw();}
    if(d.findtarget||d.findroot){stop();FIND_UI.target=d.findroot?resourceRef('gear',s.id):resourceRef('fragment',d.findtarget);FIND_UI.partId=d.findtarget?.startsWith('frag:')?d.findtarget.replace(/^frag:/,'part:'):null;FIND_UI.filter='all';FIND_UI.sourceId=null;return redraw();}
    if(d.findfilter){stop();FIND_UI.filter=d.findfilter;FIND_UI.sourceId=null;return redraw();}
    if(d.findsource){stop();FIND_UI.sourceId=d.findsource;return redraw();}
    if(d.findqty){stop();FIND_UI.qty=d.findqty==='max'?findMax(row):FIND_UI.qty+Number(d.findqty);return redraw();}
    if(d.findloot){stop();return findLoot(root,row,ref);}
    if(d.findbuy){stop();return findShowPurchase(root,row,ref);}
    if(d.findallquote){stop();return findDialog(root,'Надеть доступное','Комплект героя','<div class="dnotice">Будет установлено предметов: <b>'+m.readySlots.length+'</b>. Расход пересчитывается перед сохранением.</div><div class="dgrid">'+m.readySlots.map(i=>'<div class="ditem">'+findGearArt(m.slots[i].item)+'<b>'+findEsc(m.slots[i].item.n)+'</b></div>').join('')+'</div>','data-findconfirm="1" data-findall="'+findEsc(m.cid)+'"','Надеть');}
    if(d.findingredient){stop();return openInfo('gefrag:'+d.findingredient);}
    if(d.findnav){stop();openInfo.findNavigate?.(rows.find(x=>x.id===d.findnav));}
  });
  return true;
}
function renderFindGear(cid,k,partId,host){
  if(FIND_UI?.type!=='gear'||FIND_UI.cid!==cid||FIND_UI.slot!==k)FIND_UI={type:'gear',cid,slot:k,target:null,partId:null,overview:false,filter:'all',sourceId:null,qty:5};
  if(partId&&FIND_UI.partId!==partId){FIND_UI.partId=partId;FIND_UI.target=resourceRef('fragment',partId.replace(/^part:/,'frag:'));FIND_UI.overview=false;}
  const m=findGearContext(cid,k,FIND_UI.target);if(!m)return false;
  if(!FIND_UI.target&&m.target.kind==='fragment')FIND_UI.partId=m.target.id.startsWith('frag:')?m.target.id.replace(/^frag:/,'part:'):null;
  if(itemCtx?.cid===cid&&itemCtx.k===k)itemCtx.partId=FIND_UI.partId;
  return findPanel(host,m);
}
function renderFindResource(key){
  const [kind,id]=key.split(':');let ref;
  if(kind==='shard'&&id)ref=resourceRef('shard',id);
  else if(kind==='gegear'&&id)ref=resourceRef('gear',id);
  else if(kind==='gefrag'&&id)ref=resourceRef('fragment',key.slice(7));
  else if(kind==='gepart'&&id)ref=resourceRef('part',key.slice(7));
  else if(kind==='frag'&&id&&ITEMS[id])ref=resourceRef(ITEMS[id].t<=5?'fragment':'gear',id);
  else if(!id&&kind!=='shard'&&kind!=='frag'&&(RES_INFO[kind]||MEM_MATS[kind]))ref=resourceRef('resource',kind);
  if(!ref)return false;
  const m=findResourceContext(ref.kind,ref.id);if(!m)return false;
  if(FIND_UI?.type!=='resource'||FIND_UI.key!==key)FIND_UI={type:'resource',key,filter:'all',sourceId:null,qty:5};
  return findPanel('#overlay2',null,m);
}

function findReceiptRoot(){
  const root=document.querySelector('#overlay2 .find-r6, #overlay .find-r6');
  return root&&root.nodeType===1?root:null;
}
function findSimReceipt(title,receipt,spec,more){
  const root=findReceiptRoot();if(!root)return false;
  const focus=receipt.focus;
  const ref=focus?.key?.startsWith('gear:')?resourceRef('gear',focus.key.slice(5)):focus?.key?.startsWith('shard:')?resourceRef('shard',focus.key.slice(6)):focus?.key?resourceRef('fragment',focus.key):null;
  const focusContent=focus?'<div class="dnotice ge2-focus"><div class="ge2-focus-name"><b>'+findEsc(focus.name)+'</b></div><div class="ge2-progress">Собрано '+Math.min(focus.need,focus.owned+focus.legacy)+' / '+focus.need+' · '+(focus.remaining?'Осталось '+focus.remaining:'Достаточно для сборки')+'</div><div class="ge2-metrics"><span><b>+'+focus.gained+'</b> за запуск</span><span><b>'+focus.owned+'</b> в запасе</span><span><b>'+focus.need+'</b> нужно</span></div></div>':'';
  const content='<div class="dcontext"><span>'+findEsc(receipt.mission)+'</span><span>Потрачено '+receipt.spent+'</span></div>'+focusContent+'<div class="dgrid ge2-tiles">'+(focus?.gained>0&&ref?'<div class="ditem focused">'+findTargetArt(ref)+'<div><b>'+findEsc(focus.name)+'</b><small>Искомый ресурс</small></div><strong>+'+focus.gained+'</strong></div>':'')+receipt.tiles.map(t=>'<div class="ditem">'+t.icon+'<div><b>'+findEsc(t.label)+'</b></div><strong>+'+findEsc(t.amount)+'</strong></div>').join('')+'</div>';
  findDialog(root,title,'Награды · симуляция',content,'','К источникам');
  root.findAfterClose=()=>openInfo.findReceiptClosed?.();
  const box=root.querySelector('.dialog'),foot=box.querySelector('.buttons');
  root.querySelector('.overlay').id='rwwin';box.classList.add('ge2-box');foot.classList.add('ge2-actions');
  foot.querySelector('button').setAttribute('data-rwok','1');
  if(more){const retry=document.createElement('button');retry.dataset.isim=spec;retry.textContent='Ещё';foot.prepend(retry);}
  return true;
}
function findPurchaseReceipt(ref,quantity){
  const root=findReceiptRoot();if(!root)return false;
  findDialog(root,'Покупка завершена','Награда получена','<div class="dhero">'+findTargetArt(ref)+'<div><b>'+findEsc(findTargetName(ref))+' ×'+quantity+'</b><strong>Добавлено в запас</strong></div></div>','','К источникам');
  root.findAfterClose=()=>openInfo.findReceiptClosed?.();
  return true;
}
function findEquipReceipt(cid,indices){
  const root=findReceiptRoot();if(!root)return false;
  const m=findGearContext(cid,0);if(!m)return false;
  findDialog(root,'Предметы установлены','Комплект героя','<div class="dnotice">Установлено: <b>'+indices.length+'</b></div><div class="dgrid">'+indices.map(i=>'<div class="ditem">'+findGearArt(m.slots[i].item)+'<div><b>'+findEsc(m.slots[i].item.n)+'</b><small>Ячейка '+(i+1)+'</small></div><strong>✓</strong></div>').join('')+'</div>','','Продолжить');
  root.findAfterClose=()=>openInfo.findReceiptClosed?.();
  return true;
}
openInfo.findSimReceipt=findSimReceipt;
openInfo.findPurchaseReceipt=findPurchaseReceipt;
openInfo.findEquipReceipt=findEquipReceipt;
openInfo.renderFindGear=renderFindGear;
openInfo.resetFind=()=>{FIND_UI=null;};
openInfo.findSelection=()=>FIND_UI?.type==='gear'?(FIND_UI.target||findGearContext(FIND_UI.cid,FIND_UI.slot)?.target):null;

// ===== info popups =====
function campRow(i, note) {
  const n = NODES[i], open = nodeOpen(i), three = S.cleared[i] === 3, en = nodeEn(i), c = nodeCost(i);
  const simB = kk => `<button class="btn mini ${enGet(en) >= kk * c ? '' : 'lack'}" data-xsim="${i}:${kk}">×${kk}<small>${amt(en, kk * c)}</small></button>`;
  const mapB = campaignMapPreset(n.camp,n.c) ? `<button class="btn mini" data-c20farm="${i}">На карте</button>` : '';
  return `<div class="src">${thumb(NODE_SCENES[i], (n.c + 1) + '-' + (n.m + 1))}<div class="srct"><b>${nodeTitle(i)}</b><span>${note} · ${amt(en, c)} за бой${S.cleared[i] ? ' · ' + starStr(S.cleared[i], 3) : ''}</span></div>
    <div class="srca">${mapB}${!open ? `<span class="lockd">Сначала пройдите предыдущую миссию</span>` : `<button class="btn go mini ${enGet(en) >= c ? '' : 'lack'}" data-node="${i}">В бой</button>${three ? [1, 5, 10].map(simB).join('') : '<span class="lockd">симуляция после 3★</span>'}`}</div></div>`;
}
const pickSrc = list => { const sc = i => S.cleared[i] === 3 ? 0 : nodeOpen(i) ? 1 : 2 + i / 1000; return list.slice().sort((a, b) => sc(a) - sc(b)).slice(0, 5); };
const goLeg = (k, label) => `<button class="btn mini" data-jkey="${k}">${label}</button>`;
const navRow = (icon, title, text, btns) => `<div class="src"><div class="srci">${icon}</div><div class="srct"><b>${title}</b><span>${text}</span></div>${btns ? `<div class="srca">${btns}</div>` : ''}</div>`;
const wormIco = () => `<svg viewBox="0 0 24 24" style="color:var(--worm)">${SPOT_ICONS.worm}</svg>`;
const go = (v, label) => `<button class="btn mini" data-goto="${v}">${label}</button>`;
function itemSourceRows(it, fragmentId = null, type = 'fragment') {
  const sources = gearSources(fragmentId || it.id, type);
  const missions = pickSrc(sources.filter(s => s.type === 'mission').map(s => s.id));
  const rows = missions.map(i => { const src = sources.find(x => x.type === 'mission' && x.id === i); return campRow(i, `шанс ${(src.chance * 100).toLocaleString('ru-RU',{maximumFractionDigits:2})}% за бой`); });
  const shop = sources.find(s => s.type === 'sietch');
  if (shop) rows.push(navRow(ic('teeth'), 'Лавка сиетча',
    `${amt('teeth', shop.price)} за фрагмент · у вас ${amt('teeth', S.teeth)}`,
    [1, 5].map(q => `<button class="btn mini" data-fbuy="${fragmentId || it.id}:${q}" ${S.teeth >= q * shop.price ? '' : 'disabled'}>Купить ${q}<small>${amt('teeth', q * shop.price)}</small></button>`).join('')));
  const raids = sources.filter(s => s.type === 'raid');
  if (raids.length) rows.push(navRow(wormIco(), 'Рейд «Шаи-Хулуд»',
    `Случайные фрагменты Т${raids.map(s => s.tier + 1).join(', Т')} в награде за урон`,
    go('raid', 'К рейду')));
  return rows;
}

let infoKey = null;
// пакет 6: окно поиска, открытое из окна умения / «Другой памяти», возвращает к нему (кнопка «‹» и закрытие)
let INFO_BACK = null;      // { label, open }
let INFO_ON_CLOSE = null;  // однократный хук закрытия слоя #overlay2 (снять паузу 3D под «Другой памятью»)
function set_INFO_BACK(v) { return INFO_BACK = v; }
function set_INFO_ON_CLOSE(v) { return INFO_ON_CLOSE = v; }
function infoBack() { openInfo.ixMemory=null; const b = INFO_BACK; INFO_BACK = null; infoKey = null; if (b) b.open(); }
const RES_INFO = {
  wring: { n: 'Водяные кольца', n2: 'водяных колец', d: 'Фрименская мера воды: кольца отмечают, сколько воды племени принадлежит владельцу. Каждый осколок героя, уже поднятого до 7★, превращается в 10 колец. Валюта Водохранилища в Лавках: осколки героев, Печати, Вода жизни, Другая память.' },
  jt: { n: 'Трофеи Джихада', n2: 'трофеев Джихада', d: 'Знаки побед в Джихаде: даются за первую победу на каждой точке (10 / 20 / 40 за бой, элиту и босса, × множитель сложности) и на шкале наград. Тратятся в магазине Джихада (Лавки) на аптечки и редкие диски.' },
  candle: { n: 'Огни Хроник', n2: 'Огней Хроник', d: 'Энергия для Хроник Дюны: бой стоит 8 Огней Хроник. Восстанавливается сама: +1 каждые 5 минут до базового запаса 288 (+10 за каждые 10 уровней аккаунта). Пополнение за камни су добавляет 100 Огней Хроник; цена удваивается после каждого третьего пополнения, не больше 15 в день.' },
  rid: { n: 'Ридулианские кристаллы', n2: 'ридулианских кристаллов', d: 'Кристаллы-летописи, на которых в империи хранят записи. Валюта Лавки хроник: осколки любых героев, фолианты, Печати и даже Вода жизни.' },
  folio: { n: 'Фолианты ментата', n2: 'фолиантов', d: 'Записи ментатов о приёмах боя. Нужны для повышения умений до уровней 2–5: 1, 2, 4 и 6 фолиантов за уровень плюс солярии.' },
  seal: { n: 'Печать Ландсраада', n2: 'Печать Ландсраада', d: 'Редкая печать Высокого совета. Нужна для повышения умения до 6-го уровня — 40 печатей за умение. Выбирайте, кого усиливать первым.' },
  wol: { n: 'Вода жизни', n2: 'Вода жизни', d: 'Очень редкий яд-откровение фрименов. 10 единиц открывают 7-й уровень соответствующего умения, одна — ультимативную способность легенды. Источники: рейды, путешествия, календарь, испытания и Джихад.' },
  water: { n: 'Вода', d: 'Энергия для боёв и симуляций кампании: каждый бой стоит 6 Воды. Восстанавливается сама: +1 каждые 20 секунд до 150 (+15 каждые 10 уровней аккаунта). Пополнение за камни су добавляет 120 Воды, в том числе сверх лимита: первые три пополнения в день — по 50 камней су, затем цена удваивается после каждого третьего; не больше 15 в день, в полночь цена сбрасывается.' },
  sol: { n: 'Солярии', n2: 'соляриев', d: 'Основная валюта Империума. Тратятся на уровни, повышение звёзд, сборку предметов и повышение уровня снаряжения.' },
  pl: { n: 'Пласталь', n2: 'пластали', d: 'Материал для сборки предметов снаряжения: от 1 до 8 единиц за предмет в зависимости от уровня (I–XIII).' },
  teeth: { n: 'Зубы червя', d: 'Трофеи рейда «Шаи-Хулуд». Валюта Лавки сиетча: осколки героев, фрагменты редкого снаряжения, материалы.' },
  cry: { n: 'Камни су', d: 'Редкие перламутровые драгоценности с планеты Баззелл. Премиальная валюта. Тратится на пополнение Воды и Огней Хроник: 50 за пополнение, цена удваивается после каждого третьего (50 → 100 → 200 → 400 → 800), не больше 15 пополнений каждого вида в день; в полночь цена сбрасывается.' },
  shard: { n: 'Осколки персонажей', d: '10 осколков открывают обычного персонажа (легенды и герои Джихада открываются сразу на 7★ за 330), дальше осколки повышают звёзды: 15, 25, 30, 65, 85 и 100 до 7★. У каждого героя свои осколки; где их искать, видно в карточке героя по кнопке «Найти осколки».' },
  ...Object.fromEntries(Object.entries(MEM_MATS).map(([k,v]) => [k, { n: v.n, d: v.family === 'artifact' ? 'Артефакт для Другой памяти. Добывается в Утилизаторе Икса через переработку снаряжения, в рейде или в Лавках.' : 'Сигнальные данные для Другой памяти. Добываются повторяемыми боями кампании и Хроник, в Джихаде и Лавках.' }])),
  frag: { n: 'Фрагменты снаряжения', d: 'Из фрагментов собираются предметы для шести ячеек снаряжения. Уровней снаряжения 13; чем выше уровень предмета, тем больше фрагментов нужно — от 2 на уровне I до 25 на уровне XIII. После XIII героя усиливает Другая память.' },
};
function openHeroDossier(id, d, p, rows) {
  const s = unitStats(d, p.stars ? p : { ...p, stars: 1 });
  const stats = [['Здоровье', fmt(s.maxHp)], ['Щит', s.maxShield ? fmt(s.maxShield) : 'нет'], ['Урон', fmt(s.dmg)], ['Скорость', s.spd], ['Броня', Math.round(s.arm * 100) + '%'], ['Крит', Math.round(s.crit * 100) + '%'], ['Уклонение', Math.round(s.eva * 100) + '%'], ['Эффективность', Math.round(s.pot * 100) + '%']];
  $('#overlay2').innerHTML = `<div class="detail info-layer ui06-dossier-layer" data-iclose="1"><div class="sheet ui06-dossier" role="dialog" aria-modal="true" aria-labelledby="ui06-title">
    <header class="ui06-dossier-head"><div><small>ДОСЬЕ ПЕРСОНАЖА</small><h3 id="ui06-title">${d.n}</h3></div><button type="button" data-iclose="1" aria-label="Закрыть">×</button></header>
    <div class="ui06-dossier-body"><aside class="ui06-identity"><div class="ui06-portrait">${ptRound(d,p)}</div><strong>${d.n}</strong><span>${p.stars ? starStr(p.stars) : 'Не открыт'}</span><div class="ui06-power"><small>Мощь</small><b>${p.stars ? fmt(unitPower(d,p)) : '—'}</b></div></aside>
    <section class="ui06-dossier-main"><div class="ui06-tabs" role="tablist" aria-label="Разделы досье">${[['bio','Биография'],['stats','Характеристики'],['sources','Источники']].map(([k,n],i)=>`<button type="button" role="tab" id="ui06-tab-${k}" aria-controls="ui06-pane-${k}" aria-selected="${i===0}" data-ui06-tab="${k}">${n}</button>`).join('')}</div>
    <section class="ui06-pane" id="ui06-pane-bio" role="tabpanel" aria-labelledby="ui06-tab-bio"><h4>Личная история</h4><p>${BIOS[id] || 'Биография пока недоступна.'}</p><h4>Принадлежность</h4><p>${sideName(d)} · ${d.f.map(f=>FACTIONS[f].n).join(' · ')} · ${ROLES[d.role]}${d.prof ? ' · '+d.prof : ''}${d.leader ? ' · лидер' : ''}</p></section>
    <section class="ui06-pane" id="ui06-pane-stats" role="tabpanel" aria-labelledby="ui06-tab-stats" hidden><h4>${p.stars ? 'Текущие характеристики' : 'Предпросмотр на 1★'}</h4><div class="ui06-statrows">${stats.map(([k,v])=>`<span>${k}</span><b>${v}</b>`).join('')}</div></section>
    <section class="ui06-pane" id="ui06-pane-sources" role="tabpanel" aria-labelledby="ui06-tab-sources" hidden><h4>Где получить и использовать</h4><div class="srcs">${rows.join('')}</div></section>
    </section></div><footer class="ui06-dossier-foot">${INFO_BACK ? `<button type="button" class="btn" data-ibk="1">‹ ${INFO_BACK.label}</button>` : ''}<button type="button" class="btn" data-iclose="1">К персонажу</button></footer></div></div>`;
  const root = $('#overlay2 .ui06-dossier');
  const select = key => {
    root.querySelectorAll('[data-ui06-tab]').forEach(b=>b.setAttribute('aria-selected',String(b.dataset.ui06Tab===key)));
    root.querySelectorAll('.ui06-pane').forEach(el=>{el.hidden=el.id!=='ui06-pane-'+key;});
  };
  root.querySelectorAll('[data-ui06-tab]').forEach(b=>b.addEventListener('click',()=>select(b.dataset.ui06Tab)));
}
function openInfo(key, keepScroll) {
  if(infoKey!==key)openInfo.ixMemory=null;
  infoKey = key;
  if(renderFindResource(key))return;
  const [kind, id] = key.split(':');
  let head = '', body = '', rows = [];
  if (kind === 'bio' && id && CH[id]) {
    const d = CH[id], p = prog(id);
    head = `<div class="ihead"><span class="biofig">${figureSVG(d, true)}</span><div><h3>${d.n}</h3><div class="crole">${d.f.map(f => FACTIONS[f].n).join(' · ')} · ${ROLES[d.role]}${d.prof ? ' · ' + d.prof : ''}${d.leader ? ' · лидер' : ''}</div><div class="stars" style="margin-top:4px">${p.stars ? starStr(p.stars) : '<span class="lockd">не открыт</span>'}</div></div></div>`;
    body = `<p class="biotext">${BIOS[id] || ''}</p>`;
    const app = NODES.map((n, i) => n.dlg && n.dlg.some(l => l[0] === id) ? i : -1).filter(i => i >= 0);
    if (app.length) rows = [navRow(ic('folio'), 'В сюжете кампаний', `Появляется в диалогах: ${app.slice(0, 8).map(i => nodeTitle(i)).join('; ')}${app.length > 8 ? ' и других' : ''}.`, go('camp', 'К кампаниям'))];
    rows.push(navRow(ic('shard'), 'Сторона', d.side === 'light' ? 'Светлая сторона: воюет в светлой кампании и в Хрониках.' : d.side === 'dark' ? 'Тёмная сторона: воюет в тёмной кампании и в Хрониках.' : 'Мыслящие машины: Хроники, рейд, испытания и Джихад.', ''));
    rows.push(navRow(ic('shard'), 'Осколки', p.stars ? `${amt('shard', p.shards)} в запасе` : `${amt('shard', p.shards + '/' + unlockNeed(d))} до открытия`, `<button class="btn mini" data-iswitch="shard:${id}">Найти осколки</button>`));
    openHeroDossier(id, d, p, rows); return;
  } else if (kind === 'shard' && id && CH[id]) {
    const d = CH[id], p = prog(id), need = p.stars ? nextShards(p) : unlockNeed(d);
    head = `<div class="ihead">${portrait(d, 72, p.stars ? TIER_COL[p.gear] : null)}<div><h3>Осколки: ${d.n}</h3><div class="crole">${p.stars ? starStr(p.stars) : 'Персонаж не открыт'}</div></div></div>`;
    body = `<div class="fbar"><span>${p.stars ? (need ? `До ${p.stars + 1}★` : `Максимум звёзд · новые осколки → ${amt('wring', RING_RATE)} за штуку`) : 'До открытия'}</span><div class="gprog big"><i style="width:${need ? Math.min(100, p.shards / need * 100) : 100}%"></i></div><b class="mono">${amt('shard', need ? p.shards + '/' + need : p.shards)}</b></div>
      <div class="acts" style="margin-top:8px">${p.stars && need ? `<button class="btn ${p.shards >= need ? 'go' : ''}" data-star="${id}" ${p.shards >= need ? '' : 'disabled'}>Повысить до ${p.stars + 1}★<small>${amt('shard', need)} ${amt('sol', STAR_COST(p.stars))}</small></button>` : ''}${p.stars ? `<button class="btn" data-ishow="${id}">Карточка героя</button>` : ''}</div>`;
    pickSrc(NODES.map((n, i) => n.drops.includes(id) ? i : -1).filter(i => i >= 0)).forEach(i => { const k = NODES[i].drops.indexOf(id), ch = NODES[i].camp === 'C'; rows.push(campRow(i, k === 0 ? `шанс ${ch ? 60 : 50}% · до 2 осколков` : 'шанс 30% · 1 осколок')); });
    for (const sk of Object.keys(SHOPS)) for (const it of shopItems(sk)) if (it.kind === 'sh' && it.id === id) { const left = shopLeft(it);
      rows.push(navRow(ic(it.cur), SHOPS[sk].n, `${it.qty} осколков за ${amt(it.cur, it.price)} · у вас ${amt(it.cur, getRes(it.cur))}${it.lim ? ` · осталось сегодня ${left}` : ''}`, `<button class="btn mini" data-buy="${it.key}" ${getRes(it.cur) >= it.price && left !== 0 ? '' : 'disabled'}>Купить ${it.qty}<small>${amt(it.cur, it.price)}</small></button><button class="btn mini" data-shoptab="${sk}">В лавку</button>`)); }
    if (id === 'margot' || id === 'yue') rows.push(navRow(ic('shard'), id === 'margot' ? 'Шёлковые нити' : 'Цена клятвы', 'Сюжетное событие с уровня аккаунта 40: 20/30/50 за первые три победы, затем до 5 повторов III этапа по 2 осколка в день.', '<button class="btn mini" data-goto="story_events">К событию</button>'));
    if (d.legendary && JOURNEYS[d.id]) rows.push(navRow(ic('shard'), `Путешествие «${JOURNEYS[d.id].t}»`, 'Первое прохождение каждого из пяти ярусов: 20, 40, 60, 90 и 120 осколков. Легенда открывается сразу на 7★, когда собраны все 330.', goLeg(d.id, 'К путешествию')));
    if (d.conquest || ['robot', 'cymek'].includes(d.id)) rows.push(navRow(ic('shard'), 'Джихад', d.conquest ? 'Осколки Эразма — только в сундуках шкалы наград Джихада: до 140 за неделю на сложном уровне. Открывается сразу на 7★ (330 осколков).' : 'Осколки в сундуках Джихада и за бои в секторе «Коррин».', go('conq', 'К Джихаду')));
  } else if (kind === 'need' && id) {
    const en = id, cost = +(key.split(':')[2] || 0), have = enGet(en), cand = en === 'candle', n = cand ? crefillN() : refillN(), c = cand ? crefillCost() : refillCost(), amtN = cand ? CANDLE_REFILL : REFILL_AMT, R = RES_INFO[en];
    tickWater();
    head = `<div class="ihead"><span class="bigico">${ic(en)}</span><div><h3>Не хватает ${cand ? 'Огней Хроник' : 'Воды'}</h3><div class="mono" style="font-size:15px">Нужно ${cost} · у вас ${have}/${cand ? CMAX() : WMAX()}</div></div></div>`;
    body = `<p class="sub" style="margin:12px 0 0">Запас восстанавливается сам, но можно пополнить его прямо сейчас за камни су. Цена удваивается после каждого третьего пополнения и сбрасывается в полночь; не больше ${REFILL_MAX} пополнений в день.</p>
      <div class="kv" style="margin-top:10px"><span>Пополнений сегодня</span><div>${n} из ${REFILL_MAX}</div><span>Следующее</span><div>${n >= REFILL_MAX ? 'лимит исчерпан' : `+${amtN} за ${amt('cry', c)}`}</div><span>Камни су</span><div>${amt('cry', S.cry)}</div></div>
      <div class="acts" style="margin-top:10px">${n >= REFILL_MAX ? '<span class="lockd">Возвращайтесь завтра — лимит обновится в полночь</span>' : `<button class="btn ${S.cry >= c ? 'go' : 'lack'}" data-refill="${cand ? 'candle' : '1'}">Пополнить +${amtN}<small>${amt('cry', c)}</small></button>`}${have >= cost ? '<span class="qok">✓ Теперь хватает</span>' : ''}</div>`;
    rows = [navRow(ic('cry'), 'Камни су', `У вас ${amt('cry', S.cry)}.`, `<button class="btn mini" data-iswitch="cry">Где взять</button>`)];
  } else if (kind === 'gegear' && id && ITEMS[id]) {
    const it = ITEMS[id];
    head = `<div class="ihead">${itemIcon(it,72)}<div><h3>Готовое снаряжение: ${it.n}</h3><div class="sub">В инвентаре: ${S.gearOwned?.[id] || 0} · устанавливается сразу без сборки</div></div></div>`;
    rows = itemSourceRows(it, null, 'complete');
    if (!rows.length) body = '<p class="sub">Готовый предмет не выпадает в боях. Соберите его из компонентов.</p>';
  } else if (kind === 'gefrag' && key.startsWith('gefrag:')) {
    const frag = key.slice('gefrag:'.length);
    const it = ITEMS[frag.split(':')[1]];
    if (!it) return;
    const part = frag.split(':')[2];
    const names = {core:'Сердечник',lens:'Линза',frame:'Каркас',fitting:'Крепление',lining:'Подкладка',seal:'Печать'};
    head = `<div class="ihead">${itemIcon(it,72)}<div><h3>Фрагменты: ${names[part] || part}</h3><div class="sub">${it.n} · в запасе ${S.inv[frag] || 0}; старые универсальные ${S.inv[it.id] || 0}</div></div></div>`;
    rows = itemSourceRows(it, frag, 'fragment');
  } else if (kind === 'frag' && id && ITEMS[id]) {
    const it = ITEMS[id], have = S.inv[id] || 0, who = [];
    for (const cid of ROSTER_IDS) { const p = prog(cid); if (!p.stars) continue; gearPlan(cid, p.gear).forEach((x, k) => { if (x === id && !p.eq[k]) who.push(cid); }); }
    head = `<div class="ihead">${itemIcon(it, 72)}<div><h3>${it.n}</h3><div style="color:${TIER_COL[it.t]};font-size:12px;text-transform:uppercase;letter-spacing:.12em">${TIER_NAME[it.t]} · уровень ${ROMAN[it.t]}</div></div></div>`;
    body = `<div class="fbar"><span>Фрагменты</span><div class="gprog big"><i style="width:${Math.min(100, have / FRAG_NEED[it.t] * 100)}%"></i></div><b class="mono">${amt('frag', have + '/' + FRAG_NEED[it.t])}</b></div>
      <p class="sub" style="margin:10px 0 0">Предмет собирается из ${FRAG_NEED[it.t]} фрагментов, ${amt('sol', CRAFT(it.t).sol)} и ${amt('pl', CRAFT(it.t).pl)}. Сборка — в карточке героя, по ячейке снаряжения.</p>
      ${who.length ? `<div class="cdrow" style="margin-top:10px"><span class="lbl">Нужен героям</span><div class="cdenemy">${who.slice(0, 8).map(c => `<button class="whob" data-ishow="${c}">${portrait(CH[c], 40, TIER_COL[prog(c).gear])}<span>${CH[c].sn}</span></button>`).join('')}</div></div>` : ''}`;
    rows = itemSourceRows(it);
  } else {
    const R = RES_INFO[kind]; if (!R) return;
    const bal = { ...Object.fromEntries(Object.keys(MEM_MATS).map(k => [k, S[k] || 0])), water: `${S.water}/${WMAX()}`, sol: S.solari, pl: S.plast, teeth: S.teeth, cry: S.cry, folio: S.folio, seal: S.seal, wol: S.wol, candle: `${S.candle}/${CMAX()}`, rid: S.rid }[kind];
    head = `<div class="ihead"><span class="bigico">${ic(kind)}</span><div><h3>${R.n}</h3>${bal !== undefined ? `<div class="mono" style="font-size:15px">У вас: ${typeof bal === 'number' ? fmt(bal) : bal}</div>` : ''}</div></div>`;
    body = `<p class="sub" style="margin:12px 0 0">${R.d}</p>`;
    if (kind === 'candle') {
      tickWater(); const c = crefillCost(), lim = crefillN() >= REFILL_MAX;
      body += `<div class="kv" style="margin-top:10px"><span>Пополнений сегодня</span><div>${crefillN()} из ${REFILL_MAX}</div></div><div class="acts" style="margin-top:10px">${lim ? '<span class="lockd">Лимит на сегодня исчерпан</span>' : `<button class="btn ${S.cry >= c ? 'go' : 'lack'}" data-refill="candle">Пополнить +${CANDLE_REFILL}<small>${amt('cry', c)}</small></button>`}</div>`;
      rows = [navRow(ic('candle'), 'Куда тратить', 'Бои и симуляции Хроник Дюны.', `<button class="btn mini" data-ctab="C">К хроникам</button>`)];
    }
    if (MEM_MATS[kind]?.family === 'artifact') rows = [
      navRow(ic('ix_plate'), 'Утилизатор Икса', 'Перерабатывайте доступное снаряжение в артефакты. Личные резервы экипировки защищены.', '<button class="btn mini" data-ixenter="1">В мастерскую</button>'),
      navRow(wormIco(), 'Рейд Шаи-Хулуда', 'Артефакты за прохождение рейдов разных сложностей.', go('raid', 'К рейду')),
      navRow(ic('teeth'), 'Лавки', 'Ограниченные наборы за зубы червя и водяные кольца.', go('shop', 'В лавку'))];
    if (MEM_MATS[kind]?.family === 'signal') {
      const cfg = SIGNAL_NODES[kind];
      const missions = pickSrc(NODES.map((n, i) => i).filter(i => {
        const n = NODES[i]; return cfg.camps.includes(n.camp) && n.lvl >= (cfg.minLvl || 0) &&
          n.c + 1 >= (cfg.minChapter || 1) && n.c + 1 <= (cfg.maxChapter || 99);
      }));
      rows = missions.map(i => campRow(i, 'шанс '+ Math.round(cfg.chance*100)+'%, с гарантией после серии неудач'));
      rows.push(navRow(ic('rid'), 'Лавка хроник', 'Ограниченная покупка за ридулианские кристаллы.', '<button class="btn mini" data-shoptab="chron">В лавку</button>'));
      rows.push(navRow(ic('jt'), 'Джихад', 'Награды за элитных врагов и боссов.', go('conq','К Джихаду')));
    }
    if (kind === 'rid') rows = [navRow(ic('candle'), 'Хроники Дюны', '8–15 за каждую победу и симуляцию.', `<button class="btn mini" data-ctab="C">К хроникам</button>`), navRow(ic('rid'), 'Где тратить', 'Лавка хроник.', `<button class="btn mini" data-shoptab="chron">В лавку хроник</button>`)];
    if (kind === 'water') {
      tickWater();
      const next = S.water < WMAX() ? Math.ceil(WATER_SEC - (Date.now() - S.waterTs) / 1000) : null, c = refillCost();
      body += `<div class="kv" style="margin-top:10px"><span>Восстановление</span><div>${next ? `+1 через ${next} с, до полной — ${Math.ceil((WMAX() - S.water) * WATER_SEC / 60)} мин` : 'запас полон'}</div><span>Пополнений сегодня</span><div>${refillN()} из ${REFILL_MAX}</div></div>
        <div class="acts" style="margin-top:10px">${refillN() >= REFILL_MAX ? '<span class="lockd">Лимит на сегодня исчерпан</span>' : `<button class="btn ${S.cry >= c ? 'go' : 'lack'}" data-refill="1">Пополнить +${REFILL_AMT}<small>${amt('cry', c)}</small></button>`}</div>`;
      rows = [navRow(ic('cry'), 'Камни су', `У вас ${amt('cry', S.cry)}. Где взять — в описании камней су.`, `<button class="btn mini" data-iswitch="cry">Подробнее</button>`), navRow(ic('water'), 'Куда тратить', 'Бои и симуляции кампании.', go('camp', 'К кампании'))];
    }
    if (kind === 'folio') rows = [navRow(ic('water'), 'Кампания', '1–2 за каждую победу и симуляцию.', go('camp', 'К кампании')), navRow(wormIco(), 'Рейд', 'До 45 за рейд в зависимости от урона.', go('raid', 'К рейду')), navRow(ic('teeth'), 'Лавка сиетча', '5 фолиантов за 40 зубов.', go('shop', 'В лавку'))];
    if (kind === 'seal') rows = [navRow(ic('water'), 'Кампания', 'Одна печать за первое прохождение каждого узла на 3★. В подходящих узлах — 4% за победу и симуляцию, в Хрониках — 8%.', go('camp', 'К кампании')), navRow(wormIco(), 'Рейд', 'Недельный максимум: до 5 печатей по достигнутому ярусу. При повышении яруса — разница; частичная награда учитывается в лимите.', go('raid', 'К рейду')), navRow(ic('shard'), 'Путешествие', 'Одна печать за первое прохождение каждого яруса.', go('legend', 'К путешествию')), navRow(ic('teeth'), 'Лавка сиетча', 'До семи печатей в неделю за 300 зубов каждая.', go('shop', 'В лавку')), navRow(ic('seal'), 'Ежедневные задания и календарь', 'Ежедневный сундук и 15-й день календаря.', go('daily', 'К заданиям')), navRow(ic('folio'), 'Испытания', 'Шанс в испытании материалов навыков начиная со второго яруса.', go('trial', 'К испытаниям')), navRow(ic('seal'), 'Джихад', 'Лавка и два последних сундука шкалы наград.', go('conq', 'К Джихаду'))];
    if (kind === 'wol') rows = [navRow(wormIco(), 'Рейд', 'Недельный максимум: 1 на Т3–Т4, 2 на Т5–Т6. При повышении яруса — разница.', go('raid', 'К рейду')), navRow(ic('shard'), 'Путешествие', 'По одной за первое прохождение ярусов 3 и 5.', go('legend', 'К путешествию')), navRow(ic('wol'), 'Испытания', 'Шанс 6% на пятом ярусе испытания материалов.', go('trial', 'К испытаниям')), navRow(ic('wol'), 'Джихад', 'Последний сундук обычной и высокой сложности.', go('conq', 'К Джихаду')), navRow(ic('wol'), 'Календарь', 'Последний день месяца.', go('daily', 'К заданиям'))];
    if (kind === 'sol') rows = [navRow(ic('water'), 'Кампания', '500–3 250 за победу, в том числе в симуляциях.', go('camp', 'К кампании')), navRow(wormIco(), 'Рейд', 'До 75 000 за рейд в зависимости от урона.', go('raid', 'К рейду')), navRow(ic('teeth'), 'Лавка сиетча', '5 000 за 50 зубов червя.', go('shop', 'В лавку')), navRow(ic('shard'), 'Путешествие', '2 000 за повторное прохождение яруса.', go('legend', 'К путешествию'))];
    if (kind === 'pl') rows = [navRow(ic('water'), 'Кампания', '1–3 за победу.', go('camp', 'К кампании')), navRow(wormIco(), 'Рейд', 'До 36 за рейд.', go('raid', 'К рейду')), navRow(ic('teeth'), 'Лавка сиетча', '5 пластали за 80 зубов.', go('shop', 'В лавку'))];
    if (kind === 'teeth') rows = [navRow(wormIco(), 'Рейд «Шаи-Хулуд»', 'До 3 200 зубов за победу.', go('raid', 'К рейду')), navRow(ic('teeth'), 'Где тратить', 'Лавка сиетча: осколки героев, фрагменты III–V, материалы.', go('shop', 'В лавку'))];
    if (kind === 'cry') rows = [navRow(ic('water'), 'Кампания', `+${CRY_WIN} за каждую победу и симуляцию, +${CRY_3STAR} за первое прохождение узла на 3★.`, go('camp', 'К кампании')), navRow(wormIco(), 'Рейд', 'До 240 за победу.', go('raid', 'К рейду')), navRow(ic('shard'), 'Путешествие', `+${CRY_JOURNEY} за первое прохождение яруса.`, go('legend', 'К путешествию')), navRow(ic('water'), 'Где тратить', `Пополнение Воды: +${REFILL_AMT} за ${refillCost()} камней су.`, `<button class="btn mini" data-iswitch="water">Пополнить Воду</button>`)];
    if (kind === 'shard') rows = [navRow(ic('shard'), 'Персонажи', 'Откройте карточку героя и нажмите «Найти осколки».', go('squad', 'К персонажам'))];
    if (kind === 'frag') rows = [navRow(ic('frag'), 'Снаряжение', 'Откройте карточку героя и нажмите на ячейку снаряжения.', go('squad', 'К персонажам'))];
  }
  const prev = $('#overlay2 .sheet') ? $('#overlay2 .sheet').scrollTop : 0;
  $('#overlay2').innerHTML = `<div class="detail info-layer" data-iclose="1"><div class="sheet infosheet" role="dialog" aria-modal="true">
    ${INFO_BACK ? `<button class="ibk" data-ibk="1">‹ ${INFO_BACK.label}</button>` : ''}${head}${body}
    ${rows.length ? `<p class="chap" style="margin-top:18px">${kind === 'bio' ? 'Подробнее' : kind === 'shard' && id || kind === 'frag' && id ? 'Где найти' : 'Где взять'}</p><div class="srcs">${rows.join('')}</div>` : ''}
    <div class="acts"><button class="btn" data-iclose="1" style="margin-left:auto">Закрыть</button></div>
  </div></div>`;
  document.querySelectorAll('#overlay2 canvas[data-scene]').forEach(sceneThumb);
  if (keepScroll) $('#overlay2 .sheet').scrollTop = prev;
}
function closeInfo(silent) {
  openInfo.ixMemory=null;
  if(!silent)openInfo.resetFind();
  const back = INFO_BACK, h = INFO_ON_CLOSE; INFO_BACK = null; INFO_ON_CLOSE = null; if (h) h();
  if (back && !silent) { infoKey = null; return back.open(); }
  infoKey = null; $('#overlay2').innerHTML = ''; if (typeof renderNotes === 'function') setTimeout(renderNotes, 0);
  if (!silent) { if ($('#overlay .csheet') && detailCid) openDetail(detailCid); else if ($('#overlay .isheet') && itemCtx) openItem(itemCtx.cid, itemCtx.k); }
}

function set_infoKey(v) { return infoKey = v; }
export { campRow, pickSrc, goLeg, navRow, wormIco, go, itemSourceRows, infoKey, RES_INFO, openInfo, closeInfo, set_infoKey, infoBack, set_INFO_BACK, set_INFO_ON_CLOSE };
