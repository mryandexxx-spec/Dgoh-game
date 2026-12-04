// ui/views/trials.js — строки 4681–4809 монолита (src/app.js прохода 1). Сгенерировано tools/modularize.mjs; дальше правится вручную.
import '../hero-window.js'; // порядок исполнения — UI связывает UI, не logic → UI
import '../../logic/trials.js'; // порядок исполнения
import { RW_TITLE, rwTile, tileize } from '../reward-tiles.js';
import { statInc } from '../../logic/stat-counters.js';
import { openSquadSel } from '../overlays/squad-select.js';
import { accXP, fragLines, giveRewards, rewardWin } from '../rewards.js';
import { render } from '../router.js';
import { S, set_view } from '../../core/state.js';
import { loadSave, persist } from '../../core/save.js';
import { grantFrags } from '../../logic/gear.js';
import { ROMAN } from '../../logic/economy.js';
import { portrait } from '../../render2d/figures.js';
import { living } from '../../logic/battle/engine.js';
import { CH } from '../../data/chars.js';
import { TR, TRIALS, TRIAL_LVL, TRIAL_RUNS, TRIAL_ST, TRIAL_SQ, trialOk, tierOpen, trialBest3, trialLeft, trialOpen, trialRoll, trialRunsToday, trialStars } from '../../logic/trials.js';
import { fmt, ic } from '../../core/format.js';
import { $ } from '../../core/dom.js';
import { starStr } from '../common.js';

import { assetUrl } from '../../assets/models.js';
import { dailyRewardIcon } from '../calendar-icons.js';
import { prog } from '../../logic/progress.js';

const TRIAL_LAYER_VARS = {"--trials-art-0": "ui/trials/layer-84706db316.webp", "--trials-art-1": "ui/shop/button-primary.png", "--trials-art-2": "ui/shop/button-disabled.png", "--trials-art-3": "ui/shop/slab.png", "--trials-art-4": "ui/trials/layer-fffc622062.webp", "--trials-art-5": "ui/shop/shadow.png", "--trials-art-6": "ui/roster/r5-niche.png", "--trials-art-7": "ui/trials/layer-4efd6be520.png"};
const TRIAL_SYMBOLS = "<svg xmlns=\"http://www.w3.org/2000/svg\" style=\"position:absolute;width:0;height:0\" aria-hidden=\"true\"><defs><linearGradient id=\"trials-symbol-gold\" x1=\"0\" y1=\"0\" x2=\"1\" y2=\"1\"><stop offset=\"0.0\" stop-color=\"#f4dda3\"/><stop offset=\"0.5\" stop-color=\"#c29350\"/><stop offset=\"1.0\" stop-color=\"#694221\"/></linearGradient><linearGradient id=\"trials-symbol-steel\" x1=\"0\" y1=\"0\" x2=\"1\" y2=\"1\"><stop offset=\"0.0\" stop-color=\"#dfe5df\"/><stop offset=\"0.5\" stop-color=\"#849395\"/><stop offset=\"1.0\" stop-color=\"#344149\"/></linearGradient><linearGradient id=\"trials-symbol-ivory\" x1=\"0\" y1=\"0\" x2=\"1\" y2=\"1\"><stop offset=\"0.0\" stop-color=\"#fff1c8\"/><stop offset=\"0.5\" stop-color=\"#d1b68a\"/><stop offset=\"1.0\" stop-color=\"#8e6e44\"/></linearGradient><linearGradient id=\"trials-symbol-aqua\" x1=\"0\" y1=\"0\" x2=\"1\" y2=\"1\"><stop offset=\"0.0\" stop-color=\"#c8eee5\"/><stop offset=\"0.5\" stop-color=\"#5ba8a6\"/><stop offset=\"1.0\" stop-color=\"#215059\"/></linearGradient>\n<symbol id=\"trials-symbol-folio\" viewBox=\"0 0 48 48\"><path d=\"M5.8 12.5 22 15.8 25 16.9 42.2 12v26.2L25 42l-3.5-.6-15.7-3.6Z\" fill=\"#3f261c\" stroke=\"#b78650\" stroke-width=\"2\"/><path d=\"M8.6 9.8c5.8-1 11.6.7 15.4 4.6 4.4-3.8 10.3-5.6 15.4-4.6v25c-5.4-1-11.1.9-15.4 4.9-4.4-4-10.1-5.9-15.4-4.9Z\" fill=\"url(#trials-symbol-ivory)\" stroke=\"#f4ddb1\" stroke-width=\"1.2\"/><path d=\"M24 14.4v25.3\" stroke=\"#986b41\" stroke-width=\"2\"/><path d=\"M12.5 15c3.5-.2 6.4.6 8.5 2.2M12.5 19c3.4 0 6.3.7 8.3 2.3M12.5 23c3.6.1 6.4 1 8.3 2.4M12.5 27c3.4.4 5.6.9 7.6 2.3M27.2 17.2c2.4-1.5 5.4-2.2 8.6-2.2M27.2 21.3c2.3-1.4 5.2-2 8.5-2M27.2 25.4c2.4-1.5 5.2-2 8.5-2.2\" fill=\"none\" stroke=\"#8f633e\" stroke-width=\"1\"/><path d=\"m33.7 7.5 2.6 4.3-2.3 7.1-2-5Z\" fill=\"#b33e29\" stroke=\"#f8c36f\" stroke-width=\".8\"/></symbol><symbol id=\"trials-symbol-tank\" viewBox=\"0 0 48 48\"><path d=\"M24 3 43 12v14q-1 11-19 19Q6 37 5 26V12Z\" fill=\"url(#trials-symbol-gold)\" stroke=\"#e5c694\"/><path d=\"M24 8 37 15v11Q36 34 24 40 12 34 11 26V15Z\" fill=\"url(#trials-symbol-steel)\" stroke=\"#c6d2d0\"/><path d=\"M24 9v30L12 27V15Z\" fill=\"#5c6869\"/><path d=\"M17 19h14v4H17zM21 15h6v19h-6z\" fill=\"#e2d5a5\"/></symbol><symbol id=\"trials-symbol-att\" viewBox=\"0 0 48 48\"><g stroke=\"#ac8c55\" stroke-width=\".8\"><path d=\"M5 4 15 8l23 24-5 5L10 15Z\" fill=\"url(#trials-symbol-steel)\"/><path d=\"M43 4 33 8 10 32l5 5 23-22Z\" fill=\"url(#trials-symbol-steel)\"/><path d=\"M8 28 20 40l-4 4L4 32ZM40 28 28 40l4 4 12-12Z\" fill=\"url(#trials-symbol-gold)\"/><path d=\"M10 35 5 40l3 3 6-6M38 35l5 5-3 3-6-6\" fill=\"#795436\"/></g></symbol><symbol id=\"trials-symbol-sup\" viewBox=\"0 0 48 48\"><path d=\"M24 3 42 13v22L24 45 6 35V13Z\" fill=\"url(#trials-symbol-gold)\" stroke=\"#d9c090\"/><path d=\"M24 9 36 16v16l-12 7-12-7V16Z\" fill=\"#394d4b\" stroke=\"#9db2a4\"/><circle cx=\"24\" cy=\"24\" r=\"10\" fill=\"url(#trials-symbol-aqua)\" stroke=\"#a8d7ce\"/><path d=\"M24 16v16M16 24h16\" stroke=\"#e8f4dc\" stroke-width=\"3\"/></symbol><symbol id=\"trials-symbol-sol\" viewBox=\"0 0 48 48\"><g stroke=\"#e8ba6e\" stroke-width=\".8\"><ellipse cx=\"28\" cy=\"35\" rx=\"17\" ry=\"8\" fill=\"#6d3c18\"/><path d=\"M11 24v11q17 15 34 0V24\" fill=\"url(#trials-symbol-gold)\"/><ellipse cx=\"28\" cy=\"24\" rx=\"17\" ry=\"8\" fill=\"url(#trials-symbol-gold)\"/><path d=\"M11 17v8q17 15 34 0v-8\" fill=\"url(#trials-symbol-gold)\"/><ellipse cx=\"28\" cy=\"17\" rx=\"17\" ry=\"8\" fill=\"url(#trials-symbol-gold)\"/><ellipse cx=\"28\" cy=\"17\" rx=\"12\" ry=\"5\" fill=\"#84501e\"/><circle cx=\"16\" cy=\"29\" r=\"14\" fill=\"url(#trials-symbol-gold)\"/><circle cx=\"16\" cy=\"29\" r=\"10.8\" fill=\"#72501e\"/><path d=\"M10 29q0-6 6 0t6 0q0 6-6 0t-6 0Z\" fill=\"none\" stroke=\"#ffe0a2\" stroke-width=\"2\"/></g></symbol><symbol id=\"trials-symbol-pl\" viewBox=\"0 0 48 48\"><path d=\"m5.8 22 17.6-8.5L41 22.4v12.3L23.7 44l-17.9-9Z\" fill=\"#475057\" stroke=\"#8d9b98\" stroke-width=\"1.6\"/><path d=\"M5.8 22 23.4 13.5 41 22.4l-17.3 9.4Z\" fill=\"url(#trials-symbol-steel)\" stroke=\"#e0e9db\" stroke-width=\"1.6\"/><path d=\"M23.7 31.8V44M41 22.4v12.3L23.7 44V31.8Z\" fill=\"#36424c\" stroke=\"#88999f\" stroke-width=\"1.3\"/><path d=\"m8.6 29.5 13.5 6.8M28 35.6l9-4.9M8.6 33.4l13.5 6.7\" stroke=\"#bdc9c4\" stroke-width=\"1\"/><path d=\"M15.3 8.2h17.3l-4.4 6.3H11Z\" fill=\"url(#trials-symbol-gold)\" stroke=\"#d0ac71\" stroke-width=\".8\"/></symbol><symbol id=\"trials-symbol-frem\" viewBox=\"0 0 48 48\"><path d=\"M24 3 44 15v21L24 46 4 36V15Z\" fill=\"#88643f\" stroke=\"#d4b081\"/><path d=\"M24 9 38 18v15L24 40 10 33V18Z\" fill=\"#372d23\"/><path d=\"M10 33 19 18l7 10 7-13 6 19Z\" fill=\"url(#trials-symbol-ivory)\" stroke=\"#ae8f64\"/><path d=\"M12 38h24\" stroke=\"#d5ba91\"/></symbol><symbol id=\"trials-symbol-hark\" viewBox=\"0 0 48 48\"><path d=\"M24 3 43 12v23L24 45 5 35V12Z\" fill=\"url(#trials-symbol-steel)\" stroke=\"#b5a99d\"/><path d=\"M24 8 37 15v17l-13 8-13-8V15Z\" fill=\"#25262a\"/><path d=\"M12 15 24 32 36 15 30 35H18Z\" fill=\"#a84e40\" stroke=\"#c47c69\"/><path d=\"M24 12v21\" stroke=\"#d9a293\" stroke-width=\"1.2\"/></symbol><symbol id=\"trials-symbol-shard\" viewBox=\"0 0 48 48\"><path d=\"M24 3 41 18 31 44H15L7 18Z\" fill=\"url(#trials-symbol-aqua)\" stroke=\"#bbd9d4\"/><path d=\"M24 3v41L7 18h34L31 44\" fill=\"none\" stroke=\"#d8f3ec\" stroke-width=\".8\"/><path d=\"M24 3 30 18 24 44 14 18Z\" fill=\"#d5f3e7\" opacity=\".4\"/></symbol><symbol id=\"trials-symbol-seal\" viewBox=\"0 0 48 48\"><path d=\"m10 5.7 5.5 6.3M38 5.7 32.5 12\" stroke=\"#b76e36\" stroke-width=\"2.5\"/><path d=\"M24 5.2 26.1 10l5.1-1-1.1 5.2 5.2 2.3-4.7 2.7-6.6-2.5-6.4 2.5-4.8-2.7 5.2-2.3L17 9l4.9 1Z\" fill=\"url(#trials-symbol-gold)\" stroke=\"#ffdf9e\" stroke-width=\"1.1\"/><path d=\"M24 12c-9.3 0-15.3 7.5-15.3 16.5S14.7 44 24 44s15.3-6.4 15.3-15.5S33.3 12 24 12Z\" fill=\"#65221d\" stroke=\"#e7a25d\" stroke-width=\"2\"/><circle cx=\"24\" cy=\"27.9\" r=\"11.4\" fill=\"#9e332b\" stroke=\"#e8a85f\" stroke-width=\"1.5\"/><circle cx=\"24\" cy=\"27.9\" r=\"8.5\" fill=\"none\" stroke=\"#5a1716\" stroke-width=\"1.2\"/><path d=\"m24 19.8 2.4 5.5 5.9.8-4.3 4.3 1.1 6-5.1-3-5.2 3 1-6-4.3-4.3 6-.8Z\" fill=\"url(#trials-symbol-gold)\" stroke=\"#fff3b8\" stroke-width=\".7\"/></symbol><symbol id=\"trials-symbol-water\" viewBox=\"0 0 48 48\"><path d=\"M18.5 6h11v7l4.9 5.4v17.5c0 4.1-3.5 7-7.5 7h-5.8c-4 0-7.4-2.9-7.4-7V18.4l4.8-5.4Z\" fill=\"#5c4b38\" stroke=\"#ddb478\" stroke-width=\"1.7\"/><path d=\"M17.5 18.9h13V36c0 2.5-1.6 4.1-4 4.1h-5c-2.5 0-4-1.6-4-4.1Z\" fill=\"url(#trials-symbol-aqua)\" stroke=\"#a0ecdc\" stroke-width=\".8\"/><path d=\"M19.8 19v14M27.7 18.9v19.2\" stroke=\"#edfaf0\" stroke-width=\"1.4\" opacity=\".6\"/><rect x=\"17.5\" y=\"4.5\" width=\"13\" height=\"5.3\" rx=\"1.4\" fill=\"url(#trials-symbol-gold)\" stroke=\"#f6d59b\" stroke-width=\".9\"/></symbol><symbol id=\"trials-symbol-teeth\" viewBox=\"0 0 48 48\"><path d=\"M7 10.4q4-4.5 12-2.3 4.3 1.1 7.1 5.6-2.9 2.8-4.1 7.9l-3 18.8q-2.7-6.6-5-10.6Q10 25.3 7 10.4Z\" fill=\"url(#trials-symbol-ivory)\" stroke=\"#765b41\" stroke-width=\"1.3\"/><path d=\"M25 11q6.8-4.4 15.6-.2-2.3 18.8-10.8 30.2L27.5 22Q26 15.8 25 11Z\" fill=\"url(#trials-symbol-ivory)\" stroke=\"#6b5038\" stroke-width=\"1.5\"/><path d=\"M28.4 13.4q6.2-2.9 9.7-1.2Q36 27.1 31 33.2\" fill=\"none\" stroke=\"#fffbe0\" stroke-width=\"2.1\" opacity=\".75\"/></symbol><symbol id=\"trials-symbol-wol\" viewBox=\"0 0 48 48\"><path d=\"M20 4h8v8l5 8v17q0 6-7 6h-4q-7 0-7-6V20l5-8Z\" fill=\"#153948\" stroke=\"#d1b078\" stroke-width=\"2\"/><path d=\"M18 22h12v15q0 3-4 3h-4q-4 0-4-3Z\" fill=\"url(#trials-symbol-aqua)\"/><rect x=\"18\" y=\"4\" width=\"12\" height=\"6\" rx=\"1\" fill=\"url(#trials-symbol-gold)\"/><path d=\"M24 22l2 5 5 1-4 4 1 5-4-3-4 3 1-5-4-4 5-1Z\" fill=\"#c7f5eb\"/></symbol><symbol id=\"trials-symbol-cry\" viewBox=\"0 0 48 48\"><path d=\"M7 29 13 12 23 5 30 24 24 43 12 40Z\" fill=\"#41677d\" stroke=\"#b2dbef\"/><path d=\"M24 43 30 24 39 15 45 30 37 43Z\" fill=\"#5b93ae\" stroke=\"#c6e8f7\"/><path d=\"M13 12 17 29 24 43 30 24 23 5 17 29 7 29\" fill=\"none\" stroke=\"#d4eff6\"/><path d=\"M39 15 36 31 45 30 37 43 36 31 30 24\" fill=\"none\" stroke=\"#d4eff6\"/></symbol><symbol id=\"trials-symbol-xp\" viewBox=\"0 0 48 48\"><path d=\"M24 4 29 18 44 19 32 29 36 44 24 35 12 44 16 29 4 19 19 18Z\" fill=\"url(#trials-symbol-gold)\" stroke=\"#f2d5a3\"/></symbol></defs></svg>";

// ===================== META: trials, profile, feats =====================
const DAYS_RU = ['Вс.', 'Пн.', 'Вт.', 'Ср.', 'Чт.', 'Пт.', 'Сб.'];
function trialGive(list) {
  const fr = list.filter(x => x[0] === 'frag').map(x => [x[2], x[1]]), rest = list.filter(x => x[0] !== 'frag');
  grantFrags(fr); return [...giveRewards(rest), ...fragLines(fr)];
}
const rwPreview = (T, t) => `<div class="rwgrid sm">${T.rw(t).map((e, i) => {
  const q = e.q[0] === e.q[1] ? fmt(e.q[0]) : `${fmt(e.q[0])}–${fmt(e.q[1])}`;
  if (e.k === 'frag') return `<div class="rwt rk-res r-rare sm" style="--d:${i}"><span class="rwa"><span class="rwmed">${ic('frag')}</span></span><b class="rwq">${q}</b><span class="rwc">мк. ${e.tiers.map(x => ROMAN[x]).join('–')}</span></div>`;
  return rwTile(e.k, q + (e.ch ? ` · ${Math.round(e.ch * 100)}%` : ''), e.k === 'shard' ? T.hero() : null, { sm: 1, i });
}).join('')}</div>`;
function trialSim(T, t, k) { return trialSimMany([[T, t, k]]); }
function trialSimMany(runs) {   // [[T, t, k]] → общий список наград
  const all = []; let k = 0;
  for (const [T, t, n] of runs) { for (let i = 0; i < n; i++) all.push(...trialRoll(T, t)); trialRunsToday()[T.id] = (trialRunsToday()[T.id] || 0) + n; k += n; }
  statInc('wins', k); statInc('trialRuns', k);
  const accL = accXP(15 * k);
  const agg = {}; for (const [kk, q, id] of all) { const key = kk + ':' + (id || ''); agg[key] = (agg[key] || 0) + q; }
  const merged = Object.entries(agg).map(([key, q]) => { const [kk, id] = key.split(':'); return id ? [kk, q, id] : [kk, q]; });
  return [...trialGive(merged), `+${15 * k} опыта аккаунта`, ...accL];
}
// R2.4 presentation is transient. No new save keys or reward paths.
let trialsFilter = 'today', trialsTier = null, trialsIdentity = null;
const TRIAL_LABELS = {folio:'Способности',tank:'Стойкость',att:'Натиск',sup:'Мудрость',sol:'Солярии',pl:'Пласталь',frem:'Фримены',hark:'Харконнены'};
const TRIAL_TITLES = {folio:'Материалы способностей',tank:'Снаряжение · стойкость',att:'Снаряжение · натиск',sup:'Снаряжение · мудрость',sol:'Караван контрабандистов',pl:'Учебные поединки',frem:'Испытание глубокой пустыни',hark:'Ночь на Гиеди Прайм'};
const TRIAL_REQUIREMENTS = {folio:'Любые герои',tank:'Только танки',att:'Только атакующие',sup:'Поддержка и целители',sol:'Любые герои',pl:'Любые герои',frem:'Только фримены',hark:'Только Харконнены'};
const TRIAL_FULL_DAYS = ['Воскресенье','Понедельник','Вторник','Среда','Четверг','Пятница','Суббота'];
const trialBatch = () => TRIALS.filter(T => trialOpen(T) && trialLeft(T)>0 && trialBest3(T)>=0).map(T => [T,trialBest3(T),trialLeft(T)]);
const trialPlanKey = runs => JSON.stringify(runs.map(([T,t,n])=>[T.id,t,n,T.hero?.() || null]));
const trialCount = runs => runs.reduce((n,r)=>n+r[2],0);
const trialSingle = (T,t,n) => trialOpen(T)&&tierOpen(T,t)&&trialStars(T,t)===3&&trialLeft(T)>0 ? [[T,t,Math.min(n,trialLeft(T))]] : [];
const trialNextDay = T => { for(let n=1;n<=7;n++){const d=(new Date().getDay()+n)%7;if(T.days.includes(d))return DAYS_RU[d];} };
function trialSkin(root) { for(const [key,name] of Object.entries(TRIAL_LAYER_VARS))root.style.setProperty(key,'url("'+assetUrl(name)+'")'); }
function trialArt(k) {
  const roles=['tank','att','sup','frem','hark'];
  if(roles.includes(k))return `<svg class="tr24-symbol" aria-hidden="true"><use href="#trials-symbol-${k}"></use></svg>`;
  return `<span class="tr24-symbol loot-img">${dailyRewardIcon(k,'trials-'+k)}</span>`;
}
function trialShard(id) { return `<span class="shard-medallion">${portrait(CH[id],64)}<span class="shard-mark" aria-hidden="true">${ic('shard')}</span></span>`; }
function trialRewardMarkup(T,t) { return T.rw(t).map((e,i)=>{
  const label=e.k==='shard'?CH[T.hero()].sn:e.k==='frag'?'Фрагменты':RW_TITLE[e.k]||e.k;
  const q=e.q[0]===e.q[1]?fmt(e.q[0]):fmt(e.q[0])+'–'+fmt(e.q[1]);
  const hint=e.ch?`Шанс ${Math.round(e.ch*100)}%`:e.k==='frag'?`мк. ${e.tiers.map(x=>ROMAN[x]).join('–')} · случайные`:'Гарантировано';
  return `<div class="tr24-reward ${i?'secondary':'principal'} ${e.ch?'chance':'guaranteed'} ${e.k==='shard'?'shard-reward':''}"><span class="reward-art">${e.k==='shard'?trialShard(T.hero()):trialArt(e.k)}</span><div class="reward-copy"><small class="reward-name">${label}</small><b>${q}</b><small class="drop-tag">${hint}</small></div></div>`;
 }).join(''); }
function renderTrials() {
  const sel=TR(S.trialSel)||TRIALS.find(T=>trialOpen(T)&&trialLeft(T)>0)||TRIALS.find(trialOpen)||TRIALS[0];S.trialSel=sel.id;
  if(trialsIdentity!==sel.id || trialsTier===null){trialsIdentity=sel.id;trialsTier=trialBest3(sel);if(trialsTier<0)trialsTier=Math.max(0,TRIAL_LVL.findIndex((_,t)=>tierOpen(sel,t)&&trialStars(sel,t)<3));}
  if(!trialOpen(sel))trialsFilter='all';
  const t=trialsTier,open=trialOpen(sel),left=trialLeft(sel),unlocked=tierOpen(sel,t),can=open&&left>0&&unlocked,sim=can&&trialStars(sel,t)===3;
  const eligible=Object.keys(CH).filter(id=>prog(id)?.stars&&trialOk(sel,id)).length,need=eligible<TRIAL_SQ;
  const goal=TRIAL_LVL.findIndex((_,i)=>tierOpen(sel,i)&&trialStars(sel,i)<3);
  const reason=!open?`Закрыто сегодня · откроется ${trialNextDay(sel)}`:!left?'Все 3 победы использованы':!unlocked?`Пройдите уровень ${ROMAN[t]}`:need?`Доступно ${eligible} из 5 героев`:'Энергия не требуется';
  const batch=trialBatch(),opened=TRIALS.filter(trialOpen),visible=TRIALS.filter(T=>trialsFilter==='all'||trialOpen(T));
  const root=$('#view');
  root.innerHTML=`<div class="trials-r24">${TRIAL_SYMBOLS}<div class="tr24-app"><header><button class="tr24-back" data-r24="back" aria-label="В лагерь">‹</button><h1>ИСПЫТАНИЯ</h1><div class="tr24-summary"><b>${opened.length} открыто</b> · ${opened.reduce((n,T)=>n+trialLeft(T),0)} побед осталось<br><small>${TRIAL_FULL_DAYS[new Date().getDay()]}</small></div><button id="trials-calendar" data-r24="calendar">Календарь</button><button class="primary" data-r24="multi" ${batch.length?'':'disabled'}>Мультисим. ×${trialCount(batch)}</button></header>
  <main class="tr24-main"><aside class="tr24-catalog" data-filter="${trialsFilter}"><div class="tr24-tabs"><button data-r24="today" class="${trialsFilter==='today'?'active':''}">Сегодня · ${opened.length}</button><button data-r24="all" class="${trialsFilter==='all'?'active':''}">Все</button></div><div class="tr24-tiles">${visible.map(T=>`<button class="tr24-tile ${T===sel?'active':''} ${trialOpen(T)?'':'closed'}" data-r24="select" data-id="${T.id}" aria-pressed="${T===sel}">${trialArt(T.id)}${trialBest3(T)>=0&&trialOpen(T)&&trialLeft(T)>0?'<span class="tick">СИМ</span>':''}<b>${TRIAL_LABELS[T.id]}</b><small>${!trialOpen(T)?'Закрыто · '+trialNextDay(T):trialLeft(T)?'Осталось '+trialLeft(T)+'/3':'✓ Завершено'}</small></button>`).join('')}</div></aside>
  <section class="tr24-detail"><div class="tr24-hero" data-theme="${sel.id}">${trialArt(sel.id)}<div><div class="eyebrow">${sel.hero?'Фракционное испытание':'Ресурсное испытание'}</div><h2>${TRIAL_TITLES[sel.id]}</h2><p>${TRIAL_REQUIREMENTS[sel.id]} · ${Math.min(eligible,TRIAL_SQ)}/5 героев${sel.hero?' · '+CH[sel.hero()].sn:''}</p></div><div class="tr24-count"><strong>${open?left+'/3':'—'}</strong>${open?'осталось':'закрыто'}</div></div>
  <div class="tr24-tiers">${TRIAL_LVL.map((_,i)=>`<button class="${i===t?'active ':''}${tierOpen(sel,i)?'':'locked'}" data-r24="tier" data-tier="${i}" aria-pressed="${i===t}" aria-label="Уровень ${ROMAN[i+1]}${tierOpen(sel,i)?', звёзд '+trialStars(sel,i):', закрыт'}"><b>${ROMAN[i+1]}</b><span class="stars">${tierOpen(sel,i)?'★'.repeat(trialStars(sel,i))+'☆'.repeat(3-trialStars(sel,i)):'Закрыт'}</span></button>`).join('')}</div>
  <div class="tr24-facts"><div class="tr24-info encounter"><section class="enemy-stage"><h3>ПРОТИВНИКИ <span>УР. ${TRIAL_LVL[t]} · ${TRIAL_ST[t]}★</span></h3><div class="tr24-foes">${sel.foes.map(id=>`<div class="tr24-foe" aria-label="${CH[id].sn}"><span class="tr24-portrait">${portrait(CH[id],49)}</span><span class="foe-name">${CH[id].sn}</span></div>`).join('')}</div></section><section class="loot-stage"><h3>НАГРАДЫ ЗА ПОБЕДУ</h3><div class="tr24-rewards">${trialRewardMarkup(sel,t)}</div></section></div><div class="tr24-status">${reason}</div>${goal>=0&&goal!==t?`<div class="tr24-next">Следующая цель: ${ROMAN[goal+1]} на 3★ <button data-r24="tier" data-tier="${goal}">К цели ›</button></div>`:''}</div>
  <div class="tr24-actions">${can?`<button data-r24="fight" ${need?'disabled':''} class="${sim?'':'primary'}">В бой</button>${sim?`<button data-r24="one">Сим. ×1</button>${left>1?`<button class="primary" data-r24="max">Симулировать ×${left}</button>`:''}`:''}`:`<span class="explain">${reason}. Награды можно просматривать.</span>`}</div></section></main></div></div>`;
  trialSkin(root.firstElementChild);
  root.firstElementChild.onclick=e=>{const b=e.target.closest('button[data-r24]');if(!b||b.disabled)return;e.stopPropagation();
    switch(b.dataset.r24){
      case 'back':set_view('lobby');trialsTier=null;render();break;
      case 'calendar':trialCalendar();break;
      case 'multi':trialConfirm(trialBatch(),true);break;
      case 'today':trialsFilter='today';if(!trialOpen(sel)){S.trialSel=opened.find(T=>trialLeft(T)>0)?.id||opened[0].id;trialsTier=null;}render();break;
      case 'all':trialsFilter='all';render();break;
      case 'select':S.trialSel=b.dataset.id;trialsTier=null;render();break;
      case 'tier':trialsTier=Number(b.dataset.tier);render();break;
      case 'fight':trialGo(sel.id+':'+t);break;
      case 'one':trialConfirm([[sel,t,1]],false);break;
      case 'max':trialConfirm([[sel,t,left]],false);break;
    }};
  const selected=root.querySelector('.tr24-tile.active');if(selected)selected.scrollIntoView({block:'nearest',inline:'nearest'});
}
function trialDialog(title,html,buttons,kind='standard') {
  document.getElementById('trials-modal')?.remove();const opener=document.activeElement,screen=$('#view');
  const el=document.createElement('div');el.id='trials-modal';el.className='trials-r24 trials-modal';trialSkin(el);
  el.innerHTML=`<div class="tr24-modal"><section class="tr24-dialog" role="dialog" aria-modal="true" aria-labelledby="trials-dialog-title" data-kind="${kind}"><h2 id="trials-dialog-title">${title}</h2><div class="tr24-content">${html}</div><div class="tr24-foot" id="trials-foot"></div></section></div>`;
  const close=()=>{el.remove();screen.inert=false;if(opener?.isConnected)opener.focus();else $('#trials-calendar')?.focus();};
  for(const [label,fn,primary]of buttons){const b=document.createElement('button');b.textContent=label;b.className=primary?'primary':'';b.onclick=()=>fn(close,b);el.querySelector('.tr24-foot').appendChild(b);}
  el.onkeydown=e=>{if(e.key==='Escape'){e.preventDefault();close();}if(e.key==='Tab'){const bs=[...el.querySelectorAll('button:not(:disabled)')];if(e.shiftKey&&document.activeElement===bs[0]){e.preventDefault();bs.at(-1).focus();}else if(!e.shiftKey&&document.activeElement===bs.at(-1)){e.preventDefault();bs[0].focus();}}};
  document.body.appendChild(el);screen.inert=true;el.querySelector('button')?.focus();return el;
}
function trialConfirm(runs,multi,changed=false) {
  const key=trialPlanKey(runs);
  trialDialog(multi?'Мультисимуляция':'Симуляция',`${changed?'<p class="notice">Список изменился. Проверьте обновлённый план.</p>':''}${runs.map(([T,t,n])=>`<div class="planrow">${trialArt(T.id)}<div><b>${TRIAL_LABELS[T.id]}</b><br><small>Уровень ${ROMAN[t+1]} · ★★★${T.hero?' · '+CH[T.hero()].sn:''}</small></div><b>×${n}</b></div>`).join('')}<p>${runs.length?`Будет использовано ${trialCount(runs)} побед. Энергия не расходуется. Награды случайны.`:'Нет доступных прохождений. Награды не выданы.'}</p>`,[
  ['Отмена',close=>close()],...(runs.length?[['Симулировать ×'+trialCount(runs),(close,b)=>{
    const fresh=multi?trialBatch():runs.flatMap(([T,t,n])=>trialSingle(T,t,n));
    if(trialPlanKey(fresh)!==key){close();render();trialConfirm(fresh,multi,true);return;}
    b.disabled=true;close();if(multi)trialMulti(key);else trialSimClick(runs[0][0].id+':'+runs[0][1]+':'+runs[0][2],key);
  },true]]:[])]);
}
function trialCalendar() {
  const day=new Date().getDay(),week=[1,2,3,4,5,6,0],opened=TRIALS.filter(trialOpen);
  trialDialog('Расписание испытаний',`<div class="schedule-layout"><aside class="schedule-overview"><span class="schedule-kicker">ТЕКУЩИЙ ДЕНЬ</span><strong>${TRIAL_FULL_DAYS[day]}</strong><div class="schedule-metric"><b>${opened.length}<small>/8</small></b><span>направлений открыто</span></div><div class="schedule-metric"><b>${opened.reduce((n,T)=>n+trialLeft(T),0)}</b><span>побед осталось</span></div><div class="schedule-legend"><span><i class="calmark available">✓</i> Доступно</span><span><i class="calmark unavailable">—</i> Закрыто</span></div></aside><div class="schedule-board"><table class="calendar" aria-label="Еженедельное расписание испытаний"><colgroup><col class="schedule-name">${week.map(()=>'<col>').join('')}</colgroup><thead><tr><th scope="col">Испытание</th>${week.map(d=>`<th scope="col" class="${d===day?'today':''}" aria-label="${TRIAL_FULL_DAYS[d]}${d===day?', сегодня':''}">${DAYS_RU[d]}${d===day?'<span class="cal-today-label">сегодня</span>':''}</th>`).join('')}</tr></thead><tbody>${TRIALS.map(T=>`<tr><th scope="row"><span class="schedule-rowname">${trialArt(T.id)}<span>${TRIAL_LABELS[T.id]}</span></span></th>${week.map(d=>`<td class="${d===day?'today ':''}${T.days.includes(d)?'yes':''}" aria-label="${TRIAL_FULL_DAYS[d]}: ${T.days.includes(d)?'доступно':'закрыто'}"><span aria-hidden="true" class="calmark ${T.days.includes(d)?'available':'unavailable'}">${T.days.includes(d)?'✓':'—'}</span></td>`).join('')}</tr>`).join('')}<tr class="schedule-total"><th scope="row">Открыто всего</th>${week.map(d=>`<td class="${d===day?'today':''}">${TRIALS.filter(T=>T.days.includes(d)).length}</td>`).join('')}</tr></tbody></table><div class="schedule-note">До 3 побед в день на направление · без энергии</div></div></div>`,[['Закрыть',close=>close(),true]],'schedule');
}
function trialReceipt(title,lines,o={}) {
  // Read only the transaction's committed presentation lines, including
  // conversions/unlocks. The shared tile renderer retains their semantics.
  rewardWin(title,lines,{...o,cls:'trials-r24'});const el=$('#rwwin');if(!el)return;
  const box=el.querySelector('.box');box.className='box tr24-dialog';box.dataset.kind='victory';
  trialSkin(el);box.querySelector('.mousewrap')?.remove();
  const h=box.querySelector('h3');if(h){const h2=document.createElement('h2');h2.textContent='Награды получены';h.replaceWith(h2);}
  const content=document.createElement('div');content.className='tr24-content';
  const count=Number(title.match(/×(\d+)/)?.[1]||0);
  content.innerHTML=`<div class="victory-banner"><div class="victory-seal" aria-hidden="true">✦</div><div><strong>${count} ${count%10===1&&count%100!==11?'победа':count%10>=2&&count%10<=4&&(count%100<12||count%100>14)?'победы':'побед'}</strong><small>Испытания завершены</small></div><div class="victory-xp"><b>+${count*15} XP</b><small>Опыт аккаунта</small></div></div>`;
  const sub=box.querySelector('div[style]');if(sub){sub.className='receipt-runs';content.appendChild(sub);}
  const ul=box.querySelector('ul');if(ul)content.appendChild(ul);box.insertBefore(content,box.querySelector('.acts'));
  tileize(el);
  for(const li of content.querySelectorAll('li'))if(li.textContent.trim()===`+${count*15} опыта аккаунта`)li.remove();
  for(const tile of content.querySelectorAll('.rwt')){const [k,id]=(tile.dataset.info||'').split(':');const art=tile.querySelector('.rwa');const quantity=tile.querySelector('.rwq');if(quantity)quantity.textContent='+'+quantity.textContent.replace(/^[×+]/,'');if(art)art.innerHTML=k==='shard'&&CH[id]?trialShard(id):k==='frag'?art.innerHTML:trialArt(k);}
  const footer=box.querySelector('.acts');footer.className='acts tr24-foot';footer.id='trials-foot';footer.querySelector('[data-rwok]').className='primary';
  const opener=$('#trials-calendar'),screen=$('#view');screen.inert=true;
  footer.querySelector('[data-rwok]')?.addEventListener('click',()=>{screen.inert=false;opener?.focus();});
  el.onkeydown=e=>{const bs=[...el.querySelectorAll('button:not(:disabled)')];if(e.key==='Escape'){e.preventDefault();bs.find(b=>b.dataset.rwok)?.click();}if(e.key==='Tab'&&bs.length){if(e.shiftKey&&document.activeElement===bs[0]){e.preventDefault();bs.at(-1).focus();}else if(!e.shiftKey&&document.activeElement===bs.at(-1)){e.preventDefault();bs[0].focus();}}};
  footer.querySelector('button')?.focus();
}

// Normal Web Locks boot: all today's attempts, RNG and rewards settle together.
function trialMulti(expectedPlan) {
  const eligible = () => TRIALS.filter(T => trialOpen(T) && trialLeft(T) > 0 && trialBest3(T) >= 0)
    .map(T => [T, trialBest3(T), trialLeft(T)]);
  let runs, lines;
  if (loadSave.writer.state().gated) {
    const tx = loadSave.writer.transact(() => {
      const current = eligible();
      if (!current.length) return { commit: false, value: 'no-attempts' };
      if(expectedPlan && trialPlanKey(current)!==expectedPlan)return {commit:false,value:'plan-changed'};
      return { runs: current.map(([T, t, n]) => [T.id, t, n]), lines: trialSimMany(current) };
    }, giveRewards.presentationHooks);
    if (!tx.ok) { if(expectedPlan && ['plan-changed','no-attempts'].includes(tx.value)){render();trialConfirm(trialBatch(),true,true);}return; }
    runs = tx.value.runs.map(([id, t, n]) => [TR(id), t, n]);
    lines = tx.value.lines;
  } else {
    runs = eligible();
    if (!runs.length) return;
    lines = trialSimMany(runs);
    persist();
  }
  render();
  trialReceipt(`Мультисимуляция ×${runs.reduce((a, r) => a + r[2], 0)}`, lines, { sub: runs.map(([T, t, k]) => `${T.short} · ${ROMAN[t + 1]} ×${k}`).join('<br>'), ok: 'Готово' });
}
function trialGo(spec) {
  const [id, ts] = spec.split(':'), T = TR(id), t = +ts;
  if (!T || !Number.isInteger(t) || t<0 || t>=TRIAL_LVL.length || !trialOpen(T) || trialLeft(T) <= 0 || !tierOpen(T, t)) return;
  S.trialSel=T.id;trialsIdentity=T.id;trialsTier=t;
  openSquadSel('trial', T.ix * 10 + t);
}
function trialSimClick(spec, expectedPlan) {
  const [id, ts, ks] = spec.split(':'), T = TR(id), t = +ts;
  if (!T || !Number.isInteger(t) || t < 0 || t >= TRIAL_LVL.length) return;
  const requested = ks === undefined ? 1 : Number(ks);
  if (!Number.isInteger(requested) || requested < 1) return;
  let lines, k, left;
  if (loadSave.writer.state().gated) {
    const tx = loadSave.writer.transact(() => {
      // Re-check daily reset, star unlock and today's remaining attempts on
      // the isolated candidate; a stale button cannot mint extra rewards.
      if (!trialOpen(T) || trialStars(T, t) !== 3 || !tierOpen(T, t))
        return { commit: false, value: 'locked' };
      k = Math.min(requested, trialLeft(T));
      if(expectedPlan && trialPlanKey([[T,t,k]])!==expectedPlan)return {commit:false,value:'plan-changed'};
      if (k <= 0) return { commit: false, value: 'no-attempts' };
      const earned = trialSim(T, t, k);
      return { lines: earned, k, left: trialLeft(T) };
    }, giveRewards.presentationHooks);
    if (!tx.ok) { if(expectedPlan && ['plan-changed','no-attempts','locked'].includes(tx.value)){render();trialConfirm(trialSingle(T,t,requested),false,true);}return; }
    ({ lines, k, left } = tx.value);
  } else {
    k = Math.min(requested, trialLeft(T));
    if (!trialOpen(T) || k <= 0 || trialStars(T, t) !== 3) return;
    lines = trialSim(T, t, k);
    persist();
    left = trialLeft(T);
  }
  render();
  trialReceipt(`Симуляция ×${k}`, lines, { sub: `${T.short} · ур. ${ROMAN[t + 1]} · осталось попыток: ${left}`, ok: 'Готово',
    btns: '' });
}
const trialOfSQ = i => ({ T: TRIALS[Math.floor(i / 10)], t: i % 10 });
function trialFinish(B, cfg, won) {
  const { T, t } = trialOfSQ(cfg.i);
  if (!won) return { html: `<h3>Поражение</h3><ul><li>Попытка не потрачена — дневной лимит считает только победы.</li><li>Ограничение: ${T.note.toLowerCase()}. Усильте подходящих героев.</li></ul>`, btns: `<button class="btn go" data-trgo="${T.id}:${t}">Ещё раз</button><button class="btn" data-leave="1">К испытаниям</button>` };
  // The clock can cross days while a fight is in progress. An exhausted
  // historical day must never mint an extra reward on battle settlement.
  if (trialLeft(T) <= 0) return { html: '<h3>Награда недоступна</h3><p>Дневные попытки уже использованы. Прогресс сохранён.</p>', btns: '<button class="btn" data-leave="1">К испытаниям</button>' };
  const surv = living(B, 'A').length, tot = B.units.filter(u => u.side === 'A').length, st = surv === tot ? 3 : surv >= Math.ceil(tot / 2) ? 2 : 1;
  (S.trials[T.id] ??= {})[t] = Math.max(trialStars(T, t), st);
  trialRunsToday()[T.id] = (trialRunsToday()[T.id] || 0) + 1; statInc('trialRuns');
  const lines = trialGive(trialRoll(T, t));
  return { html: `<h3>Победа</h3><div class="stars">${starStr(st, 3)}</div><ul>${lines.map(l => `<li>${l}</li>`).join('')}<li>Осталось попыток сегодня: ${trialLeft(T)}</li></ul>`, btns: `${trialLeft(T) > 0 ? `<button class="btn go" data-trgo="${T.id}:${t}">Ещё раз</button>` : ''}<button class="btn" data-leave="1">К испытаниям</button>` };
}


export { DAYS_RU, trialGive, rwPreview, trialSim, trialSimMany, renderTrials, trialMulti, trialGo, trialSimClick, trialOfSQ, trialFinish };
