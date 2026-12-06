// ui/events.js — строки 4473–4621 монолита (src/app.js прохода 1). Сгенерировано tools/modularize.mjs; дальше правится вручную.
import { DLG, bPopClose, dlgEnd, dlgNext, doAct, finish, launch, launchBaronLegend, launchStoryUnlock, leaveBattle, openFxPop, playDialog, renderBattle, startBattle, useAbil, chooseAtreidesCommand, chooseAtreidesGroup, chooseAtreidesTarget, cancelAtreidesFan } from './battle/battle-ui.js';
import { cqClick, cqPop } from './views/conq.js';
import { celebClick, celebQueue, showCeleb } from './overlays/celebrate.js';
import { meta2Click } from './overlays/battle-settings.js';
import { renderNotes } from './notifications.js';
import { gearCap, heroCap } from '../logic/account-rules.js';
import { metaClick } from './wiring.js';
import { WORM_BADGE, detailNav, heroSnap } from './hero-window.js';
import { buysToday, findShopItem, shopLeft, shopPostAction, takePostQuote, postQuoteCurrent, postPurchaseReceipt, jihadQuoteCurrent, marketRows } from './views/shop.js';
import { raidPct, raidReward, settleRaid2, raid2ReceiptLines, raid2ReceiptMarkup, raid2Select, raid2ViewAction } from './views/raid.js';
import { SQ, openSquadSel, renderSquadSel, set_SQ, sqArr, sqGo } from './overlays/squad-select.js';
import { claimLogin, openCalendar, selectCalendarDay, loginState, loginCan, loginReward } from './overlays/calendar.js';
import { claimChest, claimQuest, setDailyUiFilter } from './views/daily.js';
import { fragLines, giveRewards, rewardWin } from './rewards.js';
import { doRefill, doXSim, openSim, refreshAll, runSim, simCore, updSim, crefillN, crefillCost } from './overlays/sim.js';
import { RES_INFO, closeInfo, infoBack, infoKey, openInfo, set_INFO_BACK } from './overlays/info.js';
import { DETAIL_BACK, closeOverlay, itemCtx, lvlCost, openItem, set_DETAIL_BACK, slotState } from './overlays/detail.js';
import { lackKey, skCost } from '../logic/skill-up.js';
import { craftAndEquip, buildPart, recipeFor } from '../logic/gear-crafting.js';
import { detailSk, hcStat, openDetail, set_detailSk, updLvl, heroUpgradeFeedback } from './hero-card.js';
import { hcFind, hcSkill, skTab } from './skill-window.js';
import { hcMem } from './memory-screen.js';
import { recyclerClick } from './recycler-screen.js';
import { nextShards, rosterClick } from './views/squad.js';
import { campSel, set_campSel } from './views/camp.js';
import { campaign20Action, campaign20Start, campaign20Legacy, campaign20FocusCurrent, campaign20JumpToMission } from './views/campaign20.js';
import { render } from './router.js';
import { selectStoryEvent, selectStoryStage } from './views/story-events.js';
import { selectBaronStage } from './views/baron-journey.js';
import { legendAction, legendReset, selectMuadStage, LEGEND_UI } from './views/legend.js';
import { prepareStoryUnlockBattle } from '../logic/bh94-story-battle.js';
import { renderRes, toast } from './common.js';
import { getRes, prog } from '../logic/progress.js';
import { BT, S, set_view, tickWater, view } from '../core/state.js';
import { loadSave, persist } from '../core/save.js';
import { CRAFT, GEAR_UP_SOL, ITEMS, SHOP_FRAG, grantFrags, raidFrags } from '../logic/gear.js';
import { MEM, RELIC_MAX, isLegend, relicBuy } from '../logic/relics.js';
import { BATTLE_WATER, GEAR_COST, LVL_COST, MAX_GEAR, MAX_LVL, RAID_SCENES, ROMAN, RW_NAME, STAR_COST, WMAX, todayKey } from '../logic/economy.js';
import { JK, JR, JOURNEYS, jReady } from '../data/journeys.js';
import { NODES, campNodes, nodeOpen } from '../data/campaigns.js';
import { aiPlan } from '../logic/battle/ai.js';
import { abilityReady } from '../logic/battle/engine.js';
import { unitPower } from '../logic/battle/stats.js';
import { RAID_TIERS, RAID2_TIERS } from '../data/boss.js';
import { skMax } from '../logic/battle/skills.js';
import { CH } from '../data/chars.js';
import { amt } from '../core/format.js';
import { $ } from '../core/dom.js';
import { DAILY, qState, quest, activeDaily, CHEST_NEED, CHEST_RW, CHEST_CRY } from '../logic/daily.js';
import { addRes, grantShards, RING_RATE } from '../logic/rewards.js';
import { TRIALS, TRIAL_LVL, TRIAL_RUNS, trialOpen, trialStars, tierOpen } from '../logic/trials.js';
import { STORY_UNLOCK_EVENTS } from '../data/bh94-unlock-events.js';
import { eventStatus } from '../logic/bh94-story-events.js';
import { baronBH9EventModel } from '../logic/baron-bh9-event.js';
import { SCRAP, scrapAutoPick, scrapQuote } from '../logic/recycler.js';
import { cqWeek, cqTrack, cqStatic, cqChest, CQ_GOODS, cqLayout, cqGoods, cqOpen, cqDifficultyAccess } from '../logic/conquest.js';
import { CQ_DIFF, CQ_TROPHY, CQ_SECT, CQ_EN } from '../data/conquest-data.js';
import { raid2Start, raid2Open, raid2Budget, raid2Quote, RAID2_REWARD, RAID_REWARD, CRY_JOURNEY, REFILL_AMT, REFILL_MAX, CANDLE_REFILL, WATER_SEC, CANDLE_SEC, refillN, refillCost, CMAX } from '../logic/economy.js';

// FIND-C2b: late composition at the existing events seam, after every
// mode module has initialized. Query only; none of these rows authorize writes.
function findModeSources(ref) {
  const rows=[], stamp=todayKey.clock.snapshot();
  const match=([k,q,id])=>ref.kind==='shard'?k==='shard'&&id===ref.id:ref.kind==='resource'&&k===ref.id;
  const reward=(desc,list,chance=1)=>{
    const hit=list.filter(match);
    if(!hit.length)return;
    const qty=hit.reduce((n,x)=>n+(typeof x[1]==='number'?x[1]:0),0);
    if(qty>0)rows.push({...desc,quantity:qty,chance});
  };
  // Trials: read day ledger directly; trialLeft can normalize the live save.
  const dayCounts=todayKey.dayLedgerRead(S.trialRuns,stamp.day);
  for(const T of TRIALS)for(let t=0;t<TRIAL_LVL.length;t++){
    const left=dayCounts?Math.max(0,TRIAL_RUNS-(dayCounts[T.id]||0)):0;
    const open=trialOpen(T), tier=tierOpen(T,t), stars=trialStars(T,t);
    const reason=!open?'schedule':!tier?'locked':!left?'limit':null;
    for(const e of T.rw(t)){
      const direct=ref.kind==='fragment'&&e.k==='frag'&&!!ITEMS[ref.id]&&ITEMS[ref.id].t<=5&&e.tiers.includes(ITEMS[ref.id].t);
      const hit=ref.kind==='shard'?e.k==='shard'&&T.hero()===ref.id:ref.kind==='resource'&&e.k===ref.id;
      if(!hit&&!direct)continue;
      rows.push({id:'trial:'+T.id+':'+t,kind:'trial',route:'trial',trialId:T.id,tier:t,title:T.n,
        available:!reason,reason,stars,canSim:stars===3,maxSim:!reason&&stars===3?left:0,left,requirements:T.note,
        ...(direct?{random:true,poolMinQty:e.q[0],poolMaxQty:e.q[1]}:{minQty:e.q[0],maxQty:e.q[1],chance:e.ch??1})});
    }
  }
  // New rewards, current active expedition and weekly availability share the real quote.
  if(ref.kind==='resource')for(let t=0;t<RAID2_TIERS.length;t++){
    const cap=RAID2_REWARD[t],T=RAID2_TIERS[t],budget=raid2Budget(S),active=S.raid?.version===2&&S.raid.tier===t;
    const rw=raid2Quote(S,t,T.hp,T.hp,active?S.raid.week:budget.week);
    if(!rw)continue;
    const max=ref.id===cap.artifact?rw.artifactQty:rw[ref.id],weekly=ref.id==='seal'?cap.sealK:ref.id==='wol'?cap.wolK:0;
    if(!(max>0)&&!weekly)continue;
    const reason=!raid2Open(S,t)?'locked':S.raid&&!active?'active-raid':!active&&budget.blocked?'clock':!active&&!budget.left?'weekly-limit':weekly&&!max?'weekly-limit':null;
    rows.push({id:'raid:'+t,kind:'raid',route:'raid',tier:t,title:'Шаи-Хулуд · '+T.n,available:!reason,reason,maxQty:max||0,weeklyCap:weekly||undefined,dependsOnDamage:true});
  }
  // Daily and login projection never advances counters, even in the legacy harness.
  const futureDay=Date.parse(S.daily.d)>Date.parse(stamp.day);
  const D=S.daily.d===stamp.day?S.daily:{c:{},got:{},chest:false};
  for(const q of activeDaily()){
    const done=(D.c[q.k]||0)>=q.need||!!q.alt&&(D.c[q.alt.k]||0)>=q.alt.need;
    const reason=futureDay?'clock':D.got[q.k]?'claimed':!done?'progress':null;
    reward({id:'daily:'+q.k,kind:'daily',route:'daily',title:q.n,available:!reason,reason},q.rw);
  }
  const chestReason=futureDay?'clock':D.chest?'claimed':DAILY.filter(q=>D.got[q.k]).length<CHEST_NEED?'progress':null;
  const chest={id:'daily:chest',kind:'daily',route:'daily',title:'Ежедневный сундук',available:!chestReason,reason:chestReason};
  if(ref.kind==='resource'&&ref.id==='cry')rows.push({...chest,minQty:CHEST_CRY[0],maxQty:CHEST_CRY[1],chance:1});
  else reward(chest,CHEST_RW);
  const L=loginState(stamp,true), can=loginCan(stamp,true);
  for(let day=1;day<=stamp.daysInMonth;day++){
    const reason=L.m!==stamp.month?'clock':day<=L.n?'claimed':day===L.n+1&&can?null:'future';
    reward({id:'calendar:'+day,kind:'calendar',route:'calendar',day,title:'Календарь · день '+day,available:!reason,reason},loginReward(day,stamp));
  }
  // First clear and repeat are different contracts; no claimed stage shown
  // as a repeatable source of legendary shards.
  for(const [id,J] of Object.entries(JOURNEYS))for(let i=0;i<J.tiers.length;i++){
    const done=S.journeys?.[id]||{}, first=!done[i], ready=jReady(id,i)&&(i===0||!!done[i-1]);
    if(!first)continue;
    const list=[['shard',J.tiers[i].sh,id],['seal',1],['cry',CRY_JOURNEY],...([2,4].includes(i)?[['wol',1]]:[])];
    reward({id:'journey:'+id+':'+i,kind:'journey',route:'legend',journeyId:id,tier:i,title:J.tiers[i].n,available:!!ready,reason:ready?null:'requirements',oneTime:first},list);
  }
  if(ref.kind==='shard'){
    for(const [id,E] of Object.entries(STORY_UNLOCK_EVENTS)){
      if(E.hero!==ref.id)continue;
      const status=eventStatus(S,id,stamp.day), hero=S.roster[ref.id];
      if(!status.ok||!hero||hero.stars>=7)continue;
      for(const st of status.stages)if(!st.completed)reward({id:'event:'+id+':'+st.index,kind:'event',route:'story_events',eventId:id,tier:st.index,title:st.title,available:st.available,reason:st.available?null:'requirements',oneTime:true},[['shard',st.rewardShards,E.hero]]);
      reward({id:'event:'+id+':repeat',kind:'event',route:'story_events',eventId:id,tier:E.repeat.stage,title:E.title+' · повтор',available:status.repeatAvailable,reason:status.repeatAvailable?null:status.dailyRemaining?'requirements':'limit',left:status.dailyRemaining},[['shard',E.repeat.shardsPerWin,E.hero]]);
    }
    if(ref.id==='baron_legend'){
      const model=baronBH9EventModel(S);
      for(const st of model.stages)if(!st.completed)reward({id:'baron:'+st.index,kind:'journey',route:'baron_journey',tier:st.index,title:st.title,available:st.available,reason:st.lockReason,oneTime:true},[['shard',st.rewardShards,ref.id]]);
    }
  }
  if(ref.kind==='resource'&&Object.prototype.hasOwnProperty.call(SCRAP,ref.id)){
    const quote=scrapQuote(S,ref.id,scrapAutoPick(S,ref.id));
    rows.push({id:'recycler:'+ref.id,kind:'recycler',route:'recycler',title:'Утилизатор Икса',available:quote.ok,reason:quote.ok?null:'stock',suggestedQty:quote.output||0});
  }
  if(ref.kind==='resource'&&['water','candle'].includes(ref.id)){
    const water=ref.id==='water', max=water?WMAX():CMAX(), n=water?refillN():crefillN(), price=water?refillCost():crefillCost();
    rows.push({id:'regen:'+ref.id,kind:'regen',title:'Восстановление энергии',available:getRes(ref.id)<max,reason:getRes(ref.id)<max?null:'full',secondsPerUnit:water?WATER_SEC:CANDLE_SEC,cap:max});
    const reason=n>=REFILL_MAX?'limit':getRes('cry')<price?'funds':null;
    rows.push({id:'refill:'+ref.id,kind:'refill',route:'refill',title:'Пополнение энергии',quantity:water?REFILL_AMT:CANDLE_REFILL,currency:'cry',price,left:Math.max(0,REFILL_MAX-n),available:!reason,reason});
  }
  if(ref.kind==='resource'&&ref.id==='wring'){
    const heroes=Object.keys(S.roster).filter(id=>S.roster[id].stars>=7);
    rows.push({id:'conversion:wring',kind:'conversion',route:'squad',title:'Лишние осколки героев 7★',quantity:RING_RATE,heroes,available:heroes.length>0,reason:heroes.length?null:'requirements'});
  }
  // Conquest: never call cq() to inspect a week. It can migrate, archive or
  // advance the live state. Preview only an explicit difficulty and raw tokens.
  const wk=cqWeek(), saved=S.conq, current=saved?.wk===wk&&saved.v===2&&saved.v3;
  const rollback=!!saved&&Date.parse(saved.wk)>Date.parse(wk);
  const chosen=current&&Object.prototype.hasOwnProperty.call(CQ_DIFF,saved.diff)?saved.diff:null;
  for(const difficulty of chosen?[chosen]:Object.keys(CQ_DIFF)){
    const diff=CQ_DIFF[difficulty], score=chosen?(saved.stars||0)+(saved.pts||0):0;
    const gate=rollback?'clock':(S.acc?.lvl||1)<diff.acc?'account':!chosen&&!cqDifficultyAccess(difficulty)?'requirements':!chosen?'difficulty':null;
    for(const step of cqTrack()){
      const token=(step.kind==='st'?'s':'c')+step.i, claimed=chosen&&!!saved.tk?.[token];
      const reason=gate||(claimed?'claimed':score<step.at?'progress':null);
      const desc={id:'conq:'+difficulty+':'+token,kind:'conquest',route:'conq',difficulty,title:step.kind==='st'?'Награда Джихада':'Сундук Джихада',threshold:step.at,available:!reason,reason,oneTime:true};
      if(step.kind==='st')reward(desc,cqStatic(step.i,difficulty));
      else{
        const rw=cqChest(step.i,difficulty), fixed=rw.fix.filter(match), random=rw.any.filter(match);
        if(fixed.length||random.length){
          const q=fixed.reduce((n,x)=>n+x[1],0), extras=random.map(x=>x[1]);
          rows.push({...desc,minQty:q,maxQty:q+Math.max(0,...extras),chance:q?1:random.length/rw.any.length,random:!!random.length});
        }
      }
    }
    // Once a difficulty is chosen, use the actual deterministic weekly map
    // and exact cache assortment rather than mode-level possible sources.
    if(chosen&&(ref.kind==='shard'||ref.kind==='resource')){
      const C=saved;
      for(let sector=0;sector<CQ_SECT.length;sector++){
        const layout=cqLayout(sector,C);
        for(const a of layout){
          const done=!!C.done?.[a.key], selected=C.route?.[sector]?.[a.L];
          const open=cqOpen(a,C,layout);
          const reason=gate||(selected&&selected!==a.key&&!done?'route':!open?'locked':null);
          const common={kind:'conquest',route:'conq',difficulty,sector,nodeKey:a.key,
            nodeType:a.type,sectorTitle:CQ_SECT[sector].n,oneTime:true};
          if(a.type==='cache'){
            for(const [index,offer] of cqGoods(a.key,C).entries()){
              const hit=offer.rw?.find(match);
              if(!hit)continue;
              const bought=!!C.buy?.[a.key]?.includes(index);
              const why=reason||(bought?'sold':!done?'open-cache':getRes(offer.cost[0])<offer.cost[1]?'funds':null);
              rows.push({...common,id:'conq:cache:'+a.key+':'+index,title:'Тайник · '+offer.n,
                offerIndex:index,quantity:hit[1],currency:offer.cost[0],price:offer.cost[1],
                available:!why,reason:why,canNavigate:open});
            }
          }else if(a.fight){
            const list=[['sol',Math.round((1500+a.lvl*40)*diff.mult)],['jt',CQ_TROPHY[a.type]*diff.mult]];
            if(a.type==='boss')list.push(['legacy_thread',2*diff.mult]);
            if(a.type==='elite')list.push(['blood_echo',diff.mult]);
            const energy=C.en;
            const why=reason||(done?'claimed':Number.isFinite(energy)&&energy<CQ_EN.fight?'energy':null);
            const desc={...common,id:'conq:node:'+a.key,title:'Первая победа · '+a.key,
              available:!why,reason:why,canNavigate:open,energy:'resolve',cost:CQ_EN.fight};
            reward(desc,list);
            if(sector===4&&ref.kind==='shard'&&['robot','cymek'].includes(ref.id))
              reward(desc,[['shard',diff.mult,ref.id]],.25);
          }
        }
      }
      continue;
    }
    for(const [i,G] of CQ_GOODS.entries()){
      const offer=G.mk(diff.mult), hit=offer.rw?.find(match);
      if(hit)rows.push({id:'conq:cache:'+difficulty+':'+i,kind:'conquest',route:'conq',difficulty,title:'Тайник · '+G.n,quantity:hit[1],currency:offer.cost[0],price:offer.cost[1],reason:gate||'locate-cache',available:false,conditional:true});
    }
    if(ref.kind==='resource'&&['sol','jt','legacy_thread','blood_echo'].includes(ref.id)){
      for(const type of ['fight','elite','boss']){
        if(ref.id==='legacy_thread'&&type!=='boss'||ref.id==='blood_echo'&&type!=='elite')continue;
        rows.push({id:'conq:node:'+difficulty+':'+type,kind:'conquest',route:'conq',difficulty,title:'Первая победа · '+type,oneTime:true,conditional:true,reason:gate||'locate-node',available:false,
          quantity:ref.id==='jt'?CQ_TROPHY[type]*diff.mult:ref.id==='legacy_thread'?2*diff.mult:ref.id==='blood_echo'?diff.mult:undefined});
      }
    }
  }
  if(ref.kind==='resource'&&(ref.id==='med'||ref.id.startsWith('disk:'))){
    const C=current?saved:{wk,disks:[]};
    for(const item of openSquadSel.conquestClaimRules().cqShopOffer(C)){
      if(ref.id==='med'?!['med','med3'].includes(item.key):item.key!=='d:'+ref.id.slice(5))continue;
      const balance=getRes('jt'),reason=rollback?'clock':!chosen?'difficulty':item.sold?'sold':balance<item.price?'funds':null;
      rows.push({id:'conq:shop:'+item.key,kind:'shop',route:'cqjbuy',market:'jihad',offerKey:item.key,currency:'jt',price:item.price,quantity:item.key==='med3'?3:1,chance:1,available:!reason,reason});
    }
  }
  return rows;
}
openInfo.findExtraSources = findModeSources;

openInfo.findReceiptClosed=()=>setTimeout(()=>{showCeleb();renderNotes();},50);
recyclerClick.render=()=>render();
recyclerClick.openSearch=(key,back)=>{openInfo.resetFind();set_INFO_BACK({label:'К утилизатору',open:back});openInfo(key);};
openInfo.findRaidAvailability=t=>{const b=raid2Budget(S),active=S.raid?.version===2&&S.raid.tier===t;const reason=!raid2Open(S,t)?'locked':S.raid&&!active?'active-raid':!active&&b.blocked?'clock':!active&&!b.left?'weekly-limit':null;return {route:'raid',title:'Шаи-Хулуд · '+RAID2_TIERS[t].n,available:!reason,reason};};
openInfo.findNavigate=row=>{
  if(!row)return;
  if(row.route==='recycler'){
    const k=row.id.slice('recycler:'.length),ctx=openInfo.ixMemory,previous=view;
    const origin=ctx&&ctx.kind===k&&S.roster[ctx.hero]?ctx:null;
    closeInfo(true);closeOverlay();
    recyclerClick.start(k,origin?Math.max(1,origin.need-(S[k]||0)):1,origin?[origin.hero]:[],origin?()=>{set_view(previous);render();openDetail(origin.hero);hcMem(origin.hero);}:null);
    render();return;
  }
  closeInfo(true);closeOverlay();
  if(row.kind==='mission')return campaign20JumpToMission(row.nodeId);
  if(row.kind==='shop'){S.shopTab=row.market;set_view('shop');return render();}
  if(row.kind==='trial'){S.trialSel=row.trialId;set_view('trials');return render();}
  if(row.kind==='raid'){raid2Select(row.tier);set_view('raid');return render();}
  if(row.kind==='calendar')return openCalendar();
  if(row.kind==='event'){set_view('story_events');selectStoryEvent(row.eventId);selectStoryStage(row.tier);return render();}
  if(row.kind==='journey'){
    if(row.route==='baron_journey'){set_view('baron_journey');selectBaronStage(row.tier);}
    else{S.jKey=row.journeyId||'muaddib';selectMuadStage(row.tier);set_view('legend');}
    return render();
  }
  if(row.kind==='conquest'){
    set_view('conq');render();
    if(row.nodeKey&&row.canNavigate&&S.conq?.diff===row.difficulty){
      if(loadSave.writer.state().gated)cqVerifiedEconomyClick({cqsec:String(row.sector),cqenter:'1'});
      else cqClick({cqsec:String(row.sector),cqenter:'1'});
      return cqClick({cqinspect:row.nodeKey});
    }
    if(S.conq?.diff&&!S.conq?.pick)cqClick({cqscreen:'rewards'});
    return;
  }
  set_view(row.route==='daily'?'daily':row.route==='recycler'?'recycler':row.route==='raid'||row.kind==='raid'?'raid':'squad');render();
};



// ARCH-02C-B4-B4a: Conquest track claims live at the existing UI event seam.
// The SHA-frozen ui/views/conq.js remains byte-identical. Do not fall through
// to its unchecked legacy handler after a denied/uncertain gated transaction.
// No extra ESM module or changed bootstrap order is necessary.
function cqVerifiedClaimClick(d) {
  if (d.cqst === undefined && d.cqopen === undefined) return false;
  if (!loadSave.writer.state().gated) return false; // historical B0 harness
  const { cq, cqCanClaim, cqChest, cqStCan, cqStatic, CQ_CHESTS } = openSquadSel.conquestClaimRules();
  if (d.cqst !== undefined) {
    const j = Number(d.cqst);
    if (!Number.isInteger(j) || j < 0) return true;
    const tx = loadSave.writer.transact(() => {
      if (!cqStCan(j)) return { commit: false, value: 'not-claimable' };
      const rr = cqStatic(j);
      cq().tk['s' + j] = 1;
      giveRewards(rr); // queued shard presentation; no UI until verified
      return rr;
    }, giveRewards.presentationHooks);
    if (!tx.ok) return true;
    const rr = tx.value;
    const el = document.querySelector(`[data-cqst="${j}"]`);
    if (el) {
      cqPop(el, rr.map(r => '+' + amt(r[0], r[1], r[2] ? 'shard:' + r[2] : undefined)).join(' '));
      el.outerHTML = `<div class="cqst1 got">${el.innerHTML.replace(/<em>.*?<\/em>/, '<i>✓</i>')}</div>`;
    }
    renderRes();
    if (view === 'conq' && document.querySelector('#cq11rail')) cqClick({cqscreen:'refresh'});
    return true;
  }
  const i = Number(d.cqopen);
  if (!Number.isInteger(i) || i < 0 || i >= CQ_CHESTS.length) return true;
  const tx = loadSave.writer.transact(() => {
    // Re-evaluate current-week score and the one-time token on the detached
    // candidate. RNG, token, max-chest statistic and resources share one write.
    if (!cqCanClaim(i)) return { commit: false, value: 'not-claimable' };
    const rw = cqChest(i);
    const pick = rw.any[Math.floor(Math.random() * rw.any.length)];
    cq().tk['c' + i] = 1;
    if (i === CQ_CHESTS.length - 1) S.stats.cqMax = (S.stats.cqMax || 0) + 1;
    return giveRewards([...rw.fix, pick]);
  }, giveRewards.presentationHooks);
  if (!tx.ok) return true;
  render();
  const lines = tx.value;
  $('#overlay').innerHTML = `<div class="result won"><div class="box" role="dialog" aria-modal="true"><div class="mousewrap">${rewardWin.mouseSVG()}</div><h3>Сундук Джихада · ◆${CQ_CHESTS[i]}</h3><ul>${lines.map(l => `<li>${l}</li>`).join('')}</ul><div class="acts" style="justify-content:center"><button class="btn go" data-close="1">Забрать</button></div></div></div>`;
  return true;
}

// ARCH-02C-B4-B4b1: weekly disk grants and their feat notifications
// settle in ONE verified checkpoint. Frozen ui/views/conq.js is untouched.
// Rule access is lazy via the existing B4a UI bridge: zero new ESM edges.
// NOTES is a transient presentation queue outside S; a rejected candidate
// must not leave an uncommitted feat notification in the live realm.
function cqVerifiedDiskClick(d) {
  if (d.cqdiff === undefined && d.cqdisk === undefined && d.cqnd === undefined) return false;
  if (!loadSave.writer.state().gated) return false; // historical ungated harness
  const r = openSquadSel.conquestClaimRules();
  const previousNotes = r.notes.length;
  let tx;
  if (d.cqdiff !== undefined) {
    const diff = String(d.cqdiff);
    tx = loadSave.writer.transact(() => {
      const C = r.cq();
      if (C.diff || !r.cqDifficultyAccess(diff))
        return { commit: false, value: 'difficulty-unavailable' };
      C.diff = diff;
      C.pick = r.cqDiskPick('start');
      return { notice: null };
    });
  } else if (d.cqdisk !== undefined) {
    const disk = String(d.cqdisk);
    tx = loadSave.writer.transact(() => {
      const C = r.cq();
      if (!C.pick || !C.pick.includes(disk) || C.disks.some(x => x.k === disk))
        return { commit: false, value: 'disk-unavailable' };
      r.cqAddDisk(disk);
      C.pick = null;
      return { notice: r.cqRar(disk).n + ' диск «' + r.CQ_DISKS[disk].n + '» установлен' };
    });
  } else {
    const raw = String(d.cqnd), sep = raw.indexOf(':');
    if (sep < 0 || raw.indexOf(':', sep + 1) >= 0) return true;
    const key = raw.slice(0, sep), disk = raw.slice(sep + 1);
    if (!/^[0-4]-[0-9]+-[0-9]+$/.test(key)) return true; // 5 deterministic sectors
    tx = loadSave.writer.transact(() => {
      const C = r.cq(), a = r.cqNode(key);
      if (!a || a.type !== 'disk' || C.done[key] || !r.cqOpen(a))
        return { commit: false, value: 'node-unavailable' };
      const offered = r.cqNodeDisks(a);
      if (disk ? !offered.includes(disk) || C.disks.some(x => x.k === disk) : offered.length !== 0)
        return { commit: false, value: 'disk-not-offered' };
      let notice = null;
      if (disk) {
        r.cqAddDisk(disk);
        notice = r.cqRar(disk).n + ' диск «' + r.CQ_DISKS[disk].n + '» ' +
          (C.disks.find(x => x.k === disk).on ? 'надет' : 'отправлен в запас');
      }
      C.done[key] = 1;
      r.cqCommitRoute(a);
      return { notice };
    });
  }
  if (!tx.ok) {
    // writer.transact restores detached S, but NOTES lives outside S.
    // All action stages are synchronous, so no unrelated note can interleave.
    r.notes.length = previousNotes;
    return true; // never fall through to the unverified Conquest handler
  }
  if (tx.value.notice) toast(tx.value.notice);
  render(); // only committed choices are acknowledged
  return true;
}

// ARCH-02C-B4-B4b2: settlement for all remaining Conquest store, energy,
// consumable and cache-path actions. Every payable mutation revalidates inside
// detached writer state. No new ESM imports and no edits to frozen conq.js.
// Some Conquest feat notifications live in NOTES outside the v1 save; roll them
// back on any denied/uncertain checkpoint, alongside writer's rollback of S.
function cqVerifiedEconomyClick(d) {
  if (d.cqnode === undefined && d.cqsec === undefined && d.cqbuy === undefined &&
      d.cqjbuy === undefined && d.cqmed === undefined && d.cqrf === undefined &&
      d.cqdon === undefined && d.cqdoff === undefined) return false;
  if (!loadSave.writer.state().gated) return d.cqjbuy !== undefined && d.shopquote !== undefined; // B0 remains legacy-only
  const r = openSquadSel.conquestClaimRules();
  const run = stage => {
    const before = r.notes.length;
    const tx = loadSave.writer.transact(stage, giveRewards.presentationHooks);
    if (!tx.ok) r.notes.length = before;
    return tx;
  };
  const nodeKeyValid = k => /^[0-4]-(?:[0-9]|1[01])-[0-9]+$/.test(k);
  if (d.cqnode !== undefined) {
    const key = String(d.cqnode);
    if (!nodeKeyValid(key)) return true;
    const tx = run(() => {
      const C = r.cq(), a = r.cqNode(key);
      if (!a) return { commit: false, value: { kind: 'invalid' } };
      if (a.type !== 'cache' || C.done[key] || !r.cqOpen(a))
        return { commit: false, value: { kind: 'select', key } };
      C.sel = key;
      C.done[key] = 1;
      r.cqCommitRoute(a);
      return { kind: 'unlocked' };
    });
    if (!tx.ok) {
      // Original cqClick persists only a newly opened cache. Other node taps
      // set a local map selection without a storage write; retain that contract.
      if (tx.status === 'cancelled' && tx.value?.kind === 'select' &&
          loadSave.writer.state().status === 'owned') {
        r.cq().sel = key;
        render();
      }
      return true;
    }
    render();
    return true;
  }
  if (d.cqsec !== undefined) {
    const sec = Number(d.cqsec);
    if (!Number.isInteger(sec) || sec < 0 || sec > 4) return true;
    const tx = run(() => {
      const C = r.cq();
      if (!C.diff || sec > C.open) return { commit: false, value: 'sector-locked' };
      if (C.sec === sec && C.sel === null)
        return { commit: false, value: 'no-change' };
      C.sec = sec;
      C.sel = null;
      return sec;
    });
    if (d.cqenter && (tx.ok || (tx.status === 'cancelled' && tx.value === 'no-change' && loadSave.writer.state().status === 'owned'))) cqClick({cqscreen:'map'});
    else if (tx.ok) render();
    return true;
  }
  if (d.cqbuy !== undefined) {
    const spec = String(d.cqbuy), sep = spec.indexOf(':');
    if (sep < 0 || spec.indexOf(':', sep + 1) >= 0) return true;
    const key = spec.slice(0, sep), idx = Number(spec.slice(sep + 1));
    if (!nodeKeyValid(key) || !/^(0|[1-9][0-9]*)$/.test(spec.slice(sep + 1)) ||
        !Number.isSafeInteger(idx)) return true;
    const tx = run(() => {
      const C = r.cq(), a = r.cqNode(key);
      if (!a || a.type !== 'cache' || !C.done[key])
        return { commit: false, value: 'cache-locked' };
      const got = C.buy[key] || [];
      if (got.includes(idx)) return { commit: false, value: 'sold' };
      const item = r.cqGoods(key)[idx];
      if (!item || !Array.isArray(item.cost)) return { commit: false, value: 'unknown-item' };
      const [resource, price] = item.cost;
      if (!Number.isFinite(price) || price < 0 ||
          getRes(resource) < price)
        return { commit: false, value: { kind: 'short', resource } };
      addRes(resource, -price);
      (C.buy[key] ??= []).push(idx);
      const lines = item.rw ? giveRewards(item.rw) : [item.use()];
      return { kind: 'purchased', lines };
    });
    if (!tx.ok) {
      if (tx.status === 'cancelled' && tx.value?.kind === 'short') openInfo(tx.value.resource);
      return true;
    }
    toast(tx.value.lines.join(' · '));
    render();
    return true;
  }
  if (d.cqjbuy !== undefined) {
    const key = String(d.cqjbuy);
    const intent = d.shopquote !== undefined ? takePostQuote(key,String(d.shopquote),'cqjbuy') : null;
    if(d.shopquote !== undefined && !intent)return true;
    const tx = run(() => {
      const item = r.cqShopOffer().find(x => x.key === key);
      if(intent && !jihadQuoteCurrent(intent,item))return {commit:false,value:'stale-quote'};
      if (!item || item.sold) return { commit: false, value: 'sold' };
      if ((S.jt || 0) < item.price)
        return { commit: false, value: 'short-trophies' };
      S.jt -= item.price;
      let notice;
      if (key === 'med') {
        S.cqMed = (S.cqMed || 0) + 1;
        notice = 'Аптечка в запасе';
      } else if (key === 'med3') {
        S.cqMed = (S.cqMed || 0) + 3;
        notice = '+3 аптечки';
      } else {
        const disk = key.slice(2), C = r.cq();
        if (!key.startsWith('d:') || !r.CQ_DISKS[disk] ||
            C.disks.some(x => x.k === disk))
          return { commit: false, value: 'disk-owned' };
        if (!S.cqShop || S.cqShop.wk !== C.wk)
          S.cqShop = { wk: C.wk, b: {} };
        S.cqShop.b[key] = 1;
        r.cqAddDisk(disk);
        notice = 'Диск «' + r.CQ_DISKS[disk].n + '» — ' +
          (C.disks.find(x => x.k === disk).on ? 'надет' : 'в запасе');
      }
      return notice;
    });
    if (!tx.ok) {
      if(intent){render();toast('Предложение изменилось или недоступно');return true;}
      if (tx.status === 'cancelled' && tx.value === 'short-trophies')
        toast('Не хватает трофеев Джихада');
      return true;
    }
    if(intent){
      const receipt=marketRows('jihad').find(o=>o.key===key);
      if(receipt)postPurchaseReceipt(receipt);else toast(tx.value);
    }else toast(tx.value);
    render();
    return true;
  }
  if (d.cqmed !== undefined) {
    const id = String(d.cqmed);
    if (!CH[id] || !prog(id)?.stars) return true;
    const tx = run(() => {
      if (!S.cqMed || r.cqSta(id) >= 100)
        return { commit: false, value: 'no-medkit-or-full' };
      S.cqMed--;
      r.cqStaSet(id, r.cqSta(id) + r.CQ_MED);
      return r.cqSta(id);
    });
    if (!tx.ok) return true;
    toast(CH[id].sn + ': выносливость ' + tx.value + '%');
    render();
    return true;
  }
  if (d.cqrf !== undefined) {
    const needed = Number(d.cqrf), want = Number.isFinite(needed) && needed > 0 ? needed : 0;
    const tx = run(() => {
      const n = r.cqRfN(), price = r.cqRfCost();
      if (n >= r.CQ_REFILL_MAX)
        return { commit: false, value: 'daily-limit' };
      if (S.cry < price)
        return { commit: false, value: 'short-crystals' };
      S.cry -= price;
      r.cqEn();
      r.cq().en += r.CQ_RF_AMT;
      S.cqRf = { d: todayKey(), n: n + 1 };
      return r.cq().en;
    });
    if (!tx.ok) {
      if (tx.status === 'cancelled' && tx.value === 'short-crystals')
        openInfo('cry');
      return true;
    }
    toast('+' + r.CQ_RF_AMT + ' Решимости');
    if (view === 'conq') render();
    // Presentation-only delegate reopens the frozen view's refill window.
    // No legacy payment branch is ever invoked after this transaction.
    cqClick({ cqres: '1' });
    return true;
  }
  const equip = d.cqdon !== undefined, key = String(equip ? d.cqdon : d.cqdoff);
  const tx = run(() => {
    const C = r.cq(), disk = C.disks.find(x => x.k === key);
    if (!disk) return { commit: false, value: 'not-owned' };
    if (equip) {
      if (disk.on || !r.cqCanOn(key))
        return { commit: false, value: 'cannot-equip' };
      disk.on = 1;
    } else {
      if (!disk.on) return { commit: false, value: 'not-equipped' };
      if (!r.cqEnSpend(r.CQ_EN.unequip))
        return { commit: false, value: 'short-energy' };
      disk.on = 0;
    }
    return true;
  });
  if (!tx.ok) {
    if (tx.status === 'cancelled' && tx.value === 'short-energy')
      toast('Нужно ' + r.CQ_EN.unequip + ' Решимости');
    return true;
  }
  render();
  cqClick({ cqdisks: '1' }); // presentation-only read of saved state
  return true;
}

// ARCH-02C-B6b: paid hero actions use one checked save snapshot. Re-read the
// hero/recipe and all costs in the writer's DETACHED S, never mutate a captured
// live prog() reference or show an upgrade celebration before verified IO.
// The original handlers below remain reachable only by the B0 ungated harness.
function verifiedUpgradeClick(d) {
  if(d.findall!==undefined){
    // Explicit R6 bulk equip: one checkpoint, never an ungated partial write.
    if(!loadSave.writer.state().gated)return true;
    const cid=String(d.findall);
    const tx=loadSave.writer.transact(()=>{
      const p=S.roster?.[cid], plan=openInfo.findGearSetPlan(cid);
      if(!p||!plan?.slots.length)return {commit:false,value:'none-ready'};
      Object.assign(S.inv,plan.inventory);Object.assign(S.gearParts,plan.parts);
      Object.assign(S.gearOwned,plan.owned);S.solari=plan.currencies.sol;S.plast=plan.currencies.pl;
      p.eq=plan.equipped;quest('craft',plan.slots.length);
      return {slots:plan.slots};
    });
    if(!tx.ok)return true;
    toast('Установлено предметов: '+tx.value.slots.length);
    render();openItem(cid,itemCtx?.cid===cid?itemCtx.k:0);heroUpgradeFeedback(cid);
    openInfo.findEquipReceipt?.(cid,tx.value.slots);
    return true;
  }
  if (!loadSave.writer.state().gated) return false;
  if (!['glopen', 'skup', 'buildpart', 'craft', 'gup', 'relic', 'lvlto',
    'lvl', 'lvl5', 'star', 'gear'].some(k => d[k] !== undefined)) return false;
  if (d.glopen !== undefined) {
    const id = String(d.glopen);
    if (!CH[id]) return true;
    const tx = loadSave.writer.transact(() => {
      const p = prog(id);
      if (!p.stars || p.gl) return { commit: false, value: 'locked' };
      if (S.wol < 1) return { commit: false, value: 'wol' };
      S.wol -= 1; p.gl = true;
      return true;
    });
    if (!tx.ok) { if (tx.status === 'cancelled' && tx.value === 'wol') hcFind('wol'); return true; }
    toast('Ультимативная способность открыта!'); render(); openDetail(id); heroUpgradeFeedback(id);
    return true;
  }
  if (d.skup !== undefined) {
    const [id, key, extra] = String(d.skup).split(':');
    if (!CH[id] || extra !== undefined || !['basic','special','ult','passive','leader'].includes(key)) return true;
    const tx = loadSave.writer.transact(() => {
      const p = prog(id), lv = p.sk[key] || 1;
      if (!p.stars || lv >= skMax(CH[id], key))
        return { commit: false, value: { reason: 'locked' } };
      const c = skCost(lv + 1), lack = lackKey(c);
      if (lack) return { commit: false, value: { reason: lack } };
      S.solari -= c.sol; S.folio -= c.folio || 0;
      S.seal -= c.seal || 0; S.wol -= c.wol || 0;
      p.sk[key] = lv + 1;
      quest('skill');
      return { level: lv + 1 };
    });
    if (!tx.ok) {
      const reason = tx.status === 'cancelled' && tx.value?.reason;
      if (reason && reason !== 'locked') hcFind(reason);
      return true;
    }
    toast(`${CH[id].sn}: умение повышено до ${tx.value.level}`);
    render(); openDetail(id); heroUpgradeFeedback(id);
    return true;
  }
  if (d.buildpart !== undefined || d.craft !== undefined) {
    if (!itemCtx) return true;
    const { cid, k } = itemCtx;
    if (!CH[cid] || !Number.isInteger(k) || k < 0 || k > 5) return true;
    const partId = d.buildpart !== undefined ? String(d.buildpart) : null;
    const tx = loadSave.writer.transact(() => {
      const p = prog(cid), s = slotState(cid, k);
      if (!p.stars || (partId === null && p.eq[k]))
        return { commit: false, value: 'locked' };
      const wallet = { sol: S.solari, pl: S.plast };
      const result = partId === null
        ? craftAndEquip(s.it.id, S.inv, S.gearParts, wallet, S.gearOwned)
        : buildPart(s.it.id, partId, S.inv, S.gearParts, wallet);
      if (!result.ok) return { commit: false, value: 'resources' };
      S.solari = wallet.sol; S.plast = wallet.pl;
      if (partId === null) { p.eq[k] = true; quest('craft'); }
      return { name: s.it.n };
    });
    if (!tx.ok) {
      if (tx.status === 'cancelled' && tx.value === 'resources')
        toast(partId === null ? 'Недостаточно материалов для сборки' : 'Недостаточно материалов');
      return true;
    }
    toast(partId === null ? `${tx.value.name} надет: ${CH[cid].sn}` : 'Компонент создан');
    if (partId === null && $('#overlay2 .isheet')) closeInfo(true);
    render(); openItem(cid, k);
    if (partId === null) heroUpgradeFeedback(cid);
    return true;
  }
  if (d.gup !== undefined) {
    const id = String(d.gup);
    if (!CH[id]) return true;
    const s0 = heroSnap(id);
    const tx = loadSave.writer.transact(() => {
      const p = prog(id);
      if (p.gear >= MAX_GEAR || p.gear >= gearCap() || !p.eq.every(Boolean) ||
        S.solari < GEAR_UP_SOL(p.gear)) return { commit: false, value: 'locked' };
      const from = p.gear;
      S.solari -= GEAR_UP_SOL(p.gear);
      p.gear++; p.eq = [false, false, false, false, false, false];
      return { from, to: p.gear };
    });
    if (!tx.ok) return true;
    celebQueue({ type: 'hup', kind: 'gear', id, from: ROMAN[tx.value.from], to: ROMAN[tx.value.to], s0 });
    render(); openDetail(id); heroUpgradeFeedback(id);
    return true;
  }
  if (d.relic !== undefined) {
    const id = String(d.relic);
    if (!CH[id]) return true;
    const s0 = heroSnap(id);
    const tx = loadSave.writer.transact(() => {
      const result = relicBuy(S, id, prog(id));
      if (!result.ok) return { commit: false, value: result.reason };
      return result.level;
    });
    if (!tx.ok) {
      if (tx.status === 'cancelled' && tx.value !== 'locked') hcFind(tx.value);
      return true;
    }
    celebQueue({ type: 'hup', kind: 'relic', id, from: MEM(tx.value - 1), to: MEM(tx.value), s0 });
    render(); openDetail(id); heroUpgradeFeedback(id, 'relic');
    return true;
  }
  if (d.lvlto !== undefined || d.lvl !== undefined || d.lvl5 !== undefined) {
    const slider = d.lvlto !== undefined;
    const id = String(slider ? d.lvlto : d.lvl5 || d.lvl);
    if (!CH[id]) return true;
    const s0 = slider ? heroSnap(id) : null;
    const tx = loadSave.writer.transact(() => {
      const p = prog(id), from = p.lvl;
      if (!p.stars) return { commit: false, value: 'locked' };
      if (slider) {
        const to = Math.min(heroCap(), +($('#lvlr') || {}).value || from);
        if (!Number.isInteger(to) || to <= from) return { commit: false, value: 'locked' };
        const cost = lvlCost(from, to);
        if (S.solari < cost) return { commit: false, value: 'sol' };
        S.solari -= cost; quest('lvl', to - from); p.lvl = to;
      } else {
        let n = d.lvl5 !== undefined ? 5 : 1;
        while (n-- > 0 && p.lvl < MAX_LVL && S.solari >= LVL_COST(p.lvl)) {
          S.solari -= LVL_COST(p.lvl); p.lvl++; quest('lvl');
        }
        if (p.lvl === from) return { commit: false, value: 'sol' };
      }
      return { from, to: p.lvl };
    });
    if (!tx.ok) {
      if (tx.status === 'cancelled' && tx.value === 'sol') { toast('Не хватает соляриев'); openInfo('sol'); }
      return true;
    }
    if (slider) celebQueue({ type: 'hup', kind: 'lvl', id, from: tx.value.from, to: tx.value.to, s0 });
    render(); openDetail(id); if (!slider) heroUpgradeFeedback(id);
    return true;
  }
  if (d.star !== undefined) {
    const id = String(d.star);
    if (!CH[id]) return true;
    const pw0 = unitPower(CH[id], prog(id));
    const tx = loadSave.writer.transact(() => {
      const p = prog(id), need = nextShards(p);
      if (!need || p.shards < need) return { commit: false, value: 'shards' };
      const price = STAR_COST(p.stars);
      if (S.solari < price) return { commit: false, value: 'sol' };
      const from = p.stars;
      S.solari -= price; p.shards -= need; p.stars++;
      return { from, to: p.stars };
    });
    if (!tx.ok) {
      if (tx.status === 'cancelled' && tx.value === 'shards') openInfo('shard:' + id);
      if (tx.status === 'cancelled' && tx.value === 'sol') openInfo('sol');
      return true;
    }
    toast(`${CH[id].sn}: ${tx.value.to}★`);
    setTimeout(() => celebQueue({ type: 'star', id, from: tx.value.from, to: tx.value.to, pw0 }), 0);
    if (infoKey) refreshAll(); else { render(); openDetail(id); }
    heroUpgradeFeedback(id, 'star');
    return true;
  }
  if (d.gear !== undefined) {
    const id = String(d.gear);
    if (!CH[id]) return true;
    const tx = loadSave.writer.transact(() => {
      const p = prog(id), c = GEAR_COST(p.gear);
      if (p.gear >= MAX_GEAR || S.solari < c.sol || S.plast < c.pl)
        return { commit: false, value: 'locked' };
      S.solari -= c.sol; S.plast -= c.pl; p.gear++;
    });
    if (tx.ok) { render(); openDetail(id); heroUpgradeFeedback(id); }
    return true;
  }
  return false;
}

// ARCH-02C-B6c: raid session initialization has no energy debit, but it is
// nevertheless durable progress. A failed write cannot announce a new raid
// over a still-committed previous raid. Preserve original restart semantics.
function verifiedRaidStartClick(d) {
  if(d.raidstart===undefined)return false;
  const tier=Number(d.raidstart);
  if(!Number.isInteger(tier)||!RAID2_TIERS[tier]||BT?.B&&!BT.done)return true;
  const start=()=>raid2Start(S,tier)?{tier}:{commit:false,value:'unavailable'};
  if(loadSave.writer.state().gated){
    const tx=loadSave.writer.transact(start);
    if(tx.ok)render();else if(tx.status==='cancelled')toast('Экспедиция недоступна');
  }else if(raid2Start(S,tier)){persist();render();}
  return true;
}

// ===== events =====
document.addEventListener('click', e => {
  const sl = e.target.closest('[data-sqlead]'); if (sl) { const a = sqArr(), k = +sl.dataset.sqlead, id = a[k]; a.splice(k, 1); a.unshift(id); if(SQ?.mode!=='raid-training')persist(); return renderSquadSel(); }
  const sr = e.target.closest('[data-sqrm]'); if (sr) { sqArr().splice(+sr.dataset.sqrm, 1); if(SQ?.mode!=='raid-training')persist(); return renderSquadSel(); }
  const inf = e.target.closest('[data-info]');
  if (inf && (inf.matches('button.hud-cell, button.sa-wallet') || !inf.closest('button')) && !(BT && BT.B && !BT.done)) { openInfo(inf.dataset.info); return; }
  if (BT && BT.lpFired) { BT.lpFired = false; e.preventDefault(); e.stopPropagation(); return; }
  if (e.target.closest('#bpop') && (!e.target.closest('.bpopbox') || e.target.closest('[data-bpopx]'))) return bPopClose();
  if (e.target.closest('#bpop')) { const b = e.target.closest('button'); if (b?.dataset.atrChoice!==undefined) return chooseAtreidesCommand(Number(b.dataset.atrChoice)); if (b) meta2Click(b.dataset); return; }
  if(BT?.atrCommand?.fan && e.target.closest('#battle')){
    const action=e.target.closest('[data-atr-group],[data-atr-target],[data-atr-cancel],[data-atr-back]');
    if(action){const d=action.dataset;if(d.atrGroup!==undefined)return chooseAtreidesGroup(Number(d.atrGroup));if(d.atrTarget!==undefined)return chooseAtreidesTarget(d.atrTarget);return cancelAtreidesFan(d.atrBack!==undefined);}
    const unit=e.target.closest('.unit');
    if(unit&&BT.atrCommand.group!==undefined)return chooseAtreidesTarget(unit.dataset.uid);
    if(unit&&unit.classList.contains('tgt')){BT.atrCommand=null;BT.cur=unit.dataset.uid;renderBattle();return;}
  }
  const t = e.target.closest('button, [data-fxu], .unit.tgt, .detail');
  if (!t) return;
  const d = t.dataset;
  if (d.rwok) { const w = $('#rwwin'); if (w) w.remove(); setTimeout(() => { showCeleb(); renderNotes(); }, 50); return; }
  if (recyclerClick(d)) { e.stopImmediatePropagation(); return; }
  if (d.ixenter) {
    closeInfo(true); closeOverlay();
    // The camp is a separate entrance; use the existing initializer so a
    // previous shop/FIND basket never leaks into this visit.
    const back = d.ixenter === 'camp' ? () => { set_view('lobby'); render(); } : null;
    recyclerClick.start(null, 1, [], back); render(); return;
  }
  if (metaClick(d) || meta2Click(d) || celebClick(d) || cqVerifiedClaimClick(d) || cqVerifiedDiskClick(d) || cqVerifiedEconomyClick(d) || cqClick(d)) return;
  if (verifiedUpgradeClick(d)) return;
  if (verifiedRaidStartClick(d)) return;
  if(raid2ViewAction(d)){render();return;}
  if (d.lgHome!==undefined){legendReset();set_view('legend');return render();}
  if ((view==='legend'||view==='baron_journey') && legendAction(d,view==='baron_journey'?'baron_legend':'muaddib'))return render();
  if (d.bh9Stage !== undefined) { if (selectBaronStage(Number(d.bh9Stage))) render(); return; }
  if (d.bh9Start !== undefined) { const outcome=launchBaronLegend(Number(d.bh9Start)); if (!outcome.ok) toast('Восхождение недоступно: '+outcome.reason); return; }
  if (d.storyEvent) { if(selectStoryEvent(d.storyEvent))render(); return; }
  if (d.storyStage !== undefined) { if(selectStoryStage(Number(d.storyStage)))render(); return; }
  if (d.storyStart) {
    const [id,index]=d.storyStart.split(':');
    const prepared=prepareStoryUnlockBattle(S,id,Number(index),todayKey());
    if(!prepared.ok) { toast('Событие пока недоступно: '+prepared.reason); return; }
    if(!launchStoryUnlock(prepared))toast('Не удалось начать сюжетный бой');
    return;
  }
  if (d.c20focus) { campaign20FocusCurrent(); return; }
  if (d.c20item) { openInfo(d.c20item); return; }
  if (d.c20farm!==undefined) {
    const id=Number(d.c20farm);
    if (!campaign20JumpToMission(id)) return;
    closeInfo(true); closeOverlay();
    set_view('camp'); render(); return;
  }
  if (campaign20Action(d)) { render(); return; }
  if (d.v) { if (d.v === 'camp') campaign20Start(); if(d.v==='legend'||d.v==='baron_journey')legendReset(); set_view(d.v); render(); return; }
  if (d.csel !== undefined) { set_campSel(+d.csel); render(); return; }
  if (d.iclose !== undefined && (t.tagName === 'BUTTON' || e.target === t)) return closeInfo();
  if (d.goto) { closeInfo(true); if (BT && BT.B) leaveBattle(); closeOverlay(); set_view(d.goto); render(); return; }
  if (d.refill) return doRefill(d.refill);
  if(d.lgMem && (view==='legend'||view==='baron_journey') && CH[d.lgMem] && prog(d.lgMem)?.stars){openDetail(d.lgMem);return hcMem(d.lgMem);}
  if (d.shfind) return openInfo('shard:' + d.shfind);
  if (d.bio) return openInfo('bio:' + d.bio);
  if (d.glopen) { const p = prog(d.glopen); if (!p.stars) return toast('Сначала откройте персонажа'); if (S.wol < 1) return hcFind('wol'); S.wol -= 1; p.gl = true; persist(); toast('Ультимативная способность открыта!'); render(); return openDetail(d.glopen); }
  if (d.rotok) { try { sessionStorage.setItem('rotok', '1'); } catch (e) {} $('#rotate').hidden = true; return; }
  if (d.fullscr) { const el = document.documentElement; Promise.resolve(el.requestFullscreen && el.requestFullscreen()).then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape')).catch(() => {}).finally(() => { $('#rotate').hidden = true; }); return; }
  if (d.ui03filter !== undefined) return setDailyUiFilter(d.ui03filter);
  if (d.ui03day !== undefined) return selectCalendarDay(Number(d.ui03day));
  if (d.ui03daily !== undefined) { closeInfo(true); set_view('daily'); return render(); }
  if (d.cal) return openCalendar();
  if (d.calclaim) return claimLogin();
  if (d.qclaim) return claimQuest(d.qclaim, false, claimQuest.renderedDay);
  if (d.qall) return claimQuest.all(claimQuest.renderedDay);
  if (d.qchest) return claimChest(claimChest.renderedDay);
  if (d.sqgo) return sqGo();
  if (d.sqback) { set_SQ(null); closeOverlay(); render(); return; }
  if (d.sqclear) { sqArr().length = 0; if(SQ?.mode!=='raid-training')persist(); return renderSquadSel(); }
  if (d.sqf) { SQ.f = d.sqf; return renderSquadSel(); }
  if (d.sqadd) { const a = sqArr(), id = d.sqadd; if (a.includes(id)) a.splice(a.indexOf(id), 1); else if (isLegend(id) && a.some(isLegend)) { toast('В отряде может быть только одна легенда'); return; } else if (a.length < (SQ && SQ.mode === 'journey' && SQ.i >= 3 ? 4 : 5)) a.push(id); else { toast(SQ && SQ.mode === 'journey' && SQ.i >= 3 ? 'Можно выбрать только четырёх героев' : 'В отряде уже 5 бойцов: уберите кого-нибудь'); return; } if(SQ?.mode!=='raid-training')persist(); return renderSquadSel(); }
  if (d.skup) {
    const [cid, k] = d.skup.split(':'), p = prog(cid), lv = p.sk[k] || 1;
    if (!p.stars || lv >= skMax(CH[cid], k)) return;
    const c = skCost(lv + 1), lack = lackKey(c); if (lack) return hcFind(lack);
    S.solari -= c.sol; S.folio -= c.folio || 0; S.seal -= c.seal || 0; S.wol -= c.wol || 0; p.sk[k] = lv + 1; quest('skill');
    persist(); toast(`${CH[cid].sn}: умение повышено до ${lv + 1}`); render(); return openDetail(cid);
  }
  if (d.dlgnext) return dlgNext();
  if (d.dlgskip) return dlgEnd();
  if (d.dlgview !== undefined) return playDialog(+d.dlgview, null);
  if (d.dlgtoggle) { S.skipDlg = !S.skipDlg; persist(); render(); return; }
  if (d.iswitch) return openInfo(d.iswitch);
  if (d.ishow) { closeInfo(true); return openDetail(d.ishow); }
  if (d.xsim) return doXSim(d.xsim);
  if (d.jkey) { LEGEND_UI.mode='dossier'; S.jKey = d.jkey; persist(); closeInfo(true); closeOverlay(); set_view('legend'); render(); return; }
  if (d.ctab) { campaign20Legacy(); S.campTab = d.ctab; set_campSel(null); closeInfo(true); closeOverlay(); set_view('camp'); render(); return; }
  if (d.cch !== undefined) { S.campCh[S.campTab] = +d.cch; set_campSel(null); render(); return; }
  if (shopPostAction(d)) return;
  if (d.shoptab) { S.shopTab = d.shoptab; closeInfo(true); closeOverlay(); set_view('shop'); render(); return; }
  if (d.goto === 'chron') { S.campTab = 'C'; set_campSel(null); closeInfo(true); closeOverlay(); set_view('camp'); render(); return; }
  if (d.node !== undefined) { const i=Number(d.node); if(!Number.isInteger(i)||!NODES[i]||!nodeOpen(i))return; closeInfo(true); if (BT && BT.B) leaveBattle(); return openSquadSel('camp', i); }
  if (d.sim !== undefined) return openSim(+d.sim);
  if (d.simgo) return runSim();
  if (rosterClick(d)) return;
  if (d.open) return openDetail(d.open);
  if (d.slot) { const [cid, k] = d.slot.split(':'); return openItem(cid, +k); }
  if (d.gearpart && itemCtx) return openItem(itemCtx.cid, itemCtx.k, d.gearpart);
  if (d.gearroot && itemCtx) return openItem(itemCtx.cid, itemCtx.k);
  if (d.gearfind && itemCtx) {
    const { cid, k, partId } = itemCtx, it = slotState(cid, k).it;
    set_INFO_BACK({ label: 'К предмету', open: () => openItem(cid, k, partId) });
    return openInfo(partId ? 'gefrag:' + (partId.replace(/^part:/,'frag:')) : 'gegear:' + it.id);
  }
  if (d.buildpart && itemCtx) {
    const { cid, k } = itemCtx, it = slotState(cid, k).it;
    const wallet = { sol: S.solari, pl: S.plast };
    const res = buildPart(it.id, d.buildpart, S.inv, S.gearParts, wallet);
    if (!res.ok) return toast('Недостаточно материалов');
    S.solari = wallet.sol; S.plast = wallet.pl;
    persist(); toast('Компонент создан');
    render(); return openItem(cid, k);
  }
  if (d.iback) { if ($('#overlay2 .isheet')) closeInfo(true); return openDetail(d.iback); }
  if (d.goraid) { closeOverlay(); set_view('raid'); render(); return; }
  if (d.craft && itemCtx) {
    const { cid, k } = itemCtx, s = slotState(cid, k), p = prog(cid);
    if (p.eq[k] || !p.stars) return;
    const wallet = { sol: S.solari, pl: S.plast };
    const result = craftAndEquip(s.it.id, S.inv, S.gearParts, wallet, S.gearOwned);
    if (!result.ok) return toast('Недостаточно материалов для сборки');
    S.solari = wallet.sol; S.plast = wallet.pl;
    p.eq[k] = true; quest('craft'); persist();
    toast(`${s.it.n} надет: ${CH[cid].sn}`);
    if ($('#overlay2 .isheet')) closeInfo(true);
    render(); return openDetail(cid);
  }
  if (d.gup) { const p = prog(d.gup); if (p.gear < MAX_GEAR && p.gear < gearCap() && p.eq.every(Boolean) && S.solari >= GEAR_UP_SOL(p.gear)) { const s0 = heroSnap(d.gup); S.solari -= GEAR_UP_SOL(p.gear); p.gear++; p.eq = [false, false, false, false, false, false]; persist(); celebQueue({ type: 'hup', kind: 'gear', id: d.gup, from: ROMAN[p.gear - 1], to: ROMAN[p.gear], s0 }); } render(); return openDetail(d.gup); }
  if (d.relic) {
    const id = d.relic, p = prog(id), s0 = heroSnap(id);
    const result = relicBuy(S, id, p);
    if (!result.ok) return result.reason === 'locked' ? null : hcFind(result.reason);
    persist(); celebQueue({ type: 'hup', kind: 'relic', id, from: MEM(result.level - 1), to: MEM(result.level), s0 });
    render(); return openDetail(id);
  }
  if (d.dnav) return detailNav(+d.dnav);
  if (d.hcsk) return hcSkill(d.hcsk);
  if (d.hcmem) return hcMem(d.hcmem);
  if (d.hcstat) return hcStat();
  if (d.skt) return skTab(+d.skt);
  if (d.hcfind) { const result=hcFind(d.hcfind);if(d.ixorigin&&Object.hasOwn(SCRAP,d.hcfind))openInfo.ixMemory={hero:d.ixorigin,kind:d.hcfind,need:Number(d.ixneed)||1};return result; }
  if (d.ibk) return infoBack();
  if (d.isim) { return doXSim(d.isim); }
  if (false) {
    const [i, kk] = d.isim.split(':').map(Number), cost = kk * BATTLE_WATER; tickWater();
    if (S.water < cost || S.cleared[i] !== 3) return;
    const wasFull = S.water >= WMAX(); S.water -= cost; quest('water', cost); if (wasFull) S.waterTs = Date.now();
    const before = itemCtx ? (S.inv[slotState(itemCtx.cid, itemCtx.k).it.id] || 0) : 0;
    simCore(i, kk); persist(); render();
    if (itemCtx) { const after = S.inv[slotState(itemCtx.cid, itemCtx.k).it.id] || 0; toast(`Симуляция ×${kk}: +${amt('frag', after - before)} нужного предмета`); openItem(itemCtx.cid, itemCtx.k); }
    return;
  }
  if (d.fbuy) {
    const parts = d.fbuy.split(':'), q = Number(parts.pop()), id = parts.join(':');
    const item = ITEMS[id.startsWith('frag:') ? id.split(':')[1] : id];
    if (!item || !Number.isSafeInteger(q) || q < 1 || !id.startsWith('frag:') ||
        !recipeFor(item.id)?.parts?.some(p=>p.materials[0].id===id) || !(SHOP_FRAG[item.t]>0)) return;
    const cost = q * SHOP_FRAG[item.t];
    if (!Number.isSafeInteger(cost)||cost<=0) return;
    const stockOk=()=>Number.isSafeInteger((S.inv[id]||0)+q)&&Number.isSafeInteger(S.inv[id]||0)&&(S.inv[id]||0)>=0;
    if (loadSave.writer.state().gated) {
      const tx = loadSave.writer.transact(() => {
        if (S.teeth < cost||!stockOk()) return { commit: false, value: 'funds' };
        S.teeth -= cost;
        S.inv[id] = (S.inv[id] || 0) + q;
        quest('shop');
        return true;
      });
      if (tx.ok) toast(`+${amt('frag', q)} ${item.n} · компонент`);
      if (tx.ok) { refreshAll(); openInfo.findPurchaseReceipt?.({kind:'fragment',id},q); }
      return; // refused or uncertain write must never reach the legacy purchase
    }
    if (S.teeth >= cost&&stockOk()) {
      S.teeth -= cost; S.inv[id] = (S.inv[id] || 0) + q;
      quest('shop'); persist(); toast(`+${amt('frag', q)} ${item.n} · компонент`);
    }
    refreshAll(); return;
  }
  if (d.dback || (d.close && (t.tagName === 'BUTTON' || e.target === t) && DETAIL_BACK && $('#overlay .csheet'))) { const f = DETAIL_BACK; set_DETAIL_BACK(null); if(f)return f();closeOverlay();if(view==='legend'||view==='baron_journey')render();return; }
  if (d.close && (t.tagName === 'BUTTON' || e.target === t)) {closeOverlay();if(view==='legend'||view==='baron_journey')render();return;}
  if (d.sq) { const id = d.sq; if (S.squad.includes(id)) S.squad = S.squad.filter(x => x !== id); else if (isLegend(id) && S.squad.some(isLegend)) { toast('В отряде может быть только одна легенда'); return; } else if (S.squad.length < 5) S.squad.push(id); persist(); render(); return openDetail(id); }
  if (d.lead) { S.squad = [d.lead, ...S.squad.filter(x => x !== d.lead)]; persist(); render(); return openDetail(d.lead); }
  if (d.sksel) { const [cid, k] = d.sksel.split(':'); set_detailSk(k); const sc = $('#overlay .csheet') && $('#overlay .csheet').scrollTop; openDetail(cid); if ($('#overlay .csheet')) $('#overlay .csheet').scrollTop = sc; return; }
  if (d.lvlto) { const id = d.lvlto, p = prog(id), to = Math.min(heroCap(), +($('#lvlr') || {}).value || p.lvl), c = lvlCost(p.lvl, to); if (to <= p.lvl) return; if (S.solari < c) { toast('Не хватает соляриев'); return openInfo('sol'); } const s0 = heroSnap(id), l0 = p.lvl; S.solari -= c; quest('lvl', to - p.lvl); p.lvl = to; persist(); celebQueue({ type: 'hup', kind: 'lvl', id, from: l0, to, s0 }); render(); return openDetail(id); }
  if (d.lvl || d.lvl5) { const id = d.lvl || d.lvl5, p = prog(id); if (p.lvl < MAX_LVL && S.solari < LVL_COST(p.lvl)) { toast(`Не хватает соляриев`); return openInfo('sol'); } let n = d.lvl5 ? 5 : 1; while (n-- > 0 && p.lvl < MAX_LVL && S.solari >= LVL_COST(p.lvl)) { S.solari -= LVL_COST(p.lvl); p.lvl++; quest('lvl'); } persist(); render(); return openDetail(id); }
  if (d.star) { const p = prog(d.star), need = nextShards(p), st0 = p.stars, pw0 = unitPower(CH[d.star], p); if (need && p.shards < need) return openInfo('shard:' + d.star); setTimeout(() => { if (prog(d.star).stars > st0) celebQueue({ type: 'star', id: d.star, from: st0, to: prog(d.star).stars, pw0 }); }, 0); if (need && p.shards >= need && S.solari < STAR_COST(p.stars)) { toast(`Не хватает ${amt('sol', STAR_COST(p.stars) - S.solari)} соляриев`); return openInfo('sol'); } if (need && p.shards >= need && S.solari >= STAR_COST(p.stars)) { S.solari -= STAR_COST(p.stars); p.shards -= need; p.stars++; toast(`${CH[d.star].sn}: ${p.stars}★`); } persist(); if (infoKey) return refreshAll(); render(); return openDetail(d.star); }
  if (d.gear) { const p = prog(d.gear), c = GEAR_COST(p.gear); if (p.gear < MAX_GEAR && S.solari >= c.sol && S.plast >= c.pl) { S.solari -= c.sol; S.plast -= c.pl; p.gear++; } persist(); render(); return openDetail(d.gear); }
  if (d.pick) {
    const [kind, id] = d.pick.split(':'), box = kind === 'raid' ? S : S.jPicks, key = kind === 'raid' ? 'raidPick' : JK();
    const a = box[key]; if (a.includes(id)) box[key] = a.filter(x => x !== id); else if (a.length < 5) a.push(id); else return toast('В отряде уже пять бойцов');
    persist(); render(); return;
  }
  if (d.raidgo && S.raid) return openSquadSel('raid', S.raid.tier);
  if(d.raidtrain!==undefined&&!S.raid&&raid2Open(S,Number(d.raidtrain)))return openSquadSel('raid-training',Number(d.raidtrain));
  if (false) { const R = S.raid; return launch({ mode: 'raid', scene: RAID_SCENES[R.tier], title: 'Шаи-Хулуд · ' + RAID_TIERS[R.tier].n.split(' · ')[0], squad: S.raidPick.slice(), boss: { tier: R.tier, hp: R.hp, maxHp: R.maxHp } }); }
  if(d.raidend&&S.raid?.version===2){
    if(BT?.B&&!BT.done)return;
    const token=[S.raid.week,S.raid.slot,S.raid.tier,S.raid.hp,S.raid.used.length].join(':');
    if(d.raidtoken!==token)return;
    const settle=()=>settleRaid2()||{commit:false,value:'unavailable'};
    let result;
    if(loadSave.writer.state().gated){const tx=loadSave.writer.transact(settle);if(!tx.ok)return;result=tx.value;}
    else{result=settleRaid2();if(!result)return;persist();}
    render();
    $('#overlay').innerHTML='<div class="r2-overlay">'+raid2ReceiptMarkup(result)+'</div>';
    return;
  }
  if (d.raidend && S.raid) {
    if (t.dataset.confirm !== '1') { t.dataset.confirm = '1'; t.textContent = 'Точно закончить? Нажмите ещё раз'; return; }
    // B4-B3: source raid state, partial fraction, loot and raid deletion
    // belong to ONE checked snapshot. No victory dialog before commit.
    const settleRaid = () => {
      if (!S.raid) return { commit: false, value: 'already-ended' };
      const pct = raidPct(), tier = S.raid.tier, rw = raidReward(tier, pct, false, true), rf = raidFrags(tier, pct), cr = Math.floor([5, 12, 25][tier] * pct * .6);
      S.teeth += rw.teeth; S.plast += rw.pl; S.solari += rw.sol; S.cry += rw.cry; S.folio += rw.folio; S.seal += rw.seal;
      S.ix_plate = (S.ix_plate || 0) + Math.floor(cr / 2);
      grantFrags(rf);
      S.raid = null;
      return { pct, tier, rw, rf, cr };
    };
    let settled;
    if (loadSave.writer.state().gated) {
      const tx = loadSave.writer.transact(settleRaid);
      if (!tx.ok) return; // denied/uncertain storage: retire without showing loot
      settled = tx.value;
    } else {
      settled = settleRaid();
      persist(); // frozen legacy unsafe VM mode, never production
    }
    const { pct, tier, rw, rf, cr } = settled;
    render();
    const lines = [`+${amt('teeth', rw.teeth)} зубов червя`, `+${amt('sol', rw.sol)} соляриев`, `+${amt('pl', rw.pl)} пластали`, `+${amt('cry', rw.cry)} камней су`, `+${amt('folio', rw.folio)} фолиантов`, ...(rw.seal ? [`+${amt('seal', rw.seal)} Печать Ландсраада`] : []), ...(cr ? [`+${amt('ix_plate', Math.floor(cr / 2))} плат Икса`] : []), ...fragLines(rf)];
    $('#overlay').innerHTML = `<div class="result won raidres"><div class="box" role="dialog" aria-modal="true">${WORM_BADGE}<h3>Награда рейда</h3><p class="sub" style="margin:0">${RAID_TIERS[tier].n} · снято ${(pct * 100).toFixed(1)}% здоровья червя</p><ul>${lines.map(l => `<li>${l}</li>`).join('')}</ul><div class="acts" style="justify-content:center"><button class="btn go" data-close="1">Забрать</button><button class="btn" data-toroster="1">Персонажи</button></div></div></div>`;
    return;
  }
  if (d.jgo) return openSquadSel('journey', +d.jgo);
  if (false) { const i = 0, t = JR().tiers[i]; return launch({ mode: 'journey', scene: JR().scenes[i], i, title: `Легенда ${i + 1}. ${t.n}`, desert: t.desert, squad: S.jPicks[JK()].slice(), enemy: t.enemy.map(id => ({ id, lvl: t.el, stars: t.stars, gear: Math.min(5, 1 + Math.floor(t.el / 7)) })) }); }
  if (d.buy) {
    const postIntent = d.shopquote !== undefined ? takePostQuote(String(d.buy),String(d.shopquote)) : null;
    if (d.shopquote !== undefined && !postIntent) return;
    if (loadSave.writer.state().gated) {
      const tx = loadSave.writer.transact(() => {
        // Resolve today's actual offer, price and daily stock under writer
        // authority; the clicked UI may be stale by the time it is handled.
        const item = findShopItem(String(d.buy));
        if (postIntent && !postQuoteCurrent(postIntent,item)) return { commit: false, value: { status: 'stale' } };
        if (!item || shopLeft(item) === 0)
          return { commit: false, value: { status: 'unavailable' } };
        if (getRes(item.cur) < item.price)
          return { commit: false, value: { status: 'funds', currency: item.cur } };
        if(item.lim){const n=buysToday();if(!n)return {commit:false,value:{status:'unavailable'}};n[item.key]=(n[item.key]||0)+1;}
        addRes(item.cur, -item.price);
        quest('shop');
        const unlocked = item.kind === 'sh' ? grantShards(item.id, item.qty) : false;
        if (item.kind !== 'sh') addRes(item.kind, item.qty);
        return { item, unlocked };
      }, giveRewards.presentationHooks);
      if (!tx.ok) {
        if (postIntent) { render(); if (tx.status === 'cancelled') toast('Предложение изменилось или недоступно'); return; }
        if (tx.status === 'cancelled' && tx.value?.status === 'funds') {
          const cur = tx.value.currency;
          toast(`Не хватает: ${RES_INFO[cur] ? RES_INFO[cur].n : 'соляриев'}`);
          openInfo(cur);
        }
        return;
      }
      const { item, unlocked } = tx.value;
      if (postIntent) postPurchaseReceipt(item);
      else if (item.kind === 'sh') toast(`+${amt('shard', item.qty, 'shard:' + item.id)} ${CH[item.id].sn}${unlocked ? ' — открыт!' : ''}`);
      else toast(`+${amt(item.kind, item.qty)} ${RW_NAME[item.kind]}`);
      refreshAll();
      if(!postIntent)openInfo.findPurchaseReceipt?.({kind:item.kind==='sh'?'shard':'resource',id:item.kind==='sh'?item.id:item.kind},item.qty);
      return;
    }
    const it = findShopItem(d.buy); if (postIntent && !postQuoteCurrent(postIntent,it)) { render(); return; } if (!it) return; const left = shopLeft(it); if (left === 0) return; if (getRes(it.cur) < it.price) { toast(`Не хватает: ${RES_INFO[it.cur] ? RES_INFO[it.cur].n : 'соляриев'}`); return openInfo(it.cur); }
    if(it.lim){const n=buysToday();if(!n)return;n[it.key]=(n[it.key]||0)+1;} addRes(it.cur, -it.price); quest('shop');
    if (it.kind === 'sh') { const un = grantShards(it.id, it.qty); toast(`+${amt('shard', it.qty, 'shard:' + it.id)} ${CH[it.id].sn}${un ? ' — открыт!' : ''}`); } else { addRes(it.kind, it.qty); toast(`+${amt(it.kind, it.qty)} ${RW_NAME[it.kind]}`); }
    persist(); refreshAll(); return;
  }
  if (!BT) return;
  if (d.auto) { BT.auto = BT.autoPref = !BT.auto; BT.autoTargetUid = null; if (BT.auto && BT.waiting) { const u = BT.waiting; const p = aiPlan(BT.B, u); doAct(u, p.key, p.target && p.target.uid); } else renderBattle(); return; }
  if (d.bdrawer && BT.pkg9) { BT.atrCommand=null; BT.drawerOpen = !BT.drawerOpen; renderBattle(); return; }
  if (d.hud && BT.pkg9) { BT.hudVisible = !BT.hudVisible; renderBattle(); return; }
  if (d.log) { BT.showLog = !BT.showLog; renderBattle(); return; }
  if (d.speed) { BT.speed = BT.speedPref = BT.speed >= 4 ? 1 : BT.speed * 2; renderBattle(); return; }
  if (d.quit) { clearTimeout(BT.timer); BT.B.over = 'B'; return finish(); }
  if (d.again) { leaveBattle(); return startBattle(+d.again); }
  if(d.lgUnlockOpen){const id=d.lgUnlockOpen;if(BT?.done&&BT.legendUnlock===id&&['muaddib','baron_legend'].includes(id)&&prog(id)?.stars===7){leaveBattle();set_view('squad');render();openDetail(id);}return;}
  if (d.leave === 'lobby') { leaveBattle(); set_view('lobby'); return render(); }
  if (d.tocamp !== undefined || d.cnext !== undefined) {
    const i = +(d.cnext ?? d.tocamp), n = NODES[i], nx = d.cnext !== undefined ? i : (NODES[i + 1] && NODES[i + 1].camp === n.camp && nodeOpen(i + 1) ? i + 1 : (campNodes(n.camp).find(j => nodeOpen(j) && !S.cleared[j]) ?? i));
    leaveBattle(); S.campTab = NODES[nx].camp; S.campCh[NODES[nx].camp] = NODES[nx].c; set_campSel(nx); set_view('camp'); render();
    if (d.cnext !== undefined) openSquadSel('camp', nx);
    return;
  }
  if (d.leave) return leaveBattle();
  if (d.ab && BT.waiting) {
    const u = BT.waiting, k = d.ab;
    if (!abilityReady(BT.B, u, k)) { const cd = u.cd[k] > 0 ? u.cd[k] : 0; toast(k === 'gl' ? 'Ульта ещё не заряжена' : cd ? `Перезарядка: ${cd}` : 'Не хватает меланжа'); return; }
    return useAbil(u, k);
  }
  if (d.fxu && BT) return openFxPop(d.fxu);
  if (t.classList.contains('tgt') && BT.auto && BT.B && !BT.B.over) {
    BT.autoTargetUid = BT.autoTargetUid === t.dataset.uid ? null : t.dataset.uid;
    BT.autoTaunts = BT.B.units.filter(u => u.side === 'B' && u.alive && u.fx.taunt).map(u => u.uid);
    renderBattle(); return;
  }
  if (t.classList.contains('tgt') && BT.waiting) { if (BT.cur !== t.dataset.uid) { BT.cur = t.dataset.uid; renderBattle(); } return; }
});
document.addEventListener('input', e => { if (e.target.id === 'simn') updSim(); });
document.addEventListener('input', e => { if (e.target && e.target.id === 'lvlr') updLvl(); });
document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target && e.target.id === 'pnick') { e.preventDefault(); metaClick({ pnick: 1 }); return; }
  if (DLG) { if (e.key === 'Escape') { dlgEnd(); return; } if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight') { e.preventDefault(); dlgNext(); return; } }
  if (e.key === 'Escape' && $('#bpop')) { bPopClose(); return; }
  if(e.key==='Escape'&&BT?.atrCommand?.fan){cancelAtreidesFan();return;}
  if ((e.key === 'Enter' || e.key === ' ') && document.activeElement && document.activeElement.dataset && document.activeElement.dataset.fxu) { e.preventDefault(); openFxPop(document.activeElement.dataset.fxu); return; }
  if (e.key === 'Escape' && $('#overlay2').innerHTML) { if(view==='recycler'&&$('#overlay2 .ixrmodal'))recyclerClick({ixcancel:'1'});else closeInfo(); return; }
  if (e.key === 'Escape' && SQ) { set_SQ(null); closeOverlay(); render(); return; }
  if (e.key === 'Escape' && !(BT && BT.B) && $('#overlay').innerHTML) closeOverlay();
  if ((e.key === 'Enter' || e.key === ' ') && e.target.classList?.contains('tgt')) { e.preventDefault(); e.target.click(); }
});

