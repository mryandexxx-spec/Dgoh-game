// ui/views/lobby.js — строки 4072–4108 монолита (src/app.js прохода 1). Сгенерировано tools/modularize.mjs; дальше правится вручную.
import './shop.js'; // порядок исполнения
import { cqHot } from '../../logic/conquest.js';
import { profileChip } from '../overlays/profile.js';
import { featsReady } from './feats.js';
import { raidPct } from './raid.js';
import { loginCan } from '../overlays/calendar.js';
import { nextShards } from './squad.js';
import { renderRes } from '../common.js';
const APP_VER = '__APP_VER__';   // подставляет tools/build.mjs: «v<номер> · <хеш сборки>» (dev/version.json + кэш SW)
// v54: номер — в футере на всех экранах (#appver в index.html, левый нижний угол), а не только в лобби
try { const e = document.getElementById('appver'); if (e && 'textContent' in e) e.textContent = APP_VER; } catch (e) {}
import { prog, unlockedIds } from '../../logic/progress.js';
import { S } from '../../core/state.js';
import { JOURNEYS, jReady } from '../../data/journeys.js';
import { NODES, campNodes } from '../../data/campaigns.js';
import { CAMP_LAYOUT } from '../../data/camp-layout.js';
import { mountCampStage } from '../../render3d/scenes/camp.js';
import { SceneBG } from '../../render2d/scene-bg.js';
import { figureSVG } from '../../render2d/figures.js';
import { CH } from '../../data/chars.js';
import { TRIALS, trialBest3, trialLeft, trialOpen } from '../../logic/trials.js';
import { $ } from '../../core/dom.js';
import { dailyReady } from '../../logic/daily.js';
import { cqBadge } from './conq.js';

let lobbyPan = 1; // fractional viewport position, presentation only
const SPOT_ICONS = {
  map: '<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M9 4v14M15 6v14" stroke="currentColor" stroke-width="1.8"/>',
  worm: '<path d="M3 18c3 0 3-5 6-5s3 5 6 5 3-9 6-9" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/><circle cx="20" cy="7" r="2.6" fill="currentColor"/>',
  star: '<path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z" fill="currentColor"/>',
  tent: '<path d="M3 20L12 4l9 16z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M9 20l3-6 3 6" fill="none" stroke="currentColor" stroke-width="1.8"/>',
  helm: '<path d="M5 13a7 7 0 0114 0v5H5z" fill="currentColor"/><rect x="7" y="12" width="10" height="2.6" rx="1.2" fill="#140f12"/>',
  book: '<path d="M4 5h7v15H4zM13 5h7v15h-7z" fill="none" stroke="currentColor" stroke-width="1.8"/>',
};
// UI-02 actions are presentation only: existing data-v / data-cal route to
// the game's verified achievement, daily and calendar flows (no demo claims).
const ui02Action = (key, label, svg, data, ready, count = 0) =>
  `<button class="topb ui02-action ui02-${key}" type="button" ${data}
    aria-label="${label}${ready ? ', доступна награда' : ''}" title="${label}">
    ${svg}<span class="ui02-action-label">${label}</span>
    ${ready ? `<b class="ui02-notif" aria-hidden="true">${count > 0 ? Math.min(9, count) + (count > 9 ? '+' : '') : ''}</b>` : ''}
  </button>`;
const ui02Actions = () => {
  const feat = featsReady(), daily = dailyReady(), calendar = loginCan();
  return `<nav class="topbtns ui02-top-actions" aria-label="Быстрые действия">
    ${ui02Action('feats','Подвиги',`<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M17 37C8 34 3 26 4 16m9 19-6-6m6 1-9-2m12-4-10-1m10-8-8 2M31 37c9-3 14-11 13-21m-9 19 6-6m-6 1 9-2m-12-4 10-1m-10-8 8 2"/><path d="m24 10 3.7 8 8.3 1-6 6 1.5 8-7.5-4-7.5 4L18 25l-6-6 8.3-1Z" fill="currentColor" stroke="#282016" stroke-width="1.2"/></svg>`,'data-v="feats"',feat > 0,feat)}
    ${ui02Action('daily','Задания',`<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="10" y="8" width="29" height="35" rx="4"/><path d="M19 8V5h9v3M17 17l2 2 3-4m3 2h9M17 27l2 2 3-4m3 2h9M17 36l2 2 3-4m3 2h9"/></svg>`,'data-v="daily"',daily > 0,daily)}
    ${ui02Action('calendar','Календарь',`<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="7" y="10" width="34" height="32" rx="4"/><path d="M15 5v9m18-9v9M8 20h32M16 27h4m7 0h4m-15 7h4m7 0h4"/></svg>`,'data-cal="1"',calendar)}
  </nav>`;
};

function renderLobby() {
  const lN = campNodes('L'), campNext = lN.findIndex(i => !S.cleared[i]);
  const jOpen = Object.keys(JOURNEYS).some(k => { const J = JOURNEYS[k], P = S.journeys[k] || {}, n = J.tiers.findIndex((t, i) => !P[i]); return n >= 0 && jReady(k, n) && (n === 0 || P[n - 1]); });
  const promo = unlockedIds().filter(id => { const p = prog(id), n = nextShards(p); return n && p.shards >= n; }).length;
  // CAMP-VISUAL-R1: every caption belongs to one object in the same world.
  // At most one factual status is shown; the squad power remains in the HUD.
  const spots = [
    { v: 'legend', n: 'Легенды', b: jOpen ? 'Доступен бой' : `${Object.keys(JOURNEYS).filter(k => prog(k).stars).length} / ${Object.keys(JOURNEYS).length} открыто`, hot: jOpen },
    { v: 'trials', n: 'Испытания', b: (n => n ? `Доступно ${n}` : '')(TRIALS.filter(T => trialOpen(T) && trialLeft(T) > 0).length), hot: TRIALS.some(T => trialOpen(T) && trialLeft(T) > 0 && trialBest3(T) >= 0) },
    { v: 'raid', n: 'Рейд', b: S.raid ? `Урон ${(raidPct() * 100).toFixed(0)}%` : 'Шаи-Хулуд', hot: !!S.raid },
    { v: 'squad', n: 'Персонажи', b: promo ? `${promo} к повышению` : '', hot: promo > 0 },
    { v: 'camp', n: 'Кампания', b: campNext < 0 ? 'Пройдена' : `Светлые ${NODES[lN[campNext]].c + 1}-${NODES[lN[campNext]].m + 1}` },
    { v: 'conq', n: 'Джихад', b: typeof cqBadge === 'function' ? cqBadge() : '', hot: typeof cqHot === 'function' && cqHot() },
    { v: 'shop', n: 'Лавки' },
    { v: 'recycler', n: 'Утилизатор Икса' },
  ];
  const LF = [[50, 78, 1.2], [39, 73, .95], [61, 73, .95], [29, 68, 1], [71, 68, 1]];
  $('#view').innerHTML = `<div class="lobby camp-visual" data-lrail="${lobbyPan}">
    <div class="ltop">${profileChip()}<div class="res resbox"></div>${ui02Actions()}</div>
    <div class="lobby-scroll2d" tabindex="0" role="region" aria-label="Лагерь — горизонтальная панорама"><div class="lobby-scrollworld"><canvas class="bgc" id="lobbybg" aria-hidden="true"></canvas><div class="lobby-pan-markers">
    ${spots.map(s => { const a = CAMP_LAYOUT[s.v]; return `<button type="button" class="spot ${s.hot ? 'hot' : ''}" data-mode="${s.v}" data-zone="${a.zone}" data-wx="${a.x}" data-wz="${a.labelZ}" data-wy="${a.labelY ?? -.12}" ${s.v === 'recycler' ? 'data-ixenter="camp"' : `data-v="${s.v}"`} aria-label="${s.n}${s.b ? ', ' + s.b : ''}" style="--world-x:${(a.zone * 100 + a.fx) / 3}%;--y:${a.fy}%">${s.v === 'squad' ? '' : '<span class="camp-model-hit" aria-hidden="true"></span>'}<span class="slabel">${s.n}</span>${s.b ? `<span class="sbadge">${s.b}</span>` : ''}</button>`; }).join('')}
    ${S.squad.map((id, k) => { const f = LF[k]; return `<button class="lfig" data-v="squad" data-hid="${id}" style="--world-x:${(100 + f[0]) / 3}%;top:${f[1]}%;--s:${f[2]};z-index:${f[1]}" aria-label="${CH[id].n}">${figureSVG(CH[id], true)}<span>${CH[id].sn}</span></button>`; }).join('')}
    </div></div></div>
  </div>`;
  const lobby = document.querySelector('.lobby');
  // One native scroll surface drives both renderers, including inertia.
  // The WebGL canvas remains viewport-sized; no second animation loop.
  const rail = lobby.querySelector('.lobby-scroll2d');
  if (rail) {
    let width = rail.clientWidth;
    const clampPan = x => Math.max(0, Math.min(2, x));
    const restore = () => { if (width > 0) rail.scrollLeft = lobbyPan * width; };
    restore();
    rail.addEventListener('scroll', () => {
      if (!lobby.isConnected || !width) return;
      lobbyPan = clampPan(rail.scrollLeft / width);
      lobby.dataset.lrail = String(lobbyPan);
    }, { passive: true });
    if (typeof ResizeObserver !== 'undefined') {
      const resize = new ResizeObserver(() => {
        if (!lobby.isConnected) { resize.disconnect(); return; }
        const next = rail.clientWidth;
        if (next > 0 && next !== width) { width = next; restore(); }
      });
      resize.observe(rail);
    }
    // Desktop keyboard and trackpad use the same native scroll position.
    // Touch swipes over buttons are handled by the browser, which cancels
    // activation once the gesture becomes a scroll.
  }
  { const bg = () => new SceneBG($('#lobbybg'), 'lobby', 0); if (!mountCampStage(bg)) bg(); }
  renderRes();
}


export { SPOT_ICONS, renderLobby };
