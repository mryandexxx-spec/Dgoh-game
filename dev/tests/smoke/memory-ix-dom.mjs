// Package 12: iPhone landscape recycler UI, interaction and viewport safety.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const DEV = process.cwd(), require = createRequire(path.join(DEV,'package.json'));
const puppeteer = require('puppeteer-core');
const { serve } = await import(path.join(DEV,'tests/lib/serve.mjs'));
const html = process.argv[2] || 'dist/pwa/index.html';
const chrome = process.env.CHROME_PATH || ['/usr/bin/google-chrome','/usr/bin/chromium'].find(fs.existsSync);
assert.ok(chrome,'Chrome required');
const fixture = fs.readFileSync('tests/fixtures/saves/03-late.json','utf8');
const server = await serve(path.dirname(path.resolve(html)));
const browser = await puppeteer.launch({ executablePath: chrome, headless: true, args: ['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
try {
  for (const [width,height] of [[844,390],[667,375]]) {
    const page = await browser.newPage(), errors = [];
    page.on('pageerror',err=>errors.push(err.message));
    await page.setViewport({width,height,deviceScaleFactor:1,isMobile:true,hasTouch:true,isLandscape:true});
    await page.setRequestInterception(true);
    page.on('request',req=>/^(data|blob):|^http:\/\/127\.0\.0\.1:/.test(req.url())?req.continue():req.abort());
    await page.evaluateOnNewDocument(save=>{
      localStorage.clear(); localStorage.setItem('dune-goh-v1',save);
      localStorage.setItem('dune-cine-off','true');
      try { Object.defineProperty(navigator,'serviceWorker',{value:undefined}); } catch {}
    },fixture);
    await page.goto(server.url(path.basename(html)),{waitUntil:'load'});
    // A DOM overlay exists before the asynchronous mandatory writer gate finishes.
    // Interact with the recycler only after the actual native lease is owned.
    await page.bringToFront();
    await page.waitForFunction(() => {
      const phase = (0,eval)('start.writerLifecycle()');
      return phase.armed && !phase.blocked &&
        phase.reason === 'active' && phase.writer.status === 'owned' &&
        !!document.querySelector('#overlay');
    }, {timeout:30000,polling:50});
    // Boot may schedule the login calendar over the recycler; dismiss it after its scheduled entry.
    await new Promise(resolve => setTimeout(resolve, 3100));
    await page.evaluate(code=>(0,eval)(code), `
      closeInfo(true); closeOverlay();
      S.squad=[];S.squadC=[];S.squadD=[];S.raidPick=[]; S.inv.mask2=100;
      S.scrapCarry.ix_plate=5;S.scrapLocks.mask2=false;
      view='recycler';render();
    `);
    await page.waitForSelector('.ixpage');
    // The scheduled login modal must not reappear over a non-lobby screen.
    // Keep the real elementFromPoint() touch hit-test below unchanged.
    await new Promise(resolve => setTimeout(resolve, 750));
    assert.equal(await page.$eval('#overlay2', el => el.innerHTML.trim()), '',
      width+': delayed login calendar must not cover the recycler');
    const box=await page.$eval('.ixpage',el=>{const b=el.getBoundingClientRect();return {x:b.x,y:b.y,right:b.right,bottom:b.bottom};});
    assert.ok(box.x>=-2 && box.right<=width+2 && box.y>=-2 && box.bottom<=height+2,width+': recycler viewport '+JSON.stringify(box));
    assert.ok(await page.$('[data-ixkind="ix_plate"]'),width+': categories');
    // Real runtime contract: unchanged refresh preserves interactive nodes;
    // a stock change must still invalidate the presentation immediately.
    const refresh=await page.evaluate(()=>{
      const selector='.ixr-tile[data-ixselect="mask2"]';
      const before=document.querySelector(selector);
      const old=before.getAttribute('aria-label');
      const refresh=()=> (0,eval)('renderRecycler()');
      refresh();
      const stable=before===document.querySelector(selector)&&before.isConnected;
      let changed=false,restored=false;
      try{
        (0,eval)('S.inv.mask2=101');refresh();
        const current=document.querySelector(selector);
        changed=current!==before&&current.getAttribute('aria-label').includes('на складе 101');
      }finally{
        (0,eval)('S.inv.mask2=100');refresh();
        restored=document.querySelector(selector).getAttribute('aria-label')===old;
      }
      return {stable,changed,restored};
    });
    assert.deepEqual(refresh,{stable:true,changed:true,restored:true},width+': recycler refresh identity and stock invalidation');
    const initialPlate = await page.evaluate(() => (0,eval)('S.ix_plate'));
    await page.screenshot({path:'dist/e3-ix-' + width + '.png'});
    // Touch-driven iPhone viewport: make the intended target visible and
    // verify its actual hit-test before a trusted touchscreen gesture.
    const target=await page.evaluate(()=>{
      const el=document.querySelector('[data-ixselect="mask2"]');
      el.scrollIntoView({block:'center',inline:'center'});
      const rect=el.getBoundingClientRect();
      const x=rect.left+rect.width/2,y=rect.top+rect.height/2;
      const top=document.elementFromPoint(x,y);
      return {x,y,reachable:top===el||el.contains(top),
        top:top?.outerHTML?.slice(0,180)};
    });
    assert.ok(target.reachable,width+': recycler selection hit-test '+JSON.stringify(target));
    await page.touchscreen.tap(target.x,target.y);
    await page.waitForSelector('#ixr-qty',{timeout:10000});
    await page.$eval('#ixr-qty',el=>{el.value='10';el.dispatchEvent(new Event('input',{bubbles:true}));});
    assert.equal(await page.$eval('#ixr-qtotal',el=>el.textContent),'+1');
    await page.screenshot({path:'dist/e3-ix-quantity-' + width + '.png'});
    await page.click('[data-ixfind="mask2"]');
    await page.waitForSelector('.find-r6');
    assert.equal(await page.evaluate(()=>(0,eval)('infoKey')),'gefrag:mask2');
    await page.click('.find-r6 [data-ibk]');
    await page.waitForSelector('#ixr-qty');
    assert.equal(await page.$eval('#ixr-qty',el=>el.value),'10');
    await page.click('[data-ixapply]');
    // The recycler may replace #view during a resource refresh. Do not retain
    // an ElementHandle across the scroll/click awaits on this redrawable CTA.
    // Read the live enabled target and hit-test in one browser task, then use
    // a real single touchscreen gesture (no synthetic DOM click or retry).
    await page.waitForSelector('[data-ixconfirm]',{visible:true});
    const confirmHit=await page.evaluate(()=>{
      const el=document.querySelector('[data-ixconfirm]');
      if(!el||el.disabled)return {reachable:false,reason:'missing or disabled quote'};
      const r=el.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
      const hit=document.elementFromPoint(x,y);
      return {x,y,reachable:el.contains(hit),hit:hit?.outerHTML?.slice(0,160)};
    });
    assert.ok(confirmHit.reachable,width+': quote hit-test '+JSON.stringify(confirmHit));
    await page.touchscreen.tap(confirmHit.x,confirmHit.y);
    await page.waitForSelector('[data-ixdo]',{visible:true,timeout:5000});
    assert.ok(await page.$('[data-ixdo]'),width+': confirmation');
    await page.screenshot({path:'dist/e3-ix-confirm-' + width + '.png'});
    await page.click('[data-ixdo]');
    const after=await page.evaluate(()=>(0,eval)('([S.ix_plate,S.scrapCarry.ix_plate,S.inv.mask2])'));
    assert.deepEqual(JSON.parse(JSON.stringify(after)),[initialPlate+1,11,90],width+': conversion and carry');
    await page.screenshot({path:'dist/e3-ix-receipt-' + width + '.png'});
    // Exercise immediate post-receipt input; no artificial delay or DOM click.
    const rulesHit=await page.$eval('[data-ixrules]',el=>{const r=el.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2,hit=document.elementFromPoint(x,y);return {x,y,reachable:el.contains(hit),hit:hit?.outerHTML?.slice(0,160)}});
    assert.ok(rulesHit.reachable,width+': receipt must not intercept protection '+JSON.stringify(rulesHit));
    await page.touchscreen.tap(rulesHit.x,rulesHit.y);
    await page.waitForSelector('#ixr-parts',{visible:true,timeout:5000});
    await page.click('[data-ixcancel]');
    // Do not measure a retained ElementHandle after yielding to layout.
    // Re-query the live node, and still require an actual reachable touch.
    const longTarget=await page.evaluate(async ()=>{
      const selector='.ixr-tile[data-ixselect="mask2"]';
      document.querySelector(selector)?.scrollIntoView({block:'center',inline:'center',behavior:'instant'});
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      const el=document.querySelector(selector);
      if(!el)return {reachable:false,reason:'tile missing after layout'};
      const r=el.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2,hit=document.elementFromPoint(x,y);
      return {x,y,reachable:el.isConnected&&r.width>0&&r.height>0&&el.contains(hit),hit:hit?.outerHTML?.slice(0,180)};
    });
    assert.ok(longTarget.reachable,width+': long-press target must be reachable '+JSON.stringify(longTarget));
    // Capture real event order for diagnosis if the gesture is lost.
    await page.evaluate(()=>{
      window.__ixGestureTrace=[];
      const grid=document.querySelector('.ixr-tiles');
      window.__ixHeldGrid=grid;
      window.__ixHeldTile=grid.querySelector('[data-ixselect="mask2"]');
      for(const type of ['touchstart','touchmove','touchend','touchcancel','pointerdown','pointerup','pointercancel','contextmenu','click','scroll']){
        grid.addEventListener(type,e=>window.__ixGestureTrace.push({type,time:performance.now(),pointerType:e.pointerType,key:e.target.closest?.('[data-ixselect]')?.dataset.ixselect,scroll:grid.scrollTop,x:e.changedTouches?.[0]?.clientX??e.clientX,y:e.changedTouches?.[0]?.clientY??e.clientY}),{capture:true,passive:true});
      }
    });
    const client=await page.createCDPSession();
    await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:longTarget.x,y:longTarget.y}]});
    await new Promise(resolve=>setTimeout(resolve,150));
    const held=await page.evaluate(()=>{
      (0,eval)('renderRecycler()');
      const grid=document.querySelector('.ixr-tiles');
      return grid===window.__ixHeldGrid&&window.__ixHeldTile===grid.querySelector('[data-ixselect="mask2"]')&&window.__ixHeldTile.isConnected;
    });
    assert.ok(held,width+': unchanged refresh must preserve an in-flight long touch');
    await new Promise(resolve=>setTimeout(resolve,500));
    await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    try{await page.waitForSelector('.find-r6',{visible:true,timeout:5000});}catch(e){throw new Error(width+': stationary long tap did not open FIND '+JSON.stringify(await page.evaluate(()=>window.__ixGestureTrace)),{cause:e});}
    assert.equal(await page.evaluate(()=>(0,eval)('infoKey')),'gefrag:mask2');
    await page.click('.find-r6 [data-ibk]');
    await page.waitForSelector('.ixr-tile');
    await page.click('[data-ixback]');
    assert.ok(await page.$('[data-ixenter]'),width+': back to shop');
    assert.deepEqual(errors,[],width+': no uncaught JS errors');
    console.log('PASS Ix UI',width+'×'+height);
    await page.close();
  }
} finally { await browser.close(); server.close?.(); }
