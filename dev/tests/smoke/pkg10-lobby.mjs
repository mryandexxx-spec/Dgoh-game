// CAMP-PAN-01: real continuous native rail on iPhone-sized viewports.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { serve } from '../lib/serve.mjs';
const require = createRequire(import.meta.url);
const puppeteer = require('puppeteer-core');
const html = path.resolve(process.argv[2] || 'dist/pwa/index.html');
const shots = path.resolve(process.argv[3] || 'dist/pkg10-shots');
const chrome = process.env.CHROME_PATH || ['/usr/bin/google-chrome','/usr/bin/chromium'].find(x=>fs.existsSync(x));
if (!chrome) throw Error('Chrome not found');
const SAVE=fs.readFileSync('tests/fixtures/saves/03-late.json','utf8');
const browser=await puppeteer.launch({executablePath:chrome,headless:true,
  args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const srv=await serve(path.dirname(html));
fs.mkdirSync(shots,{recursive:true});
const expected=['legend','trials','raid','squad','camp','conq','shop'];
let fail=0;
// The lobby is rendered before splashOff and the delayed daily-login modal.
// Wait for the real startup UI to finish, rather than tapping through it.
async function settleBoot(page) {
  await page.waitForSelector('#splash',{hidden:true,timeout:15000});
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
try {
  for(const [width,height,gfx] of [[844,390,'med'],[667,375,'low']]){
    const page=await browser.newPage();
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
        visible:entries.filter(e=>{const r=e.getBoundingClientRect();return getComputedStyle(e).visibility==='visible'&&r.right>0&&r.left<innerWidth&&r.bottom>0&&r.top<innerHeight;}).map(e=>e.dataset.v)};
    });
    let last=null;
    for(const pan of [0,.5,1,1.5,2]){
      await page.evaluate(p=>{const r=document.querySelector('.lobby-scroll2d');r.scrollLeft=p*r.clientWidth;},pan);
      await page.waitForFunction(p=>Math.abs(+document.querySelector('.lobby').dataset.lrail-p)<.01,{},pan);
      await new Promise(r=>setTimeout(r,450));
      const result=await state();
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
    await page.close();
    // Force the supported no-WebGL fallback; the same rail must carry the
    // actual clickable markers, not merely a scrolling backdrop.
    const fallback=await browser.newPage(), fallbackErrors=[];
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
        return {id:e.dataset.v,y:q.y+q.height/2-r.getBoundingClientRect().y,expected};
      });
      return {pan:+document.querySelector('.lobby').dataset.lrail,scroll:r.scrollLeft/Math.max(1,r.clientWidth),x:p.x+p.width/2,y:p.y+p.height/2,hud:[h.x,h.y,h.width],snap:getComputedStyle(r).scrollSnapType,hit:document.elementFromPoint(p.x+p.width/2,p.y+p.height/2)?.closest('.spot')?.dataset.v,spots};
    });
    const move=async p=>{
      await fallback.evaluate(v=>{const r=document.querySelector('.lobby-scroll2d');r.scrollLeft=v*r.clientWidth;},p);
      await fallback.waitForFunction(v=>Math.abs(+document.querySelector('.lobby').dataset.lrail-v)<.01,{},p);
      return capture();
    };
    const f0=await move(0),f1=await move(.25);
    const good=Math.abs(f1.pan-.25)<.01&&Math.abs(f1.scroll-.25)<.01&&Math.abs((f0.x-f1.x)-width*.25)<2&&f1.snap==='none'&&JSON.stringify(f0.hud)===JSON.stringify(f1.hud)&&f1.hit==='trials'&&Math.abs(f1.y-f0.y)<2&&f1.y>80&&f1.y<height-50&&f1.spots.length===7&&f1.spots.every(p=>Number.isFinite(p.expected)&&Math.abs(p.y-p.expected)<2);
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
        await fallback.evaluate(()=>{set_view('lobby');render();});
        await fallback.waitForSelector('.lobby:not(.has3d)');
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
    await fallback.close();
  }
} finally {await browser.close();await srv.close();}
if(fail)process.exit(1);
