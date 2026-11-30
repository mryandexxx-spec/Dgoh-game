// ui/reward-tiles.js — строки 5164–5199 монолита (src/app.js прохода 1). Сгенерировано tools/modularize.mjs; дальше правится вручную.
import './perf-overlay.js'; // порядок исполнения
import { SHCONV, SHCONV_T, set_SHCONV } from './overlays/squad-select.js';
import { prog } from '../logic/progress.js';
import { ITEMS, TIER_COL } from '../logic/gear.js';
import { portrait } from '../render2d/figures.js';
import { CH } from '../data/chars.js';
import { RW_NAME } from '../logic/economy.js';
import { dailyRewardIcon } from './calendar-icons.js';
import { fmt, ic } from '../core/format.js';
import { itemIcon } from './common.js';

// ===================== reward tiles (one look everywhere) =====================
const RW_TITLE = { ix_plate:'Плата Икса', holtz_conductor:'Проводник', tleilax_matrix:'Геноматрица', null_cell:'Нуль-ячейка', blood_echo:'Отголосок', legacy_thread:'Нить наследия', age_resonance:'Резонанс', wring: 'Вод. кольца', core: 'Др. память', sol: 'Солярии', pl: 'Пласталь', cry: 'Камни су', folio: 'Фолианты', seal: 'Печать', wol: 'Вода жизни', teeth: 'Зубы червя', water: 'Вода', candle: 'Огни', rid: 'Ридулиан' };
const RW_RARE = { ix_plate:'rare', holtz_conductor:'rare', tleilax_matrix:'epic', null_cell:'leg', blood_echo:'rare', legacy_thread:'epic', age_resonance:'leg', wring: 'rare', core: 'epic', seal: 'epic', wol: 'leg', rid: 'rare', folio: 'rare', cry: 'rare' };
function rwTile(k, q, id, o = {}) {
  const qs = typeof q === 'number' ? fmt(q) : q, sm = o.sm ? ' sm' : '';
  if (k === 'shard' && CH[id]) { const d = CH[id], p = prog(id);
    return `<div class="rwt rk-shard${sm} ${o.unlock ? 'unl' : ''}" data-info="shard:${id}" style="--d:${o.i || 0}"><span class="rwa">${portrait(d, o.sm ? 34 : 54, p.stars ? TIER_COL[p.gear] : null)}<span class="rwbadge">${ic('shard')}</span></span><b class="rwq">×${qs}</b><span class="rwc">${d.sn}</span>${o.unlock ? '<span class="rwnew">Открыт!</span>' : ''}</div>`; }
  if (k === 'frag' && ITEMS[id]) { const it = ITEMS[id];
    return `<div class="rwt rk-frag t${it.t}${sm}" data-info="frag:${id}" style="--d:${o.i || 0}"><span class="rwa">${itemIcon(it, o.sm ? 30 : 46)}<span class="rwbadge">${ic('frag')}</span></span><b class="rwq">×${qs}</b><span class="rwc">${it.n}</span></div>`; }
  const illustration = o.art ? dailyRewardIcon(k, `${o.artSeed || 'daily'}-${o.i || 0}`) : '';
  return `<div class="rwt rk-res r-${RW_RARE[k] || 'com'}${sm}" data-info="${k}" style="--d:${o.i || 0}"><span class="rwa"><span class="rwmed ${illustration ? "ui03-artmed" : ""}">${illustration || ic(k)}</span></span><b class="rwq">${qs}</b><span class="rwc">${RW_TITLE[k] || RW_NAME[k] || k}</span></div>`;
}
const rwGrid = (list, o = {}) => `<div class="rwgrid${o.sm ? ' sm' : ''}">${list.map(([k, q, id], i) => rwTile(k, q, id, { ...o, i })).join('')}</div>`;
// turn "+<amt> caption" result lines into tiles, keep other lines as text
function battleRewardTiles(root) {
  const list=root.querySelector('.br-rewards');
  if(!list||list.dataset.tiled)return;
  list.dataset.tiled='1';
  const grid=document.createElement('div');grid.className='rwgrid br-grid';
  for(const li of [...list.querySelectorAll('ul > li')]) {
    const amts=[...li.querySelectorAll('.amt[data-info]')], txt=li.textContent.trim();
    if(!amts.length||!txt.startsWith('+'))continue;
    const entries=[];
    for(const a of amts) {
      const [kind,id]=a.dataset.info.split(':');
      if((kind==='shard'&&!CH[id])||(kind==='frag'&&!ITEMS[id]))break;
      const q=a.textContent.replace(/[^\d≈–\-.,\s]/g,'').trim().replace(/\s+/g,' ');
      if(!q)break;
      entries.push({kind,id,q,part:a.closest('[data-br-part]')?.dataset.brPart});
    }
    // Leave any unknown receipt intact rather than dropping part of the payout.
    if(entries.length!==amts.length)continue;
    for(const e of entries) {
      const t=document.createElement('template');
      t.innerHTML=rwTile(e.kind,e.q,e.id,{i:Math.min(grid.children.length,5),unlock:e.kind==='shard'&&/открыт|присоединяется/i.test(txt)});
      const tile=t.content.firstElementChild;
      if(e.part)tile.dataset.brPart=e.part;
      if(e.kind==='frag') {
        const label=txt.replace(/^\+\s*[\d≈–\-.,\s]+/,'').trim();
        if(label)tile.querySelector('.rwc').textContent=label;
      } else if(e.kind==='seal')tile.querySelector('.rwc').textContent='Печать Ландсраада';
      if(e.kind==='shard'&&/присоединяется|открыт/i.test(txt))tile.setAttribute('aria-label',txt);
      if(e.kind!=='shard'&&e.kind!=='frag')tile.querySelector('.rwq').textContent='+'+e.q;
      grid.appendChild(tile);
    }
    // First-clear, conversion, hero unlock, etc. must not disappear as text.
    // The first-three-star bonus has its own footer and unlock its badge.
    if(/\(повтор\)/i.test(txt))li.classList.add('br-receipt-note');
    else li.remove();
  }
  for(const ul of [...list.querySelectorAll('ul')])if(!ul.children.length)ul.remove();
  if(SHCONV>0){const n=SHCONV;set_SHCONV(0);clearTimeout(SHCONV_T);
    grid.insertAdjacentHTML('beforeend',rwTile('wring',n,null,{i:Math.min(grid.children.length,5)}));
    const p=document.createElement('p');p.className='sub rwconv';p.textContent='Осколки героев на 7★ обменены на водяные кольца';list.appendChild(p);
  }
  if(grid.children.length)list.prepend(grid);
  list.classList.toggle('br-single',grid.children.length>0&&grid.children.length<=6);
  const count=root.querySelector('.br-count');
  if(count)count.textContent=grid.children.length+' позиций';
}
function tileize(root) {
  const battle=root.matches?.('.br-result')?root:(root.closest?.('.br-result')||root.querySelector?.('.br-result'));
  if(battle)return battleRewardTiles(battle);
  for (const ul of root.querySelectorAll('ul')) {
    if (ul.dataset.tiled) continue; ul.dataset.tiled = 1;
    const tiles = [];
    for (const li of [...ul.children]) {
      const amts = [...li.querySelectorAll('.amt[data-info]')], txt = li.textContent.trim();
      if (!amts.length || !txt.startsWith('+')) continue;
      const unlock = /открыт|присоединяется/i.test(txt);
      for (const a of amts) { const [kind, id] = a.dataset.info.split(':'), q = a.textContent.replace(/[^\d≈–\-.,\s]/g, '').trim().replace(/\s+/g, ' '); if (kind === 'shard' && !id) continue; tiles.push([kind, q || a.textContent.trim(), id, unlock && kind === 'shard']); }
      li.remove();
    }
    if (!tiles.length) continue;
    const g = document.createElement('div'); g.className = 'rwgrid';
    g.innerHTML = tiles.map(([k, q, id, u], i) => rwTile(k, q, id, { i, unlock: u })).join('');
    ul.parentNode.insertBefore(g, ul); if (!ul.children.length) ul.remove();
  }
  if (SHCONV > 0 && (root.matches && root.matches('.result') || root.querySelector && root.querySelector('.result .box'))) {
    const g = root.querySelector('.rwgrid'); if (g) { const n = SHCONV; set_SHCONV(0); clearTimeout(SHCONV_T);
      g.insertAdjacentHTML('beforeend', rwTile('wring', n, null, { i: g.children.length }));
      g.insertAdjacentHTML('afterend', '<p class="sub rwconv">Осколки героев на 7★ обменены на водяные кольца</p>'); } }
}
new MutationObserver(ms => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1) { const r = n.matches && n.matches('.result, .detail') ? n : n.querySelector && n.querySelector('.result .box, .mgrid'); if (r) tileize(n); } }).observe(document.body, { childList: true, subtree: true });


export { RW_TITLE, RW_RARE, rwTile, rwGrid, tileize };
