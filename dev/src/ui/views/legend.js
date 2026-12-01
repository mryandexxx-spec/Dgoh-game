// LEGEND-05B: native shared catalogue/dossier. Read-only projections, no battle/reward authority.
import './raid.js';
import { registerRosterLegendGoal } from './squad.js';
import { prog } from '../../logic/progress.js';
import { S } from '../../core/state.js';
import { ROMAN, CRY_JOURNEY } from '../../logic/economy.js';
import { JK, JOURNEYS, JREQ, jReady, jRelic, jHeroOk } from '../../data/journeys.js';
import { figureSVG, bakedFullPortraitUrl } from '../../render2d/figures.js';
import { CH } from '../../data/chars.js';
import { ic } from '../../core/format.js';
import { $ } from '../../core/dom.js';
import { ptRound } from '../portrait.js';
import { heroThemeUrl, mountHeroStage } from '../../render3d/scenes/hero.js';
import { assetUrl } from '../../assets/models.js';

const LEGEND_UI = { mode:'catalog', tab:'stages', stage:{muaddib:null,baron_legend:null}, scope:'stage' };
let legendBaronRead=null;
function registerLegendBaron(read){legendBaronRead=read;}
const legendEsc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const legendDescriptions={
 muaddib:['Уйдите от преследователей Харконненов в глубокую пустыню.','Выдержите испытание фрименов в сиетче Табр.','Противостойте силам, угрожающим пробуждению Муад’Диба.','Муад’Диб ведёт четырёх союзников против Харконненов.','Бросьте вызов Императору и его сардаукарам.'],
 baron_legend:['Создайте союз Харконненов и Бене Гессерит.','Добейтесь поддержки императорского двора.','Выдержите последствия предательства.','Сокрушите сопротивление в двух последовательных волнах.','Завершите восхождение Барона двумя решающими боями.']
};
const legendNames={muaddib:'Муад’Диб',baron_legend:'Барон Владимир'};
const legendPath={muaddib:'Путь Муад’Диба',baron_legend:'Восхождение Барона'};
function journeyReady(t){return jReady(JK(),t);}
function legendGoal(){try{const id=localStorage.getItem('dune-legend-goal');return Object.hasOwn(legendNames,id)?id:null;}catch{return null;}}
function legendReset(){LEGEND_UI.mode='catalog';LEGEND_UI.tab='stages';LEGEND_UI.scope='stage';}
function selectMuadStage(i){if(!Number.isInteger(i)||i<0||i>4)return false;LEGEND_UI.mode='dossier';LEGEND_UI.stage.muaddib=i;LEGEND_UI.tab='stages';return true;}
function legendAction(d,id){
 if(d.lgHome!==undefined){legendReset();return true;}
 if(d.lgEnter==='muaddib'){LEGEND_UI.mode='dossier';LEGEND_UI.tab='stages';LEGEND_UI.scope='stage';return true;}
 if(d.lgStage!==undefined)return selectMuadStage(Number(d.lgStage));
 if(['stages','requirements','hero'].includes(d.lgTab)){LEGEND_UI.tab=d.lgTab;return true;}
 if(['stage','final'].includes(d.lgScope)){LEGEND_UI.scope=d.lgScope;return true;}
 if(d.lgTrack===id&&Object.hasOwn(legendNames,id)){try{if(legendGoal()===id)localStorage.removeItem('dune-legend-goal');else localStorage.setItem('dune-legend-goal',id);}catch{}return true;}
 return false;
}
function legendMuadModel(save=S){
 const J=JOURNEYS.muaddib, done=save.journeys?.muaddib||{};
 return {id:'muaddib',hero:save.roster.muaddib,requirements:J.req.map(id=>({id,stars:7,gear:13,relic:JREQ.muaddib[id]})),stages:J.tiers.map((t,i)=>({index:i,title:t.n,waves:1,enemies:[t.enemy],allies:[],rewardShards:t.sh,completed:!!done[i],available:jReady('muaddib',i)})),owned:save.roster.muaddib.stars>0};
}
function legendStage(model){
 const id=model.id,next=model.stages.findIndex(s=>!s.completed);
 return LEGEND_UI.stage[id]??(next<0?4:next);
}
function legendNeed(model,r,i,scope){
 if(scope==='final'||i===4)return r.relic;
 return Math.min(r.relic,[2,3,4,5][i]);
}
function legendGood(p,r,relic=r.relic){return !!p&&p.stars>=r.stars&&p.gear>=r.gear&&(p.relic||0)>=relic;}
registerRosterLegendGoal(()=>{const id=legendGoal();if(!id||!S?.roster)return null;const m=id==='muaddib'?legendMuadModel():legendBaronRead?.(S);if(!m)return null;return {id,name:legendNames[id],missing:new Set(m.requirements.filter(r=>!legendGood(S.roster[r.id],r)).map(r=>r.id))};});
function legendVars(id){
 const theme=heroThemeUrl(id==='muaddib'?'frem':'hark');
 return '--lg-theme:url("'+theme+'");'+['844','667'].flatMap(size=>['normal','pressed','disabled'].map(state=>'--lg-c'+size+state+':url("'+assetUrl('ui/shop/c3-'+size+'-'+state+'.png')+'")')).join(';');
}
function legendPortrait(id,full=false){const url=full&&bakedFullPortraitUrl(id);return url?'<img src="'+legendEsc(url)+'" alt="" draggable="false">':figureSVG(CH[id],full);}
function legendProgress(model,save){
 const total=model.requirements.length,ready=model.requirements.filter(r=>legendGood(save.roster[r.id],r)).length,done=model.stages.filter(s=>s.completed).length;
 return {total,ready,done,shards:model.owned?330:Math.min(330,model.hero.shards||0)};
}
function legendCard(model,save){
 const id=model.id,p=legendProgress(model,save),open=model.owned,track=legendGoal()===id;
 const attr=id==='muaddib'?'data-lg-enter="muaddib"':'data-v="baron_journey"';
 return `<button class="lg-card ${id==='muaddib'?'lg-frem':'lg-hark'}" ${attr} style="${legendVars(id)}"><div class="lg-card-art"><span class="lg-kicker">${id==='muaddib'?'АРРАКИС · ФРИМЕНЫ':'ГИЕДИ ПРАЙМ · ХАРКОННЕНЫ'}</span><div class="lg-card-figure">${legendPortrait(id,true)}</div><span class="lg-card-status">${open?'Получен · 7★':'Закрыт · награда 7★'}${track?' · ◎ Цель':''}</span></div><div class="lg-card-info"><h2>${legendNames[id]}</h2><p>${legendPath[id]} · ${p.done}/5 испытаний</p><div class="lg-progress"><i style="width:${p.shards/330*100}%"></i></div><div class="lg-summary"><span>${p.shards}/330 осколков</span><span>${p.ready}/${p.total} героев готовы</span></div><span class="lg-primary">Открыть досье ›</span></div></button>`;
}
function legendCatalog(){
 const baron=legendBaronRead?.(S);
 return `<section class="lg-root lg-catalog" style="${legendVars('muaddib')}"><header class="lg-head"><button class="lg-back" data-v="lobby" aria-label="В лагерь">‹</button><h2>Зал легенд</h2><button class="lg-minor" data-v="story_events">Сюжетные события ›</button></header><div class="lg-cards">${legendCard(legendMuadModel(),S)}${baron?legendCard(baron,S):''}</div></section>`;
}
function legendReqHtml(model,save,i){
 const stage=model.stages[i], scope=LEGEND_UI.scope, fixed=model.id==='baron_legend';
 let req=model.requirements.filter(r=>scope==='final'||i===4||!fixed||stage.allies.includes(r.id)).map(r=>({...r,target:legendNeed(model,r,i,scope)}));
 req.sort((a,b)=>Number(legendGood(save.roster[a.id],a,a.target))-Number(legendGood(save.roster[b.id],b,b.target)));
 const item=r=>{const p=save.roster[r.id]||{stars:0,gear:1,relic:0,shards:0,lvl:1},ok=legendGood(p,r,r.target),attr=p.stars<7?'data-shfind="'+r.id+'"':'data-open="'+r.id+'"';
 return `<button class="lg-req ${ok?'lg-ready':'lg-missing'}" ${attr} title="${legendEsc(CH[r.id].n)}"><span class="lg-req-portrait">${ptRound(CH[r.id],p,{registry:true})}</span><span class="lg-req-text"><b>${legendEsc(CH[r.id].sn)}</b><span><i class="${p.stars<7?'lg-def':''}">${p.stars<7?(p.stars||0)+' → 7':'7'}★</i><i class="${p.gear<13?'lg-def':''}">${p.gear<13?(ROMAN[p.gear]||'I')+' → XIII':'XIII'}</i><i class="${(p.relic||0)<r.target?'lg-def':''}">ДП ${(p.relic||0)<r.target?(p.relic||0)+' → '+r.target:(p.relic||0)}</i></span></span><span class="lg-req-mark">${ok?'✓':'›'}</span></button>`;};
 return `<div class="lg-req-wrap"><div class="lg-scope"><button data-lg-scope="stage" aria-pressed="${scope==='stage'}">Испытание ${ROMAN[i+1]}</button><button data-lg-scope="final" aria-pressed="${scope==='final'}">Вся легенда</button></div><p class="lg-small">${scope==='final'||i===4?'Итоговые требования ко всем героям':fixed?'Только фиксированный отряд':'Выберите '+(i>=3?4:5)+' подготовленных героев'}</p><div class="lg-req-list roster-art">${req.map(item).join('')}</div></div>`;
}
function legendRewards(model,i){
 const st=model.stages[i],id=model.id;
 if(st.completed)return '<div class="lg-rewards lg-repeat"><strong>Пройдено</strong><span>Повторный бой без наград</span></div>';
 const list=[['shard',st.rewardShards,'Осколки']];
 if(id==='muaddib'){list.push(['cry',CRY_JOURNEY,'Камни Су'],['seal',1,'Печать']);if(i===2||i===4)list.push(['wol',1,'Вода жизни']);}
 return `<div class="lg-rewards"><span class="lg-reward-label">Первая победа</span>${i===4?'<span class="lg-final-reward"><b>7★</b><small>Легенда</small></span>':''}${list.map(([k,n,name])=>`<span class="lg-reward">${ic(k)}<span><b>+${n}</b><small>${name}</small></span></span>`).join('')}</div>`;
}
function legendStageHtml(model,save,i){
 const id=model.id,st=model.stages[i],fixed=id==='baron_legend';
 const members=fixed?st.allies:[],readyCount=fixed?members.filter(x=>{const r=model.requirements.find(r=>r.id===x);return legendGood(save.roster[x],r,legendNeed(model,r,i,'stage'));}).length:model.requirements.filter(r=>jHeroOk('muaddib',r.id,i)).length;
 const attr=fixed?'data-bh9-start':'data-jgo';
 return `<div class="lg-stage-content"><div class="lg-chapter"><div class="lg-kicker">ИСПЫТАНИЕ ${ROMAN[i+1]} · ${st.waves} ${st.waves===1?'волна':'волны'}</div><h3>${legendEsc(st.title)}</h3><p>${legendDescriptions[id][i]}</p></div><div class="lg-team"><div class="lg-team-label"><b>${fixed?'Сюжетный отряд':i>=3?'Четыре героя + Муад’Диб':'Отряд из пяти героев'}</b><span>${fixed?readyCount+'/5 готовы':readyCount+' готовы'}</span></div>${fixed?`<div class="lg-members">${members.map(x=>`<button data-open="${x}" title="${legendEsc(CH[x].n)}"><span>${figureSVG(CH[x])}</span><small>${legendEsc(CH[x].sn)}</small></button>`).join('')}</div>`:'<div class="lg-team-info">Выберите участников на общем экране подготовки отряда.</div>'}</div>${legendRewards(model,i)}<div class="lg-actions"><button class="lg-minor" data-lg-tab="requirements">Требования</button><button class="lg-primary" ${attr}="${i}" ${st.available?'':'disabled'}>${st.available?(st.completed?'Повторить бой':fixed?'В бой':'Подготовить отряд'):st.lockReason==='sequence'||(i>0&&!model.stages[i-1].completed)?'Закрыт предыдущий этап':'Не готовы герои'}</button></div></div>`;
}
function legendDossierHtml(model,save=S,active=legendStage(model)){
 const id=model.id,i=Math.max(0,Math.min(4,active)),p=legendProgress(model,save),d=CH[id],tracked=legendGoal()===id;
 const nodes=model.stages.map(st=>`<button ${id==='muaddib'?'data-lg-stage':'data-bh9-stage'}="${st.index}" aria-pressed="${st.index===i}" class="lg-node ${st.completed?'done':st.available?'ready':'closed'} ${st.index===4?'final':''}" aria-label="Испытание ${ROMAN[st.index+1]}: ${st.completed?'пройдено':st.available?'доступно':'закрыто'}"><strong>${ROMAN[st.index+1]}</strong><small>${st.completed?'✓':st.available?'◆':'—'}</small></button>`).join('');
 const tabs=[['stages','Испытания'],['requirements','Требования'],['hero','Герой']].map(([key,name])=>`<button data-lg-tab="${key}" aria-pressed="${LEGEND_UI.tab===key}">${name}</button>`).join('');
 const hero=`<div class="lg-hero-tab"><h3>${legendEsc(d.n)}</h3><p><b>${legendEsc(d.leader?.n||'Лидер')}</b> · ${legendEsc(d.leader?.d||'')}</p><p><b>${legendEsc(d.gl?.n||'Ультимативная способность')}</b> · ${legendEsc(d.gl?.d||'')}</p><button class="lg-primary" data-open="${id}">Карточка персонажа</button></div>`;
 return `<section class="lg-root lg-dossier ${id==='baron_legend'?'bh9journey':''}" data-lg-id="${id}" style="${legendVars(id)}"><header class="lg-head"><button class="lg-back" data-v="legend" data-lg-home="1" aria-label="К легендам">‹</button><h2>${legendPath[id]}</h2><button class="lg-minor lg-track" data-lg-track="${id}" aria-pressed="${tracked}">${tracked?'◎ Цель активна':'Отслеживать'}</button></header><div class="lg-layout"><aside class="lg-showcase"><div class="lg-model" data-lg-model="${id}"><div class="lg-model-fallback">${legendPortrait(id,true)}</div></div><div class="lg-model-label"><b>${legendNames[id]}</b><span>${model.owned?'Получен · 7★':'Награда · 7★'}</span><div class="lg-progress"><i style="width:${p.shards/330*100}%"></i></div><small>${p.shards}/330 осколков · ${p.done}/5</small></div></aside><div class="lg-main"><nav class="lg-tabs">${tabs}</nav><div class="lg-rail">${nodes}</div>${LEGEND_UI.tab==='requirements'?legendReqHtml(model,save,i):LEGEND_UI.tab==='hero'?hero:legendStageHtml(model,save,i)}</div></div></section>`;
}
function mountLegendDossier(id){
 const host=document.querySelector('[data-lg-model="'+id+'"]');
 if(!host||document.querySelector('#overlay .hc,#overlay .battle,#overlay #sq-art'))return;
 mountHeroStage(id,[],null,host);
}
function renderLegend(){
 const root=$('#view');
 if(LEGEND_UI.mode==='catalog'){root.innerHTML=legendCatalog();return;}
 root.innerHTML=legendDossierHtml(legendMuadModel());
 mountLegendDossier('muaddib');
}
export { LEGEND_UI, journeyReady, renderLegend, registerLegendBaron, legendDossierHtml, legendStage, mountLegendDossier, legendReset, legendAction, selectMuadStage };
