// ui/views/raid.js — строки 3951–3991 монолита (src/app.js прохода 1). Сгенерировано tools/modularize.mjs; дальше правится вручную.
import '../overlays/squad-select.js'; // порядок исполнения
import { unlockedIds } from '../../logic/progress.js';
import { S, view } from '../../core/state.js';
import { statInc } from '../../logic/stat-counters.js';
import { RAID_FRAGS, raidFrags, grantFrags } from '../../logic/gear.js';
import { raid2Claim, raid2Victory, raid2Kills, raid2Open, raid2Budget, raid2Quote, raidRareWeek, raidRareQuote, raidRareClaim, RAID_REWARD, RAID_SCENES } from '../../logic/economy.js';
import { RAID_TIERS, RAID2_TIERS, PHASES, phaseOf } from '../../data/boss.js';
import { CH } from '../../data/chars.js';
import { amt, fmt, ic } from '../../core/format.js';
import { $ } from '../../core/dom.js';
import { assetUrl } from '../../assets/models.js';
import { glyph, thumb } from '../common.js';

function raidPct() { return S.raid ? 1 - S.raid.hp / S.raid.maxHp : 0; }
function raidReward(tier, pct, killed, settle=false) {
  const r = RAID_REWARD[tier], rare=(settle?raidRareClaim:raidRareQuote)(S,tier,pct,killed);
  return { teeth: Math.round(r.teeth * pct) + (killed ? r.kill : 0), pl: Math.round(r.pl * pct), sol: Math.round(r.sol * pct), cry: Math.round(r.cry * pct) + (killed ? r.cryK : 0), folio: Math.round(r.folio * pct), seal: rare.seal, wol: rare.wol };
}
function renderLegacyRaid() {
  let html = `<h2>Рейд «Шаи-Хулуд»</h2><p class="sub">Общий запас здоровья червя сохраняется между попытками, а каждый персонаж атакует один раз за рейд — как в рейде на ранкора. Рейд заканчивается, когда червь убит или когда вы забираете награду. Награда растёт с нанесённым уроном. Печати и Вода жизни начисляются в пределах недельного максимума: Т1 — 2/0, Т2 — 3/1, Т3 — 5/2. Повторные рейды дают обычные награды; более высокий ярус доплачивает разницу.</p>`;
  if (!S.raid) {
    html += `<div class="tiers">` + RAID_TIERS.map((T, t) => { const open = t === 0 || S.raidKills[t - 1];
      return `<div class="tier ${S.raidKills[t] ? 'done' : ''}">${thumb(RAID_SCENES[t], t + 1)}<div><h4>${T.n}</h4><div class="meta" style="color:var(--dust);font-size:12px;margin-top:2px">Здоровье ${fmt(T.hp)} · урон червя ${T.dmg} · ${open ? (S.raidKills[t] ? 'червь побеждён' : 'доступен') : 'нужна победа на Т' + t}</div></div>
        <div class="go-cell"><button class="btn go" data-raidstart="${t}" ${open ? '' : 'disabled'}>Начать рейд</button></div></div>`; }).join('') + `</div>`;
    html += `<div class="panel" style="margin-top:16px"><h3>Как устроен червь</h3><div class="kv">
      <span>Фаза 1 · 100–75%</span><div>«Удар пасти» по бойцу со щитом; каждый третий ход — «Песчаный вал» по всем и −15% шкалы хода.</div>
      <span>Фаза 2 · 75–50%</span><div>«Песчаная буря» по всем через ход, срывает Скрытность.</div>
      <span>Фаза 3 · 50–25%</span><div>«Поглощение»: боец ниже 40% здоровья погибает мгновенно, провокация не спасает.</div>
      <span>Фаза 4 · 25–0%</span><div>«Ярость»: удар по всем каждый ход, сила растёт быстрее.</div>
      <span>Щиты</span><div>Пульсация щита бесит червя: он бьёт щитоносцев первыми и на 30% сильнее.</div>
      <span>Фримены</span><div>+50% урона по червю (крючья подателей), ритма не создают.</div>
      <span>Ритм</span><div>На 100 червь бросается вне очереди с ударом +50%.</div>
      <span>Иммунитеты</span><div>Яд, Страх, Голос и казнь не действуют.</div>
    </div></div>`;
  } else {
    const R = S.raid, T = RAID_TIERS[R.tier], pct = raidPct(), used = new Set(R.used);
    const elig = unlockedIds().filter(id => !used.has(id));
    S.raidPick = S.raidPick.filter(id => elig.includes(id));
    const rw = raidReward(R.tier, pct, false), rareKill=raidReward(R.tier,1,true);
    html += `<div class="grid2"><div class="panel"><h3>${T.n}</h3>
      <div class="pool"><i style="width:${(1 - pct) * 100}%"></i><b style="left:25%"></b><b style="left:50%"></b><b style="left:75%"></b></div>
      <div class="poolnums"><span>${fmt(R.hp)} / ${fmt(R.maxHp)}</span><span>пройдено ${(pct * 100).toFixed(1)}% · фаза ${R.hp / R.maxHp > .75 ? 1 : R.hp / R.maxHp > .5 ? 2 : R.hp / R.maxHp > .25 ? 3 : 4}</span></div>
      <div class="kv"><span>Награда сейчас</span><div>${amt('teeth', rw.teeth)} ${amt('pl', rw.pl)} ${amt('sol', rw.sol)} ${amt('cry', rw.cry)} ${amt('folio', rw.folio)} ${amt('seal', rw.seal)} ${amt('frag', Math.round(RAID_FRAGS[R.tier].n * pct))} ${amt(['ix_plate','holtz_conductor','tleilax_matrix'][R.tier], Math.round([5,4,3][R.tier] * pct))}</div><span>За убийство</span><div>+${amt('teeth', RAID_REWARD[R.tier].kill)} ${amt('seal', rareKill.seal)}${rareKill.wol ? ' ' + amt('wol', rareKill.wol) : ''}</div></div>
      <div class="alog">${R.log.length ? R.log.map(a => `<div><span>${a.squad.map(id => CH[id].sn).join(', ')}</span><span class="mono">${fmt(a.dmg)}</span></div>`).join('') : '<div>Попыток ещё не было.</div>'}</div>
      <div class="acts" style="margin-top:0"><button class="btn" data-raidend="1">Забрать награду и закончить</button></div>
    </div>
    <div class="panel"><h3>Отряд на попытку</h3>
      <p class="sub" style="margin:0">Каждый герой атакует один раз за рейд. Свободно бойцов: ${elig.length}. Отряд собирается на экране выбора.</p>
      <div class="chips">${elig.slice(0, 14).map(id => glyph(CH[id])).join('')}${elig.length > 14 ? `<span class="lockd">+${elig.length - 14}</span>` : ''}</div>
      <button class="btn go" data-raidgo="1" ${elig.length ? '' : 'disabled'}>${elig.length ? 'Выбрать отряд и атаковать' : 'Все герои уже атаковали'}</button>
    </div></div>`;
  }
  $('#view').innerHTML = html;
}

// Caller owns the verified save transaction; receipt is presented only after commit.
function settleRaid2() {
  const R=S.raid;
  if(R?.version!==2)return null;
  const q=raid2Claim(S,R);
  if(!q)return null;
  const rf=raidFrags(R.tier,1,2,q.frag);
  for(const [key,n] of Object.entries({teeth:q.teeth,solari:q.sol,plast:q.pl,cry:q.cry,folio:q.folio,seal:q.seal,wol:q.wol,[q.artifact]:q.artifactQty}))S[key]=(S[key]||0)+n;
  grantFrags(rf);
  const killed=R.hp===0, progress=(R.maxHp-R.hp)/R.maxHp;
  if(killed){raid2Victory(S,R.tier);statInc('raidKills');if(R.tier>=4)S.unlocks.title.raid3=1;}
  const {ledger,...rewards}=q;
  S.raid2History=[{week:R.week,slot:R.slot,tier:R.tier,damage:R.maxHp-R.hp,maxHp:R.maxHp,killed,rewards},...(Array.isArray(S.raid2History)?S.raid2History:[])].slice(0,30);
  S.raid=null;S.raidPick=[];
  return {tier:R.tier,progress,killed,q,rf};
}
function raid2ReceiptLines(q) {
  return ['teeth','sol','pl','cry','folio','seal','wol','frag'].filter(k=>q[k]>0).map(k=>'<li>+'+amt(k,q[k])+'</li>').join('')+(q.artifactQty?'<li>+'+amt(q.artifact,q.artifactQty)+'</li>':'');
}
// R5 live view. Transient navigation and preview do not alter the save.
let raidSelected=0,raidPreview=null,raidModal='',raidSession='';
const raidRoman=['I','II','III','IV','V','VI'];
const raidEsc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const raidChestPaths=['ui/conquest/chest-steel.webp','img/choam-supply-closed.webp','ui/conquest/chest-final.webp','ui/conquest/chest-gold.webp'];
const raidChestIndex=p=>p>=1?3:p>=.75?2:p>=.5?1:0;
const raidChest=(i,cls='')=>'<img class="'+cls+'" src="'+assetUrl(raidChestPaths[i])+'" alt="" draggable="false">';
const raidLabels={teeth:'Зубы',sol:'Солярии',pl:'Пласталь',cry:'Камни су',folio:'Фолианты',frag:'Фрагменты',seal:'Печати',wol:'Вода жизни',ix_plate:'Платы Икса',holtz_conductor:'Проводники',tleilax_matrix:'Матрицы'};
const raidItems=q=>['teeth','sol','pl','cry','folio','frag','seal','wol',q.artifact].map(k=>[k,k===q.artifact?q.artifactQty:q[k]]);
const raidIcon=k=>k==='tleilax_matrix'?'<img class="ico" src="'+assetUrl('ui/ix/matrix.webp')+'" alt="">':ic(k);
function raidLoot(q,receipt=false){
 return '<div class="r2-loot-grid '+(receipt?'r2-receipt':'')+'">'+raidItems(q).map(([k,n])=>'<div class="r2-item" '+(k==='frag'?'':'data-info="'+k+'"')+'>'+raidIcon(k)+'<b>'+fmt(n)+'</b><small>'+raidLabels[k]+'</small></div>').join('')+'</div>';
}
const raidToken=R=>R?.version===2?[R.week,R.slot,R.tier,R.hp,R.used.length].join(':'):'';
function raid2Select(t){if(!S.raid&&RAID2_TIERS[t]){raidSelected=t;raidPreview=null;raidModal='';}}
function raid2ViewAction(d){
 if(view!=='raid'||S.raid&&S.raid.version!==2)return false;
 if(d.raidtier!==undefined){raid2Select(Number(d.raidtier));return true;}
 if(d.raidpreview!==undefined){const p=Number(d.raidpreview);if([25,50,75,100].includes(p))raidPreview=p;return true;}
 if(d.raidcurrent!==undefined){raidPreview=null;return true;}
 if(d.raidmodal!==undefined){const m=d.raidmodal;if(['rules','journal','finish',''].includes(m)){raidModal=m;}return true;}
 return false;
}
function raid2ReceiptMarkup(result,leave='close'){
 const {q,progress,killed,tier}=result;
 return '<section class="r2-result"><header><span>'+(killed?'ПОБЕДА':'ЭКСПЕДИЦИЯ')+' · ЯРУС '+raidRoman[tier]+'</span><h2>'+(killed?'Червь повержен':'Экспедиция завершена')+'</h2></header><div class="r2-victory-layout"><div class="r2-victory-stage"><strong>'+Math.floor(progress*100)+'%</strong><span>Урон Шаи-Хулуду</span>'+raidChest(raidChestIndex(progress),'r2-large-chest')+'<small>Награда начислена</small></div>'+raidLoot(q,true)+'</div><footer><button class="r2-go" data-'+leave+'="1">Продолжить</button></footer></section>';
}
function renderRaid(){
 if(S.raid&&S.raid.version!==2)return renderLegacyRaid();
 const R=S.raid,active=!!R,token=raidToken(R);
 if(raidSession!==token){raidSession=token;raidPreview=null;raidModal='';}
 const tier=active?R.tier:raidSelected,T=RAID2_TIERS[tier],hp=active?R.hp:T.hp,damage=T.hp-hp,p=damage/T.hp,phase=phaseOf(hp/T.hp);
 const budget=raid2Budget(S),week=active?R.week:budget.week,kills=raid2Kills(S),open=raid2Open(S,tier),free=active?unlockedIds().filter(id=>!R.used.includes(id)):[],rare=S.raidRare?.wk===week?S.raidRare:{seal:0,wol:0};
 const preview=raidPreview===null?(active?damage:T.hp):Math.floor(T.hp*raidPreview/100);
 const q=raid2Quote(S,tier,preview,T.hp,week),actual=raid2Quote(S,tier,damage,T.hp,week);
 if(!q||!actual)return;
 const side=active?'<aside class="r2-status"><small>ЭКСПЕДИЦИЯ · '+raidRoman[tier]+'</small><strong>'+free.length+'</strong><span>героев доступно</span><div><b>'+R.used.length+'</b> участвовали</div><div><b>'+R.log.length+'</b> атак</div><small>Опыт: '+R.xp+'/90</small><button data-raidmodal="journal">Журнал ›</button></aside>':'<nav class="r2-tiers" aria-label="Ярус рейда">'+RAID2_TIERS.map((t,i)=>'<button data-raidtier="'+i+'" aria-pressed="'+(i===tier)+'" class="'+(i===tier?'selected ':'')+(!raid2Open(S,i)?'locked':'')+'"><strong>'+raidRoman[i]+'</strong><span>'+t.short+'<small>'+t.recommend+'</small></span><i>'+(kills[i]?'✓':raid2Open(S,i)?'›':'🔒')+'</i></button>').join('')+'</nav>';
 const rules='<div class="r2-rules">'+['Удар пасти и Песчаный вал.','Песчаная буря срывает скрытность.','Поглощение: герой ниже 40% здоровья может погибнуть.','Ярость: удар по всему отряду, сила растёт.'].map((v,i)=>'<div class="'+(active&&phase===i+1?'current':'')+'"><b>'+raidRoman[i]+' · '+PHASES[i+1]+'</b><small>'+['100–75%','75–50%','50–25%','25–0%'][i]+' HP</small><p>'+v+'</p></div>').join('')+'</div><p>Щиты: червь бьёт щитоносцев сильнее. Фримены: +50% урона, не создают ритм. Ритм '+T.rhythm+' вызывает внеочередную атаку. Яд, страх, голос и казнь не действуют. Лимит: '+T.actions+' ходов героев за атаку; после него отряд отступает, урон сохраняется.</p>';
 const history='<div class="r2-history">'+(active?R.log.map(a=>'<div><span>'+raidEsc(a.squad.map(id=>CH[id]?.sn||id).join(', '))+'</span><b>'+fmt(a.dmg)+'</b></div>').join(''):'')+((S.raid2History||[]).map(h=>'<div><span>Ярус '+raidRoman[h.tier]+' · '+(h.killed?'Победа':'Завершено')+'</span><b>'+fmt(h.damage)+'</b></div>').join('')||'<p>История завершённых экспедиций пока пуста.</p>')+'</div>';
 let modal='';
 if(raidModal==='rules')modal='<h2>Досье Шаи-Хулуда</h2>'+rules;
 if(raidModal==='journal')modal='<h2>Журнал экспедиций</h2>'+history;
 if(raidModal==='finish'&&active)modal='<h2>Завершить экспедицию?</h2><p>Оставшиеся герои не смогут продолжить эту экспедицию. Потраченная попытка не возвращается.</p><div class="r2-settle-head">'+raidChest(raidChestIndex(p),'r2-large-chest')+'<strong>'+Math.floor(p*100)+'%</strong><span>Итоговая награда за нанесённый урон</span></div>'+raidLoot(actual,true)+'<footer><button class="r2-danger" data-raidend="1" data-raidtoken="'+token+'">Завершить и получить</button><button class="r2-go" data-raidmodal="">Продолжить охоту</button></footer>';
 if(modal&&raidModal!=='finish')modal+='<footer><button class="r2-go" data-raidmodal="">Готово</button></footer>';
 const vars=[['r2-button','ui/shop/button-primary.png'],['r2-slab','ui/shop/slab.png'],['r2-storm','ui/raid/storm.webp']].map(([k,path])=>'--'+k+':url('+assetUrl(path)+')').join(';');
 $('#view').innerHTML='<section class="raid-art '+(active?'active':'')+'" style="'+vars+'"><header class="r2-head"><button data-v="lobby" aria-label="В лагерь">‹</button><div><h1>Шаи-Хулуд</h1><small>АРРАКИС · ЭКСПЕДИЦИИ</small></div><div class="r2-spacer"></div><span class="r2-budget">Экспедиции <b>'+budget.left+'/3</b><small>Новая неделя в понедельник</small></span><button data-raidmodal="rules" aria-label="Правила">?</button></header><div class="r2-main">'+side+'<section class="r2-boss" data-phase="'+phase+'"><div class="r2-land"></div><img class="r2-worm" src="'+assetUrl(phase>=3?'ui/raid/worm-maw.webp':'ui/raid/worm-front.webp')+'" alt=""><div class="r2-boss-top"><small>ЯРУС '+raidRoman[tier]+' · '+(active?'ОХОТА':'РАЗВЕДКА')+'</small><h2>'+T.n+'</h2><span>'+T.recommend+' · '+T.actions+' ходов героев</span>'+(active?'<strong class="r2-damage">'+(p*100).toFixed(1)+'%</strong><small>Нанесено урона</small><div class="r2-phases">'+[1,2,3,4].map(i=>'<b class="'+(i===phase?'now':'')+'">'+raidRoman[i-1]+'</b>').join('')+' '+PHASES[phase]+'</div>':'')+'</div><div class="r2-boss-foot"><div>Здоровье червя <b>'+fmt(hp)+' / '+fmt(T.hp)+'</b></div><div class="r2-meter"><i style="width:'+hp/T.hp*100+'%"></i></div><div><small>Ритм '+T.rhythm+' · '+(active?'Фаза '+phase:open?'Каждый герой атакует один раз':'Нужна победа на предыдущем ярусе')+'</small><button data-raidmodal="rules">Механики ›</button></div></div></section><aside class="r2-loot"><h3>'+(raidPreview!==null?'ПРОГНОЗ · '+raidPreview+'%':active?'НАГРАДА СЕЙЧАС':'НАГРАДА ЗА ПОБЕДУ')+'</h3>'+raidLoot(q)+'<small>Недельный лимит: печати '+rare.seal+'/5 · вода '+rare.wol+'/2</small></aside></div><section class="r2-track"><div><b>РУБЕЖИ УРОНА</b><span>Одна итоговая награда</span><button data-raidcurrent="1">'+(raidPreview!==null?'К текущей награде':active?'Текущая награда':'Прогноз победы')+'</button></div><div class="r2-nodes" style="--r2-progress:'+p*100+'%">'+[25,50,75,100].map((x,i)=>'<button data-raidpreview="'+x+'" class="'+(active&&p*100>=x?'reached ':'')+(raidPreview===x?'selected':'')+'">'+raidChest(i,'r2-chest')+'<b>'+x+'%</b><small>'+(i===3?'Победа':(i+1)*20+'% наград')+'</small></button>').join('')+'</div></section><footer class="r2-bottom"><button data-raidmodal="journal">Журнал</button><button data-shoptab="sietch">Сиетч ›</button><span class="r2-spacer"></span>'+(active?'<button class="r2-danger" data-raidmodal="finish">Завершить</button><button class="r2-go" data-raidgo="1" '+(free.length?'':'disabled')+'>Атаковать</button>':'<button data-raidtrain="'+tier+'" '+(open?'':'disabled')+'>Тренировка</button><button class="r2-go" data-raidstart="'+tier+'" '+(open&&budget.left?'':'disabled')+'>Начать рейд</button>')+'</footer>'+(modal?'<div class="r2-overlay"><section class="r2-dialog" role="dialog" aria-modal="true">'+modal+'</section></div>':'')+'</section>';
}
export { raidPct, raidReward, renderRaid, settleRaid2, raid2ReceiptLines, raid2ReceiptMarkup, raid2Select, raid2ViewAction };
