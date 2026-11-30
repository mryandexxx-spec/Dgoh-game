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

// Lazily read current save and daily offers. No mutation, regeneration, RNG
// or purchase authority here. UI R6 will consume this in FIND-D.
function findLiveSources(kind,id) {
  const ref=resourceRef(kind,id);
  const offers=Object.keys(SHOPS).flatMap(market=>marketOffers(shopItems(market),shopLeft,getRes).map(o=>({...o,market})));
  const table = findTableSources(ref,{nodes:NODES,items:ITEMS,recipeFor,gearSources,nodeOpen,nodeTitle,nodeCost,nodeEn,
    nodeItems:NODE_ITEMS,completeNodeItems:COMPLETE_NODE_ITEMS,completeRate:COMPLETE_RATE,nodeChance,
    campRewardBase,campShardRule,campSealChance,campRidRange,campSignalRule,cryWin:CRY_WIN,cryThreeStar:CRY_3STAR},
    {cleared:S.cleared,sealClaim:S.sealClaim,cryClaim:S.cryClaim,balance:getRes,offers});
  return resolveSources(ref,[()=>table,()=>openInfo.findExtraSources?.(ref) ?? []],{});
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
  let name,have,need=null,conversion=null;
  if(kind==='shard'){
    const p=S.roster?.[id];if(!CH[id]||!p)return null;
    name=CH[id].n;have=p.shards;need=p.stars?nextShards(p):unlockNeed(CH[id]);
    if(p.stars===7)conversion=RING_RATE;
  }else if(kind==='gear'){
    if(!Object.prototype.hasOwnProperty.call(ITEMS,id))return null;
    name=ITEMS[id].n;have=S.gearOwned?.[id]||0;
  }else if(kind==='fragment'){
    const itemId=id.startsWith('frag:')?id.split(':')[1]:id;
    const it=ITEMS[itemId], recipe=recipeFor(itemId);
    if(!it||!recipe)return null;
    const part=recipe.parts?.find(p=>p.materials[0].id===id);
    if(recipe.parts?!part:recipe.materials[0].id!==id)return null;
    name=it.n+(part?' · '+part.name:' · фрагменты');
    have=S.inv?.[id]||0;need=part?part.materials[0].count:recipe.materials[0].count;
  }else{
    const R=RES_INFO[id]||MEM_MATS[id];
    if(!R)return null;name=R.n;have=getRes(id);
  }
  return {ref,name,have,need,conversion,sources:findLiveSources(kind,id)};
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
function infoBack() { const b = INFO_BACK; INFO_BACK = null; infoKey = null; if (b) b.open(); }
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
  infoKey = key;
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
    if (kind === 'folio') rows = [navRow(ic('water'), 'Кампания', '1–2 за каждую победу и симуляцию.', go('camp', 'К кампании')), navRow(wormIco(), 'Рейд', 'До 40 за рейд в зависимости от урона.', go('raid', 'К рейду')), navRow(ic('teeth'), 'Лавка сиетча', '5 фолиантов за 40 зубов.', go('shop', 'В лавку'))];
    if (kind === 'seal') rows = [navRow(ic('water'), 'Кампания', 'Одна печать за первое прохождение каждого узла на 3★. В подходящих узлах — 4% за победу и симуляцию, в Хрониках — 8%.', go('camp', 'К кампании')), navRow(wormIco(), 'Рейд', 'Недельный максимум: 2 на Т1, 3 на Т2, 5 на Т3. При повышении яруса — разница; частичная награда учитывается в лимите.', go('raid', 'К рейду')), navRow(ic('shard'), 'Путешествие', 'Одна печать за первое прохождение каждого яруса.', go('legend', 'К путешествию')), navRow(ic('teeth'), 'Лавка сиетча', 'Одна печать в день за 300 зубов.', go('shop', 'В лавку')), navRow(ic('seal'), 'Ежедневные задания и календарь', 'Ежедневный сундук и 15-й день календаря.', go('daily', 'К заданиям')), navRow(ic('folio'), 'Испытания', 'Шанс в испытании материалов навыков начиная со второго яруса.', go('trial', 'К испытаниям')), navRow(ic('seal'), 'Джихад', 'Лавка и два последних сундука шкалы наград.', go('conq', 'К Джихаду'))];
    if (kind === 'wol') rows = [navRow(wormIco(), 'Рейд', 'Недельный максимум: 1 на Т2, 2 на Т3. При повышении яруса — разница.', go('raid', 'К рейду')), navRow(ic('shard'), 'Путешествие', 'По одной за первое прохождение ярусов 3 и 5.', go('legend', 'К путешествию')), navRow(ic('wol'), 'Испытания', 'Шанс 6% на пятом ярусе испытания материалов.', go('trial', 'К испытаниям')), navRow(ic('wol'), 'Джихад', 'Последний сундук обычной и высокой сложности.', go('conq', 'К Джихаду')), navRow(ic('wol'), 'Календарь', 'Последний день месяца.', go('daily', 'К заданиям'))];
    if (kind === 'sol') rows = [navRow(ic('water'), 'Кампания', '500–3 250 за победу, в том числе в симуляциях.', go('camp', 'К кампании')), navRow(wormIco(), 'Рейд', 'До 60 000 за рейд в зависимости от урона.', go('raid', 'К рейду')), navRow(ic('teeth'), 'Лавка сиетча', '5 000 за 50 зубов червя.', go('shop', 'В лавку')), navRow(ic('shard'), 'Путешествие', '2 000 за повторное прохождение яруса.', go('legend', 'К путешествию'))];
    if (kind === 'pl') rows = [navRow(ic('water'), 'Кампания', '1–3 за победу.', go('camp', 'К кампании')), navRow(wormIco(), 'Рейд', 'До 30 за рейд.', go('raid', 'К рейду')), navRow(ic('teeth'), 'Лавка сиетча', '5 пластали за 80 зубов.', go('shop', 'В лавку'))];
    if (kind === 'teeth') rows = [navRow(wormIco(), 'Рейд «Шаи-Хулуд»', 'До 1 500 зубов за рейд плюс бонус за убийство червя.', go('raid', 'К рейду')), navRow(ic('teeth'), 'Где тратить', 'Лавка сиетча: осколки героев, фрагменты III–V, материалы.', go('shop', 'В лавку'))];
    if (kind === 'cry') rows = [navRow(ic('water'), 'Кампания', `+${CRY_WIN} за каждую победу и симуляцию, +${CRY_3STAR} за первое прохождение узла на 3★.`, go('camp', 'К кампании')), navRow(wormIco(), 'Рейд', 'До 300 за рейд плюс бонус за убийство червя.', go('raid', 'К рейду')), navRow(ic('shard'), 'Путешествие', `+${CRY_JOURNEY} за первое прохождение яруса.`, go('legend', 'К путешествию')), navRow(ic('water'), 'Где тратить', `Пополнение Воды: +${REFILL_AMT} за ${refillCost()} камней су.`, `<button class="btn mini" data-iswitch="water">Пополнить Воду</button>`)];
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
  const back = INFO_BACK, h = INFO_ON_CLOSE; INFO_BACK = null; INFO_ON_CLOSE = null; if (h) h();
  if (back && !silent) { infoKey = null; return back.open(); }
  infoKey = null; $('#overlay2').innerHTML = ''; if (typeof renderNotes === 'function') setTimeout(renderNotes, 0);
  if (!silent) { if ($('#overlay .csheet') && detailCid) openDetail(detailCid); else if ($('#overlay .isheet') && itemCtx) openItem(itemCtx.cid, itemCtx.k); }
}

function set_infoKey(v) { return infoKey = v; }
export { campRow, pickSrc, goLeg, navRow, wormIco, go, itemSourceRows, infoKey, RES_INFO, openInfo, closeInfo, set_infoKey, infoBack, set_INFO_BACK, set_INFO_ON_CLOSE };
