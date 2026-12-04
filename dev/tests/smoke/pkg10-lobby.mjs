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
    // The late-save fixture opens a daily-login calendar on startup.
    // Dismiss it before measuring the lobby's actual buttons and camera.
    await page.evaluate(() => closeInfo(true));
    await new Promise(r=>setTimeout(r,350));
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
      const cdp=await page.createCDPSession(), dir=point.x>width/2?-1:1;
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
    const profile=await page.$('#overlay2 [data-v="rules"]');
    if(!profile){
      const debug=await page.evaluate(()=>{
        const p=document.querySelector('.pchip'), r=p?.getBoundingClientRect();
        return {profile:!!document.querySelector('#overlay2 .profsheet'),
          overlay2:(document.querySelector('#overlay2')?.innerHTML||'').slice(0,220),
          clickable:r?document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.outerHTML.slice(0,180):null,
          view:document.querySelector('.lobby')?.dataset.lzone};
      });
      console.error('FAIL B1 rules not found in profile '+JSON.stringify(debug));fail++;
    }
    if(errors.length){console.error('FAIL B1 JS errors '+JSON.stringify(errors));fail++;}
    await page.close();
  }
} finally {await browser.close();await srv.close();}
if(fail)process.exit(1);
