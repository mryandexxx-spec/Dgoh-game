// ui/overlays/squad-select.js — строки 3859–3950 монолита (src/app.js прохода 1). Сгенерировано tools/modularize.mjs; дальше правится вручную.
import './calendar.js'; // порядок исполнения
import { cq, cqEn, cqEnSpend, cqEnTxt, cqLive, cqNode, cqOpen, cqSta, cqStaCol, cqTypeN } from '../../logic/conquest.js';
import { CQ_EN, CQ_SECT, CQ_STA, cqMod } from '../../data/conquest-data.js';
import { trialOfSQ } from '../views/trials.js';
import { launch, startBattle } from '../battle/battle-ui.js';
import { SPOT_ICONS } from '../views/lobby.js';
import { openInfo } from './info.js';
import { set_DETAIL_BACK } from './detail.js';
import { openDetail } from '../hero-card.js';
import { glyph, renderRes, toast } from '../common.js';
import { campSquad, enGet, nodePower, prog, reqFacOk, reqMissing, reqText, sideOk, unlockedIds } from '../../logic/progress.js';
import { BT, S, tickWater } from '../../core/state.js';
import { loadSave, persist } from '../../core/save.js';
import { TIER_COL } from '../../logic/gear.js';
import { RAID_SCENES, ROMAN, enemyProg, raid2Open } from '../../logic/economy.js';
import { JK, JR, jFoes, jSelectedReady } from '../../data/journeys.js';
import { CAMP_DEF, NODES, NODE_SCENES, nodeCost, nodeEn, nodeTitle } from '../../data/campaigns.js';
import { ptRound } from '../portrait.js';
import { assetUrl } from '../../assets/models.js';
import { mountSquadArt, disposeSquadArt } from '../../render3d/scenes/hero.js';
import { unitPower } from '../../logic/battle/stats.js';
import { RAID_TIERS, RAID2_TIERS } from '../../data/boss.js';
import { CH } from '../../data/chars.js';
import { FACTIONS } from '../../data/fx.js';
import { TRIALS, TRIAL_SQ, trialFoes, trialOk } from '../../logic/trials.js';
import { amt, fmt } from '../../core/format.js';
import { $ } from '../../core/dom.js';
import { rewardHooks } from '../../logic/rewards.js';
import { celebQueue } from './celebrate.js';

// ===== squad select =====
let SQ = null;
function sqArr() { if(SQ.mode==='raid-training')return SQ.trainingPick; if (SQ.mode === 'conq') return cq().squad; if (SQ.mode === 'trial') { const T = TRIALS[Math.floor(SQ.i / 10)]; return (S.squadTr[T.id] ??= []); } return SQ.mode === 'camp' ? campSquad(SQ.i) : SQ.mode === 'journey' ? S.jPicks[JK()] : S.raidPick; }
function sqPool() {
  if (SQ.mode === 'conq') return unlockedIds().filter(id => cqSta(id) >= CQ_STA.min);
  if (SQ.mode === 'journey') return JR().req.filter(id => prog(id).stars);
  if (SQ.mode === 'camp') return unlockedIds().filter(id => sideOk(NODES[SQ.i].camp, id) && reqFacOk(SQ.i, id));
  if (SQ.mode === 'trial') { const T = TRIALS[Math.floor(SQ.i / 10)]; return unlockedIds().filter(id => trialOk(T, id)); }
  return unlockedIds();
}
function openSquadSel(mode, i) {
  // A new selector session cannot inherit a receipt from an older surface,
  // even when a closing overlay was still mounted when toast() ran.
  // Keep the live status node and its normal timeout; only hide its paint.
  for(const receipt of document.querySelectorAll('.toast')){
    receipt.dataset.combatOrigin='previous';
    receipt.style.setProperty('visibility','hidden','important');
    receipt.style.setProperty('pointer-events','none','important');
  }
  disposeSquadArt(); SQ = { mode, i, f: 'all', fold: false, search: '', trainingPick: [] };
  const a = sqArr(), pool = sqPool(), used = mode === 'raid' && S.raid ? new Set(S.raid.used) : new Set();
  for (let k = a.length - 1; k >= 0; k--) if (!pool.includes(a[k]) || used.has(a[k])) a.splice(k, 1);
  if (mode === 'journey' && i >= 3 && a.length > 4) a.length = 4;
  if (mode !== 'camp' && !a.length) for (const id of (mode === 'raid' ? S.squad : pool)) if (a.length < (mode === 'journey' && i >= 3 ? 4 : 5) && pool.includes(id) && !used.has(id)) a.push(id);
  renderSquadSel();
}
function sqEnemy() {
  if (SQ.mode === 'conq') { const a = cqNode(SQ.i), foes = cqLive(a).foes.map(p => [p.id, p]); return { title: `Джихад · ${CQ_SECT[a.s].n} · ${cqTypeN(a.type)}`, scene: CQ_SECT[a.s].scene, foes, pw: foes.reduce((x, [id, p]) => x + unitPower(CH[id], p), 0), cost: 0, sideNote: [`Решимость −${CQ_EN.fight} (есть ${cqEn()})`, `выносливость −${CQ_STA.loss}%`, ...a.mods.map(m => cqMod(m).n)].join(' · ') }; }
  if (SQ.mode === 'trial') { const { T, t } = trialOfSQ(SQ.i), foes = trialFoes(T, t).map(p => [p.id, p]); return { title: `${T.short} · ур. ${ROMAN[t + 1]}`, scene: T.scene, foes, pw: foes.reduce((a, [id, p]) => a + unitPower(CH[id], p), 0), cost: 0, sideNote: T.req ? T.note : '' }; }
  if (SQ.mode === 'camp') { const n = NODES[SQ.i]; return { title: nodeTitle(SQ.i), scene: NODE_SCENES[SQ.i], foes: n.enemy.map(id => [id, enemyProg(id, n.lvl, n.m === 9)]), pw: nodePower(n), cost: nodeCost(SQ.i), en: nodeEn(SQ.i), sideNote: [CAMP_DEF[n.camp].side === 'all' ? '' : CAMP_DEF[n.camp].side === 'light' ? 'Только светлые герои' : 'Только тёмные герои', reqText(SQ.i)].filter(Boolean).join(' · ') }; }
  if (SQ.mode === 'journey') { const t = JR().tiers[SQ.i]; const foes = jFoes(JK(), SQ.i).map(p => [p.id, p]); return { title: `Легенда ${SQ.i + 1}. ${t.n}`, scene: JR().scenes[SQ.i], foes, pw: foes.reduce((s, [id, p]) => s + unitPower(CH[id], p), 0), cost: 0 }; }
  if(SQ.mode==='raid-training'){const T=RAID2_TIERS[SQ.i];return {title:'Тренировка · '+T.n,scene:T.scene,foes:[],pw:0,cost:0,raid:{hp:T.hp,maxHp:T.hp},sideNote:'Без наград, опыта и расхода героев'};}
  const R = S.raid, T=R.version===2?RAID2_TIERS[R.tier]:RAID_TIERS[R.tier];return {title:'Шаи-Хулуд · '+T.n,scene:T.scene||RAID_SCENES[R.tier],foes:[],pw:0,cost:0,raid:R};
}
function renderSquadSel() {
  if (!SQ) return;
  const a = sqArr(), pool = sqPool(), E = sqEnemy(), used = SQ.mode === 'raid' && S.raid ? new Set(S.raid.used) : new Set();
  const scripted = SQ.mode === 'journey' && SQ.i >= 3;
  const pw = a.reduce((s, id) => s + unitPower(CH[id], prog(id)), 0), lead = a[0] && CH[a[0]];
  const leadersIn = a.filter(id => CH[id].leader);
  let warn = '';
  if (!a.length) warn = scripted ? 'Выберите четырёх героев пути' : 'Отряд пуст: выберите до 5 героев';
  else if (!lead.leader) warn = `${lead.sn} стоит лидером, но лидерской способности нет${leadersIn.length ? ` — сделайте лидером ${leadersIn.map(id => CH[id].sn).join(' или ')}` : ''}`;
  if (SQ.mode === 'journey' && !jSelectedReady(JK(), SQ.i, a)) warn = 'Проверьте состав и требования текущего испытания';
  if (SQ.mode === 'camp') { const miss = reqMissing(SQ.i, a); if (miss.length) warn = 'В отряде обязательно: ' + miss.map(id => CH[id].sn + (prog(id).stars ? '' : ' (не открыт)')).join(', '); }
  const facs = ['all', 'light', 'dark', ...Object.keys(FACTIONS)].filter(f => f === 'all' || pool.some(id => f === 'light' || f === 'dark' ? CH[id].side === f : CH[id].f.includes(f)));
  const facN = f => f === 'all' ? 'Все' : f === 'light' ? 'Светлые' : f === 'dark' ? 'Тёмные' : FACTIONS[f].n;
  const max=scripted?4:5, displayIds=scripted?[...a,'muaddib']:[...a];
  const short=id=>id==='baron_legend'?'Барон Владимир':id==='baron'?'Молодой Барон':CH[id].sn;
  const list = pool.filter(id=>!a.includes(id)).filter(id => SQ.f === 'all' || (SQ.f === 'light' || SQ.f === 'dark' ? CH[id].side === SQ.f : CH[id].f.includes(SQ.f))).sort((x, y) => used.has(x) - used.has(y) || unitPower(CH[y], prog(y)) - unitPower(CH[x], prog(x)));
  const canGo=a.length && !(SQ.mode === 'camp' && reqMissing(SQ.i, a).length) && !(SQ.mode === 'trial' && a.length < TRIAL_SQ) && !(SQ.mode === 'journey' && !jSelectedReady(JK(), SQ.i, a));
  const action=SQ.mode==='raid'?'Атаковать':SQ.mode==='trial'&&a.length<TRIAL_SQ?'Нужно '+TRIAL_SQ+' героев':'Бой';
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const card=id=>{const d=CH[id],p=prog(id),u=used.has(id);return `<div class="sq-entry"><button class="sq-roster-card ${u?'used':''}" data-sqadd="${id}" ${u?'disabled':''} title="${esc(d.n)}">${ptRound(d,p,{registry:true})}<span class="nm">${esc(short(id))}</span><span class="sq-roster-value">${u?'уже атаковал':fmt(unitPower(d,p))}${SQ.mode==='conq'?' · '+cqSta(id)+'%':''}</span></button><button class="sq-card-info" data-sq-art-detail="${id}" aria-label="Карточка ${esc(short(id))}" title="Карточка героя">ⓘ</button></div>`;};
  const tags=displayIds.map((id,k)=>`<button class="tag ${k===0&&a.length?'lead':''}" data-sq-actor="${id}" ${scripted&&k===a.length?'disabled aria-label="Сюжетный союзник"':`data-sqrm="${k}" aria-label="Убрать ${esc(short(id))}"`} title="${esc(short(id))}">${k===0&&a.length?'Л · ':''}${esc(short(id))}${scripted&&k===a.length?' · сюжет':''}</button>`).join('');
  const fallback=displayIds.length?'Подготовка 3D-сцены…':'Выберите героев из списка слева';
  const el=$('#overlay');
  const old=el.querySelector?.('#sq-art .rgrid');const scroll=old?.scrollTop||0;
  el.innerHTML = `<div id="sq-art" class="sqsel ${SQ.fold?'fold':''}" role="dialog" aria-modal="true" aria-labelledby="sq-h"><header><button class="btn sq-back" data-sqback="1" aria-label="Назад">‹</button><div class="sq-title"><h3 id="sq-h">Подготовка к бою</h3><span>${esc(E.title)}</span></div><div class="metrics"><div class="metric">Мощь отряда<b>${fmt(pw)}</b></div><div class="metric enemy">${E.raid?'Здоровье червя':'Мощь противника'}<b>${fmt(E.raid?E.raid.hp:E.pw)}</b></div><button data-sq-art-dialog="enemy">Противник ›</button></div></header><div class="body"><aside class="roster-art"><div class="catalog-head">Герои <button data-sq-art-fold="1" aria-label="Свернуть ростер">‹</button></div><input class="search" value="${esc(SQ.search)}" placeholder="Поиск героя" aria-label="Поиск героя"><div class="filters">${facs.map(f=>`<button data-sqf="${f}" aria-pressed="${SQ.f===f}">${esc(facN(f))}</button>`).join('')}</div><div class="rgrid sqlist">${list.map(card).join('')}</div></aside><div class="scene"><div class="shade"></div><div class="topline"><button class="open" data-sq-art-fold="1" aria-label="Развернуть ростер">Герои ›</button><div class="count-chip">Герои <b>${a.length} / ${max}</b>${scripted?' + сюжетный':''}</div><div class="spacer"></div>${E.sideNote||warn?`<button class="sq-conditions" data-sq-art-dialog="rules">${warn?'! Требования':'Условия'} ›</button>`:''}</div><div class="sq-placeholder">${fallback}</div><div class="labels">${tags}</div><div class="bottomline"><button data-sq-art-dialog="clear" ${a.length?'':'disabled'}>Распустить</button><button class="leader-action" data-sq-art-dialog="leader" ${a.length?'':'disabled'}><small>Лидерская способность</small><b>${esc(lead?.leader?.n||'Нет способности')}</b></button><div class="spacer"></div><button class="btn go sqgo" data-sqgo="1" ${canGo?'':'disabled'}>${action}${E.cost?` <span class="sqcost">${amt(E.en||'water',E.cost)}</span>`:''}</button></div>${warn?`<div class="sq-warning" title="${esc(warn)}">${esc(warn)}</div>`:''}</div></div><dialog></dialog></div>`;
  const root=el.querySelector?.('#sq-art');if(!root){renderRes();return;}
  root.style.setProperty('--r5-s','76px');for(const [key,path] of [['--r5-frame','ui/roster/frame-H.svg'],['--r5-legend','ui/roster/frame-legend.svg'],['--lab-niche','ui/roster/r5-niche.png'],['--lab-primary','ui/shop/button-primary.png']])root.style.setProperty(key,'url("'+assetUrl(path)+'")');
  const grid=root.querySelector('.rgrid'), search=root.querySelector('.search');grid.scrollTop=scroll;
  const filterSearch=()=>{const needle=(SQ.search||'').toLowerCase();for(const b of grid.querySelectorAll('[data-sqadd]'))b.parentElement.hidden=!(CH[b.dataset.sqadd].n.toLowerCase().includes(needle)||short(b.dataset.sqadd).toLowerCase().includes(needle));};
  search.addEventListener('input',()=>{if(!SQ)return;SQ.search=search.value;filterSearch();});filterSearch();
  const removeSelected=id=>{if(!SQ||!root.isConnected)return;const k=sqArr().indexOf(id);if(k<0)return;sqArr().splice(k,1);if(SQ.mode!=='raid-training')persist();renderSquadSel();};
  const dlg=root.querySelector('dialog');
  root.addEventListener('keydown',e=>{if(e.key==='Escape'&&dlg.open){e.preventDefault();e.stopPropagation();dlg.close();}});
  const show=(title,body)=>{dlg.innerHTML=`<div class="dhead"><h2>${esc(title)}</h2><button data-sq-art-close="1" aria-label="Закрыть">×</button></div><div class="dbody">${body}</div><div class="dfoot"><button data-sq-art-close="1">Готово</button></div>`;dlg.showModal();};
  root.addEventListener('click',e=>{const b=e.target.closest('button');if(!b||!SQ)return;const d=b.dataset;if(d.sqRm!==undefined||d.sqrm!==undefined){e.preventDefault();e.stopPropagation();if(!b.disabled&&d.sqActor)removeSelected(d.sqActor);return;}if(d.sqArtDetail){e.stopPropagation();if(dlg.open)dlg.close();set_DETAIL_BACK(()=>renderSquadSel());openDetail(d.sqArtDetail);return;}if(d.sqArtFold){SQ.fold=!SQ.fold;root.classList.toggle('fold',SQ.fold);return;}if(d.sqArtClose){dlg.close();return;}if(!d.sqArtDialog)return;switch(d.sqArtDialog){case 'clear':show('Распустить отряд?','<p>Герои вернутся в ростер.</p><button data-sqclear="1">Распустить</button>');break;case 'leader':show('Лидер отряда',`<section class="ability"><h3>${esc(lead?.leader?.n||'Нет способности')}</h3><p>${esc(lead?.leader?.d||'Выберите героя с лидерской способностью.')}</p></section><div class="lead-options">${a.map((id,k)=>`<button data-sqlead="${k}" aria-pressed="${k===0}">${esc(short(id))}</button>`).join('')}</div><div class="sq-detail-title">Карточки героев</div><div class="lead-options">${a.map(id=>`<button data-sq-art-detail="${id}" aria-label="Карточка ${esc(short(id))}">ⓘ ${esc(short(id))}</button>`).join('')}</div>`);break;case 'rules':show('Условия боя',`<p>${esc(E.sideNote||'')}</p><p>${esc(warn)}</p>`);break;case 'enemy':show('Противник · '+E.title,E.raid?`<section class="ability"><h3>Шаи-Хулуд</h3><p>${fmt(E.raid.hp)} / ${fmt(E.raid.maxHp)}</p></section>`:`<div class="dossier roster-art">${E.foes.map(([id,p])=>`<div class="hero-cell">${ptRound(CH[id],p,{registry:true})}<span class="nm">${esc(short(id))}</span><span class="value">${fmt(unitPower(CH[id],p))}</span></div>`).join('')}</div><p>Мощь: ${fmt(E.pw)}</p>`);break;}});
  mountSquadArt(root,displayIds,removeSelected);renderRes();
}
function sqGo() {
  // BT can be preferences-only after leaveBattle(); only a real B blocks re-entry.
  if (loadSave.writer.state().gated && BT?.B && !BT.done) return;
  if (loadSave.writer.state().gated && !loadSave.writer.check().ok) {
    loadSave.writer.release();
    return; // never open a new battle after lease loss
  }
  if (!SQ) return; // also blocks a repeated event after 3D loading replaced the selector
  const a = sqArr(); if (!a.length) return;
  const mode = SQ.mode, i = SQ.i;
  if (mode === 'trial' && a.length < TRIAL_SQ) return toast(`Испытания — только полным составом: ${TRIAL_SQ} героев`);
  if (mode === 'camp' && reqMissing(i, a).length) return toast('В отряде обязательно: ' + reqMissing(i, a).map(id => CH[id].sn).join(', '));
  if (mode === 'camp') { tickWater(); if (enGet(nodeEn(i)) < nodeCost(i)) return openInfo(`need:${nodeEn(i)}:${nodeCost(i)}`); return startBattle(i); }
  if (mode === 'conq') {
    if (loadSave.writer.state().gated) {
      const spent = loadSave.writer.transact(() => {
        const nd = cqNode(i);
        if (!nd || !cqOpen(nd) || !nd.fight)
          return { commit: false, value: 'unavailable' };
        const lv = cqLive(nd);
        if (!lv.foes.length) return { commit: false, value: 'unavailable' };
        if (!cqEnSpend(CQ_EN.fight))
          return { commit: false, value: 'no-energy' };
        return { nd, lv };
      });
      if (!spent.ok) {
        if (spent.status === 'cancelled' && spent.value === 'unavailable')
          toast('Этот маршрут недоступен');
        if (spent.status === 'cancelled' && spent.value === 'no-energy')
          toast(`Нужно ${CQ_EN.fight} Решимости. ${cqEnTxt()}`);
        return; // no launch on failed/uncertain checkpoint
      }
      const { nd, lv } = spent.value, SE = CQ_SECT[nd.s];
      return launch({ mode: 'conq', i, scene: SE.scene, desert: !!SE.desert, title: `${SE.n} · ${nd.type === 'boss' ? 'босс' : nd.type === 'elite' ? 'элита' : 'бой'}`, squad: a.slice(), enemy: lv.foes, cq: { key: i, mods: nd.mods, idx: lv.idx, fresh: !lv.st } });
    }
    // Historical ungated VM baseline, deliberately kept for C12/C13.
    const nd = cqNode(i); if (!nd || !cqOpen(nd) || !nd.fight) return toast('Этот маршрут недоступен'); const SE = CQ_SECT[nd.s], lv = cqLive(nd); if (!lv.foes.length) return; if (!cqEnSpend(CQ_EN.fight)) { toast(`Нужно ${CQ_EN.fight} Решимости. ${cqEnTxt()}`); return; } persist(); return launch({ mode: 'conq', i, scene: SE.scene, desert: !!SE.desert, title: `${SE.n} · ${nd.type === 'boss' ? 'босс' : nd.type === 'elite' ? 'элита' : 'бой'}`, squad: a.slice(), enemy: lv.foes, cq: { key: i, mods: nd.mods, idx: lv.idx, fresh: !lv.st } });
  }
  if (mode === 'trial') { const { T, t } = trialOfSQ(i); return launch({ mode: 'trial', i, scene: T.scene, desert: !!T.desert, title: `${T.short} · ур. ${ROMAN[t + 1]}`, squad: a.slice(), enemy: trialFoes(T, t) }); }
  if (mode === 'journey') { if (!jSelectedReady(JK(), i, a)) return toast('Проверьте требования к героям пути'); const t = JR().tiers[i]; return launch({ mode: 'journey', scene: JR().scenes[i], i, title: `Легенда ${i + 1}. ${t.n}`, desert: t.desert, squad: a.slice(), scriptedMuaddib: i >= 3, enemy: jFoes(JK(), i) }); }
  if(a.length>5||new Set(a).size!==a.length||a.some(id=>!sqPool().includes(id)))return;
  if(mode==='raid-training'){if(S.raid||!raid2Open(S,i))return;const T=RAID2_TIERS[i];return launch({mode:'raid',training:true,scene:T.scene,title:'Тренировка · '+T.n,squad:a.slice(),boss:{version:2,tier:i,hp:T.hp,maxHp:T.hp}});}
  const R=S.raid;if(!R||R.tier!==i||a.some(id=>R.used.includes(id)))return;
  const T=R.version===2?RAID2_TIERS[i]:RAID_TIERS[i];
  return launch({mode:'raid',scene:T.scene||RAID_SCENES[i],title:'Шаи-Хулуд · '+T.n,squad:a.slice(),boss:{version:R.version,tier:i,hp:R.hp,maxHp:R.maxHp},raidWeek:R.week,raidSlot:R.slot});
}
// B4-B4a: UI-owned, read-only rule seam consumed by events.js.
// Reuse the existing named import and established ESM edge; do not touch
// frozen Conquest, or add a module/edge to the independently pinned graph.
openSquadSel.conquestClaimRules = () => cq.claimRules();
let SHCONV = 0, SHCONV_T = 0;
rewardHooks.unlock = id => celebQueue({ type: 'unlock', id });
rewardHooks.shardConv = n => { SHCONV += n; clearTimeout(SHCONV_T); SHCONV_T = setTimeout(convFlush, 700); };
function convFlush() { if (SHCONV > 0) { const n = SHCONV; SHCONV = 0; toast(`Осколки героев 7★ обменены: +${amt('wring', n)} водяных колец`); } }
function pickerHtml(kind, ids, pick, disabled = new Set()) {
  return `<div class="pick">${ids.map(id => { const d = CH[id], i = pick.indexOf(id);
    return `<button data-pick="${kind}:${id}" aria-pressed="${i >= 0}" ${disabled.has(id) ? 'disabled' : ''}><span class="ord">${i >= 0 ? (i === 0 ? 'Л' : i + 1) : ''}</span>${glyph(d)}${d.sn} <span class="mono" style="color:var(--dust)">${'★'.repeat(prog(id).stars)}</span></button>`; }).join('')}</div>`;
}

function set_SQ(v) { if(!v)disposeSquadArt();return SQ = v; }
function set_SHCONV(v) { return SHCONV = v; }
export { SQ, sqArr, sqPool, openSquadSel, sqEnemy, renderSquadSel, sqGo, SHCONV, SHCONV_T, convFlush, pickerHtml, set_SQ, set_SHCONV };
