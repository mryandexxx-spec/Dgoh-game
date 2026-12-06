// CAMP-PAN-01 / CAMP-VISUAL-R1: native panorama and actual camp entrances.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { serve } from '../lib/serve.mjs';
const require = createRequire(import.meta.url);
const puppeteer = require('puppeteer-core');
const html = path.resolve(process.argv[2] || 'dist/pwa/index.html');
const shots = path.resolve(process.argv[3] || path.join('dist/pkg10-shots',path.basename(html)==='artifact.html'?'artifact':'pwa'));
const chrome = process.env.CHROME_PATH || ['/usr/bin/google-chrome','/usr/bin/chromium'].find(x=>fs.existsSync(x));
if (!chrome) throw Error('Chrome not found');
const SAVE=fs.readFileSync('tests/fixtures/saves/03-late.json','utf8');
const browser=await puppeteer.launch({executablePath:chrome,headless:true,
  args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const srv=await serve(path.dirname(html));
fs.mkdirSync(shots,{recursive:true});
const expected=['legend','trials','raid','squad','camp','conq','shop','recycler'];
const pans=[0,.5,1,1.5,2];
let fail=0;
// The lobby is rendered before splashOff and the delayed daily-login modal.
// Wait for the real startup UI to finish, rather than tapping through it.
async function settleBoot(page) {
  await page.waitForSelector('#splash',{hidden:true,timeout:15000});
  await page.waitForFunction(()=>{
    try { const s=(0,eval)('start.writerLifecycle()');return s.armed&&!s.blocked&&s.writer.status==='owned'; }
    catch { return false; }
  },{timeout:30000});
  let quiet=0;
  for(let i=0;i<40;i++){
    const covered=await page.evaluate(()=>{
      const detail=document.querySelector('#overlay2 .detail');
      if(detail)detail.querySelector('button[data-iclose="1"]')?.click();
      return !!detail || !!document.querySelector('#splash');
    });
    quiet=covered?0:quiet+1;
    await new Promise(resolve=>setTimeout(resolve,180));
    if(quiet>=7&&await page.evaluate(()=>!document.querySelector('#overlay2 .detail,#splash')))return;
  }
  throw Error('Boot overlays did not settle');
}
async function readyCamp(page) {
  const landmarks=expected.filter(key=>key!=='squad');
  await page.waitForFunction(keys=>{
    const s=(0,eval)('CAMP_STAGE');
    return s?.alive&&s.scene&&s.campAssetsReady===true&&Array.isArray(s.campAssetFiles)&&
      Array.isArray(s.campLandmarkKeys)&&s.campLandmarkKeys.length===keys.length&&
      keys.every(key=>s.campLandmarkKeys.includes(key)&&s.scene.meshes.some(m=>!m.isDisposed()&&m.metadata?.campLandmark===key&&m.getTotalVertices()>0))&&
      s.campAssetFiles.every(file=>s.scene.transformNodes.find(n=>n.name==='camp-model-anchor-'+file)?.getChildMeshes().some(m=>!m.isDisposed()&&m.getTotalVertices()>0));
  },{timeout:45000},landmarks);
  await page.evaluate(async()=>{
    const s=(0,eval)('CAMP_STAGE');
    await Promise.race([s.scene.whenReadyAsync(),new Promise((_,reject)=>setTimeout(()=>reject(Error('Camp scene textures not ready')),30000))]);
    await document.fonts.ready;
  });
  const ready=await page.evaluate(()=>{
    const s=(0,eval)('CAMP_STAGE');
    return {ready:s.scene.isReady(),files:s.campAssetFiles,landmarks:s.campLandmarkKeys,
      squad:(0,eval)('S.squad.slice()'),heroes:Object.values(s.units).map(o=>({id:o.id,authored:!!o.root._authored,clips:!!o.root._clips,
        vertices:[o.root,...o.root.getChildMeshes()].filter(m=>!m.isDisposed()).reduce((n,m)=>n+(m.getTotalVertices?.()||0),0)}))};
  });
  assert.equal(ready.ready,true,'Real camp scene is ready');
  assert.deepEqual(ready.squad,JSON.parse(SAVE).squad,'Fixture keeps its original five heroes');
  assert.deepEqual(ready.heroes.map(o=>o.id),ready.squad,'Actual 3D squad matches the save');
  assert.deepEqual(ready.heroes.map(({id,authored,clips})=>({id,authored,clips})),[
    ...['muaddib','paul','jessica','duncan'].map(id=>({id,authored:true,clips:true})),
    {id:'stilgar',authored:false,clips:false},
  ],'Original four authored rigs and procedural Stilgar are preserved');
  assert.ok(ready.heroes.every(o=>o.vertices>0),'Every original hero has live geometry, including root meshes');
  console.log('PASS camp authored readiness '+JSON.stringify(ready));
}
// Resolve the current node and its hit target together. A physical click is
// required; no synthetic navigation or retry may repair an obscured control.
async function nativeTap(page,selector) {
  const point=await page.evaluate(sel=>{
    for(const el of document.querySelectorAll(sel)){
      const r=el.getBoundingClientRect(),s=getComputedStyle(el),x=r.x+r.width/2,y=r.y+r.height/2;
      if(el.disabled||s.visibility==='hidden'||s.display==='none'||r.width<=0||r.height<=0||x<=0||x>=innerWidth||y<=0||y>=innerHeight||!el.contains(document.elementFromPoint(x,y)))continue;
      window.__campLastTap=null;
      document.addEventListener('click',e=>{
        window.__campLastTap={trusted:e.isTrusted,matched:!!e.target.closest(sel),mode:e.target.closest('[data-mode]')?.dataset.mode};
      },{capture:true,once:true});
      return {x,y};
    }
    return null;
  },selector);
  assert.ok(point,'No native hit target: '+selector);
  await page.touchscreen.tap(point.x,point.y);
  await page.waitForFunction(()=>!!window.__campLastTap,{timeout:5000});
  const click=await page.evaluate(()=>window.__campLastTap);
  assert.ok(click.trusted&&click.matched,'Untrusted/wrong camp click: '+selector+' '+JSON.stringify(click));
  return click;
}
async function movePan(page,pan) {
  await page.evaluate(p=>{const r=document.querySelector('.lobby-scroll2d');r.scrollLeft=p*r.clientWidth;},pan);
  await page.waitForFunction(p=>{
    const l=document.querySelector('.lobby'),r=l?.querySelector('.lobby-scroll2d');
    return l&&r&&Math.abs(+l.dataset.lrail-p)<.01&&Math.abs(r.scrollLeft/r.clientWidth-p)<.01;
  },{timeout:8000},pan);
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
}
async function noPageScroll(page,label) {
  const box=await page.evaluate(()=>{
    // The historical HTML artifact uses quirks mode. With both roots clipped,
    // scrollingElement may be null; measure both actual roots and the window.
    const roots=[document.documentElement,document.body];
    return {mode:document.compatMode,extraX:Math.max(...roots.map(r=>r.scrollWidth))-innerWidth,
      extraY:Math.max(...roots.map(r=>r.scrollHeight))-innerHeight,x:scrollX,y:scrollY,
      offsets:roots.flatMap(r=>[r.scrollLeft,r.scrollTop])};
  });
  assert.ok(box.extraX<=1&&box.extraY<=1&&box.x===0&&box.y===0&&box.offsets.every(n=>n===0),label+': only the camp rail may scroll '+JSON.stringify(box));
}
async function enterMode(page,mode,candidates=pans) {
  let pan;
  for(const p of candidates){
    await movePan(page,p);
    const reachable=await page.evaluate(id=>{
      const b=document.querySelector('.lobby .spot[data-mode="'+id+'"]'),el=b?.querySelector('.slabel');
      if(!el)return false;
      const r=el.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
      return r.width>0&&r.height>0&&r.left>=4&&r.right<=innerWidth-4&&r.top>0&&r.bottom<innerHeight&&b.contains(document.elementFromPoint(x,y));
    },mode);
    if(reachable){pan=await page.$eval('.lobby',e=>+e.dataset.lrail);break;}
  }
  assert.notEqual(pan,undefined,'Unreachable camp entrance: '+mode);
  const click=await nativeTap(page,'.lobby .spot[data-mode="'+mode+'"] .slabel');
  assert.equal(click.mode,mode);
  await page.waitForFunction(id=>document.querySelector('#view')?.dataset.gfxView===id,{timeout:15000},mode);
  return pan;
}
async function returnToCamp(page,mode,pan,webgl=true) {
  const selector=mode==='recycler'?'#view [data-ixback]':mode==='trials'?'#view [data-r24="back"]':'#view [data-v="lobby"],#tab-lobby';
  await nativeTap(page,selector);
  await page.waitForSelector(webgl?'.lobby.has3d':'.lobby:not(.has3d)',{timeout:25000});
  await page.waitForFunction(p=>{
    const l=document.querySelector('.lobby'),r=l?.querySelector('.lobby-scroll2d');
    return l&&r&&Math.abs(+l.dataset.lrail-p)<.01&&Math.abs(r.scrollLeft/r.clientWidth-p)<.01;
  },{timeout:8000},pan);
  await noPageScroll(page,'return from '+mode);
}
async function checkEntrances(page,width) {
  const entries=await page.$$eval('.lobby .spot',nodes=>nodes.map(e=>({mode:e.dataset.mode,view:e.dataset.v||'',ix:e.dataset.ixenter||''})));
  assert.deepEqual(entries.map(e=>e.mode).sort(),[...expected].sort(),'Eight distinct camp modes');
  for(const e of entries)assert.deepEqual({view:e.view,ix:e.ix},e.mode==='recycler'?{view:'',ix:'camp'}:{view:e.mode,ix:''},e.mode+' entrance contract');
  const inventory=()=>page.evaluate(()=>(0,eval)('JSON.stringify({inv:S.inv,parts:S.gearParts,carry:S.scrapCarry,locks:S.scrapLocks,ix:S.ix_plate,holtz:S.holtz_conductor,matrix:S.tleilax_matrix,cell:S.null_cell})'));
  for(const mode of expected){
    const before=mode==='recycler'?await inventory():null;
    const pan=await enterMode(page,mode,mode==='recycler'?[1.75,1.95]:pans);
    if(mode==='recycler'){
      const state=()=>page.evaluate(()=>({recipe:document.querySelector('[data-ixkind][aria-pressed="true"]')?.dataset.ixkind,goal:+document.querySelector('#ixr-goal').value,basket:document.querySelectorAll('.ixr-basket .ixr-line').length,filter:document.querySelector('[data-ixfilter]').getAttribute('aria-pressed'),sort:document.querySelector('#ixr-sort').value}));
      const initial={recipe:'ix_plate',goal:1,basket:0,filter:'false',sort:'safe'};
      assert.deepEqual(await state(),initial,'Camp uses the real recycler initializer');
      await nativeTap(page,'[data-ixkind="holtz_conductor"]');
      await nativeTap(page,'[data-ixdelta="1"]');
      await nativeTap(page,'[data-ixfilter]');
      assert.deepEqual(await state(),{...initial,recipe:'holtz_conductor',goal:2,filter:'true'});
      await returnToCamp(page,mode,pan);
      await enterMode(page,mode,[pan]);
      assert.deepEqual(await state(),initial,'Camp re-entry clears stale recycler presentation');
      assert.equal(await inventory(),before,'Recycler navigation does not alter materials or inventory');
    }
    await returnToCamp(page,mode,pan);
    if(mode==='recycler')assert.equal(await inventory(),before,'Recycler return does not spend inventory');
    console.log('PASS native camp entrance/return '+width+' '+mode+' pan='+pan);
  }
}
async function checkInbox(page,width) {
  // Only transient notification fixtures are seeded. These actions must not
  // claim a reward, and must use the existing ntgo/ntx/ntall event branches.
  await page.evaluate(()=>{
    (0,eval)('NOTES.length=0;for(let i=0;i<4;i++)NOTES.push({id:"camp-smoke-"+i,kind:"quest",q:activeDaily()[0]});renderNotes()');
  });
  const queue=()=>page.evaluate(()=>(0,eval)('NOTES.map(n=>n.id)'));
  const claims=()=>page.evaluate(()=>(0,eval)('JSON.stringify({sol:S.sol,cry:S.cry,teeth:S.teeth,inv:S.inv,daily:S.daily.got,chest:S.daily.chest,feats:S.feats,login:S.login})'));
  const before=await claims(),ids=['camp-smoke-0','camp-smoke-1','camp-smoke-2','camp-smoke-3'];
  const expanded=()=>page.$eval('#notes [data-camp-notes]',e=>e.getAttribute('aria-expanded'));
  assert.equal(await expanded(),'false');
  assert.equal(await page.$eval('#camp-inbox',e=>e.hidden),true);
  assert.match(await page.$eval('#notes [data-camp-notes]',e=>e.textContent),/События · 4/);
  await nativeTap(page,'#notes [data-camp-notes]');
  assert.equal(await expanded(),'true');
  const geometry=await page.$eval('#camp-inbox',e=>{
    const r=e.getBoundingClientRect();return {shown:!e.hidden,cards:e.querySelectorAll('.nt').length,fit:r.top>=0&&r.bottom<=innerHeight+1&&r.left>=0&&r.right<=innerWidth+1,overflow:getComputedStyle(e).overflowY};
  });
  assert.ok(geometry.shown&&geometry.cards===2&&geometry.fit&&geometry.overflow==='auto','Bounded camp inbox '+JSON.stringify(geometry));
  await noPageScroll(page,'open inbox');
  await nativeTap(page,'#notes [data-camp-notes]');
  assert.equal(await expanded(),'false');
  assert.deepEqual(await queue(),ids,'Collapsing preserves the complete notification queue');
  assert.equal(await claims(),before,'Opening/collapsing does not claim rewards');
  await nativeTap(page,'#notes [data-camp-notes]');
  const pan=await page.$eval('.lobby',e=>+e.dataset.lrail);
  await nativeTap(page,'#notes [data-ntgo="daily"][data-ntid="camp-smoke-3"]');
  await page.waitForSelector('#view[data-gfx-view="daily"]');
  // The router schedules notePoll after the synchronous view replacement.
  // Wait for that real presentation update; do not invoke renderNotes here.
  await page.waitForFunction(()=>!document.querySelector('#notes')?.classList.contains('camp-notes'),{timeout:5000});
  assert.deepEqual(await queue(),ids.slice(0,3),'Notification navigation drops only the selected entry');
  assert.equal(await page.$eval('#notes',e=>e.classList.contains('camp-notes')),false,'Camp presentation ends outside the camp');
  assert.equal(await claims(),before,'Notification navigation does not auto-claim');
  await returnToCamp(page,'daily',pan);
  await page.waitForSelector('#notes.camp-notes [data-camp-notes][aria-expanded="false"]',{timeout:5000});
  assert.equal(await expanded(),'false','Return starts with a compact inbox');
  await nativeTap(page,'#notes [data-camp-notes]');
  await nativeTap(page,'#notes [data-ntx="camp-smoke-2"]');
  assert.deepEqual(await queue(),ids.slice(0,2),'Existing single dismissal remains available');
  await nativeTap(page,'#notes [data-ntall]');
  assert.deepEqual(await queue(),[],'Existing dismiss-all remains available');
  assert.equal(await page.$eval('#notes',e=>e.hidden),true);
  assert.equal(await claims(),before,'Inbox actions preserve all reward claims and balances');
  console.log('PASS camp inbox queue/navigation/dismiss '+width);
}
try {
  for(const [width,height,gfx] of [[844,390,'med'],[667,375,'low']]){
    const context=await browser.createBrowserContext(),page=await context.newPage();
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.setViewport({width,height,deviceScaleFactor:1,isMobile:true,hasTouch:true,isLandscape:true});
    await page.setRequestInterception(true);
    page.on('request',r=>/^(data|blob):|^http:\/\/127\.0\.0\.1:/.test(r.url())?r.continue():r.abort());
    await page.evaluateOnNewDocument((save,quality)=>{
      localStorage.setItem('dune-goh-v1',save);
      localStorage.setItem('dune-cine-off','true');
      localStorage.setItem('dune-gfx',JSON.stringify({p:quality,auto:0}));
      try{Object.defineProperty(navigator,'serviceWorker',{value:undefined});}catch(e){}
    },SAVE,gfx);
    await page.goto(srv.url(path.basename(html)),{waitUntil:'load'});
    await page.waitForSelector('.lobby.has3d',{timeout:25000});
    await settleBoot(page);
    await readyCamp(page);
    const seen=new Set();
    const state=()=>page.evaluate(()=>{
      const lobby=document.querySelector('.lobby'), rail=lobby.querySelector('.lobby-scroll2d');
      const rect=lobby.querySelector('.ltop').getBoundingClientRect();
      const entries=[...lobby.querySelectorAll('.spot')];
      return {pan:+lobby.dataset.lrail,scroll:rail.scrollLeft/rail.clientWidth,
        noSnap:getComputedStyle(rail).scrollSnapType==='none',
        dots:lobby.querySelectorAll('[data-lnav]').length,
        hud:[rect.x,rect.y,rect.width],figures:lobby.querySelectorAll('.lfig[data-hid]').length,
        projected:entries.every(e=>e.style.transform.includes('translate3d')),
        marker:entries[0].style.transform,
        visible:entries.filter(e=>{const r=e.getBoundingClientRect();return getComputedStyle(e).visibility==='visible'&&r.right>0&&r.left<innerWidth&&r.bottom>0&&r.top<innerHeight;}).map(e=>e.dataset.mode)};
    });
    let last=null;
    for(const pan of pans){
      await page.evaluate(p=>{const r=document.querySelector('.lobby-scroll2d');r.scrollLeft=p*r.clientWidth;},pan);
      await page.waitForFunction(p=>Math.abs(+document.querySelector('.lobby').dataset.lrail-p)<.01,{},pan);
      await new Promise(r=>setTimeout(r,450));
      const result=await state();
      await noPageScroll(page,'pan '+pan);
      result.visible.forEach(x=>seen.add(x));
      const valid=Math.abs(result.pan-pan)<.01&&Math.abs(result.scroll-pan)<.01&&result.noSnap&&!result.dots&&result.figures===5&&result.projected&&
        (!last||(result.marker!==last.marker&&JSON.stringify(result.hud)===JSON.stringify(last.hud)));
      await page.screenshot({path:path.join(shots,'lobby-'+width+'-'+gfx+'-pan'+pan+'.png')});
      console.log((valid?'PASS':'FAIL')+' PAN '+width+' '+pan+' '+JSON.stringify(result));if(!valid)fail++;
      last=result;
    }
    if(expected.some(x=>!seen.has(x))){console.error('FAIL inaccessible landmarks '+JSON.stringify([...seen]));fail++;}
    // Native touch input on a projected building caption, not a synthetic click.
    await page.evaluate(()=>{const r=document.querySelector('.lobby-scroll2d');r.scrollLeft=r.clientWidth;});
    await page.waitForFunction(()=>Math.abs(+document.querySelector('.lobby').dataset.lrail-1)<.01);
    await new Promise(r=>setTimeout(r,450));
    const point=await page.evaluate(()=>{
      const el=[...document.querySelectorAll('.lobby .spot .slabel')].find(e=>{
        const r=e.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
        return x>60&&x<innerWidth-60&&y>65&&y<innerHeight-65&&document.elementFromPoint(x,y)?.closest('.spot')===e.closest('.spot');
      });
      if(!el)return null;const r=el.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};
    });
    if(!point){console.error('FAIL no tappable landmark');fail++;}
    else {
      const cdp=await page.target().createCDPSession(), dir=point.x>width/2?-1:1;
      const touch=(type,x)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y:point.y,id:1}]});
      await touch('touchStart',point.x);
      for(let i=1;i<=8;i++){await touch('touchMove',point.x+dir*i*12);await new Promise(r=>setTimeout(r,22));}
      await touch('touchEnd',point.x);
      await new Promise(r=>setTimeout(r,650));
      const after=await state();
      await noPageScroll(page,'native swipe');
      if(Math.abs(after.pan-1)<.045){console.error('FAIL native swipe did not move camera '+JSON.stringify(after));fail++;}
      else console.log('PASS native swipe on landmark '+JSON.stringify(after));
      await cdp.detach();
    }
    // A real fractional position survives a view rebuild.
    await page.evaluate(()=>{const r=document.querySelector('.lobby-scroll2d');r.scrollLeft=r.clientWidth*.65;});
    await page.waitForFunction(()=>Math.abs(+document.querySelector('.lobby').dataset.lrail-.65)<.01);
    await page.evaluate(()=>render());
    await page.waitForFunction(()=>Math.abs(+document.querySelector('.lobby').dataset.lrail-.65)<.01);
    await page.waitForSelector('.lobby.has3d');
    const restored=await state();
    if(Math.abs(restored.scroll-.65)>.01){console.error('FAIL fractional restore '+JSON.stringify(restored));fail++;}
    await checkEntrances(page,width);
    await checkInbox(page,width);
    // The approved relocated navigation must remain reachable in the profile.
    // The lobby rerenders asynchronously after zone navigation; Puppeteer's
    // actionability wait can hold a handle to a node that gets detached.
    // Resolve and click the chip atomically in the page, still exercising
    // the real browser event handler rather than bypassing navigation.
    await page.evaluate(() => {
      const chip = document.querySelector('.pchip');
      if (!chip || !chip.isConnected) throw Error('profile chip missing');
      chip.click();
    });
    // UI-04 keeps the rules link on the Save tab, not the initial overview.
    await page.waitForSelector('#overlay2 .ui04-profile [data-ui04-tab="save"]');
    await page.click('#overlay2 .ui04-profile [data-ui04-tab="save"]');
    const profile=await page.$('#overlay2 .ui04-save [data-v="rules"]');
    if(!profile){
      const debug=await page.evaluate(()=>{
        const p=document.querySelector('.pchip'), r=p?.getBoundingClientRect();
        return {profile:!!document.querySelector('#overlay2 .profsheet'),
          overlay2:(document.querySelector('#overlay2')?.innerHTML||'').slice(0,220),
          clickable:r?document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.outerHTML.slice(0,180):null,
          view:document.querySelector('.lobby')?.dataset.lrail};
      });
      console.error('FAIL B1 rules not found in profile '+JSON.stringify(debug));fail++;
    } else {
      await page.evaluate(()=>document.querySelector('#overlay2 .ui04-save [data-v="rules"]').click());
      await page.waitForSelector('#view .gfx07-rules');
      console.log('PASS profile Save tab to combat rules '+width);
    }
    if(errors.length){console.error('FAIL B1 JS errors '+JSON.stringify(errors));fail++;}
    await context.close();
    // Force the supported no-WebGL fallback; the same rail must carry the
    // actual clickable markers, not merely a scrolling backdrop.
    const fallbackContext=await browser.createBrowserContext(),fallback=await fallbackContext.newPage(), fallbackErrors=[];
    fallback.on('pageerror',e=>fallbackErrors.push(e.message));
    await fallback.setViewport({width,height,deviceScaleFactor:1,isMobile:true,hasTouch:true,isLandscape:true});
    await fallback.setRequestInterception(true);
    fallback.on('request',r=>/^(data|blob):|^http:\/\/127\.0\.0\.1:/.test(r.url())?r.continue():r.abort());
    await fallback.evaluateOnNewDocument((save,quality)=>{
      localStorage.setItem('dune-goh-v1',save);
      localStorage.setItem('dune-cine-off','true');
      localStorage.setItem('dune-gfx',JSON.stringify({p:quality,auto:0}));
      try{Object.defineProperty(navigator,'serviceWorker',{value:undefined});}catch(e){}
      const original=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(type,...args){
        return /^webgl/.test(type)?null:original.call(this,type,...args);
      };
    },SAVE,gfx);
    await fallback.goto(srv.url(path.basename(html)),{waitUntil:'load'});
    await fallback.waitForSelector('.lobby:not(.has3d) #lobbybg');
    await settleBoot(fallback);
    const capture=()=>fallback.evaluate(()=>{
      const r=document.querySelector('.lobby-scroll2d'), b=document.querySelector('.spot[data-v="trials"] .slabel'), h=document.querySelector('.ltop').getBoundingClientRect();
      const p=b.getBoundingClientRect(), spots=[...r.querySelectorAll('.spot')].map(e=>{
        const q=e.getBoundingClientRect();
        const expected=parseFloat(e.style.getPropertyValue('--y'))/100*r.clientHeight;
        return {id:e.dataset.mode,y:q.y+q.height/2-r.getBoundingClientRect().y,expected};
      });
      return {pan:+document.querySelector('.lobby').dataset.lrail,scroll:r.scrollLeft/Math.max(1,r.clientWidth),x:p.x+p.width/2,y:p.y+p.height/2,hud:[h.x,h.y,h.width],snap:getComputedStyle(r).scrollSnapType,hit:document.elementFromPoint(p.x+p.width/2,p.y+p.height/2)?.closest('.spot')?.dataset.v,spots};
    });
    const move=async p=>{
      await fallback.evaluate(v=>{const r=document.querySelector('.lobby-scroll2d');r.scrollLeft=v*r.clientWidth;},p);
      await fallback.waitForFunction(v=>Math.abs(+document.querySelector('.lobby').dataset.lrail-v)<.01,{},p);
      return capture();
    };
    const f0=await move(0),f1=await move(.25);
    const good=Math.abs(f1.pan-.25)<.01&&Math.abs(f1.scroll-.25)<.01&&Math.abs((f0.x-f1.x)-width*.25)<2&&f1.snap==='none'&&JSON.stringify(f0.hud)===JSON.stringify(f1.hud)&&f1.hit==='trials'&&Math.abs(f1.y-f0.y)<2&&f1.y>80&&f1.y<height-50&&f1.spots.length===8&&f1.spots.every(p=>Number.isFinite(p.expected)&&Math.abs(p.y-p.expected)<2);
    assert.deepEqual(f1.spots.map(p=>p.id).sort(),[...expected].sort(),'Fallback retains all eight camp modes');
    await noPageScroll(fallback,'fallback panorama');
    console.log((good?'PASS':'FAIL')+' fallback pan '+width+' '+JSON.stringify({f0,f1}));if(!good)fail++;
    await fallback.screenshot({path:path.join(shots,'lobby-'+width+'-'+gfx+'-fallback.png')});
    if(f1.hit==='trials'){
      // Record the actual input target and route. No synthetic click or
      // fallback navigation is allowed to make a failed physical tap pass.
      await fallback.evaluate(()=>{
        window.__campTapTrace=[];
        for(const type of ['pointerdown','pointerup','pointercancel','touchstart','touchend','touchcancel','click']){
          document.addEventListener(type,e=>{
            window.__campTapTrace.push({type,target:e.target.tagName,cls:String(e.target.className),route:e.target.closest('[data-v]')?.dataset.v,overlay:!!document.querySelector('#overlay2 .detail'),trusted:e.isTrusted});
          },{capture:true,passive:true});
        }
      });
      const target=await capture();
      try{
        if(target.hit!=='trials')throw Error('Landmark covered before physical tap');
        await fallback.touchscreen.tap(target.x,target.y);
        await fallback.waitForSelector('#view[data-gfx-view="trials"]',{timeout:5000});
        const trace=await fallback.evaluate(()=>window.__campTapTrace);
        if(!trace.some(e=>e.type==='click'&&e.route==='trials'&&e.trusted))throw Error('No trusted landmark click');
        await returnToCamp(fallback,'trials',.25,false);
        const back=await capture();
        if(Math.abs(back.pan-.25)>.01||Math.abs(back.scroll-.25)>.01)throw Error('Fractional return mismatch '+JSON.stringify(back));
        console.log('PASS fallback tap and return '+width);
      }catch(e){
        const diag=await fallback.evaluate(()=>({trace:window.__campTapTrace,view:document.querySelector('#view')?.dataset.gfxView,splash:!!document.querySelector('#splash'),overlay:document.querySelector('#overlay2 .detail')?.className,scroll:document.querySelector('.lobby-scroll2d')?.scrollLeft}));
        console.error('FAIL fallback tap/return '+width+' '+e.message+' '+JSON.stringify(diag));fail++;
        await fallback.screenshot({path:path.join(shots,'lobby-'+width+'-'+gfx+'-tap-fail.png')});
      }
    }
    if(fallbackErrors.length){console.error('FAIL fallback JS errors '+JSON.stringify(fallbackErrors));fail++;}
    await fallbackContext.close();
  }
} finally {await browser.close();await srv.close();}
if(fail)process.exit(1);
