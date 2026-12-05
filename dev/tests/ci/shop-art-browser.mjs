// SHOP-INTEGRATION — actual compiled PWA and artifact, native Web Locks + Chromium.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {serve} from '../lib/serve.mjs';
import {ART_CASES,parseArtCases} from '../../tools/ci-art-scenarios.mjs';
const selected=parseArtCases(process.argv.slice(3));
// Import ONLY selected scenarios: a sibling test cannot influence a cached case.
const cases=Object.fromEntries(await Promise.all(selected.map(async id=>[id,(await import('./shop-art/'+id+'.mjs')).default])));
assert.ok(selected.every(id=>ART_CASES.includes(id)&&typeof cases[id]==='function'));
const require=createRequire(import.meta.url);
const puppeteer=require('puppeteer-core');
const html=path.resolve(process.argv[2]||'dist/pwa/index.html');
const fixture=fs.readFileSync(new URL('../fixtures/saves/03-late.json',import.meta.url),'utf8');
const chrome=process.env.CHROME_PATH||['/usr/bin/google-chrome','/usr/bin/chromium'].find(fs.existsSync);
assert.ok(chrome,'Chromium required');
const server=await serve(path.dirname(html));
const shots=path.resolve('shop-art-shots',path.basename(html,'.html'));
fs.mkdirSync(shots,{recursive:true});
let browser;
try{
  browser=await puppeteer.launch({executablePath:chrome,headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--disable-background-networking']});
  for(const [width,height] of [[844,390],[667,375]]){
    for(const id of selected){
    const context=await browser.createBrowserContext();
    try{
    const page=await context.newPage();
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.setViewport({width,height,deviceScaleFactor:1,isMobile:true,hasTouch:true,isLandscape:true});
    await page.evaluateOnNewDocument(raw=>{
      localStorage.setItem('dune-goh-v1',raw);
      localStorage.setItem('dune-cine-off','true');
      // Each viewport starts with the same roster UI preferences, not the previous page's faction.
      localStorage.removeItem('dune-roster');
      try{Object.defineProperty(navigator,'serviceWorker',{value:undefined,configurable:true});}catch{}
    },fixture);
    await page.goto(server.url(path.basename(html)),{waitUntil:'load',timeout:75000});
    await page.waitForFunction(()=>!!document.querySelector('.lobby .resbox .hud-water'),{timeout:35000});
    const run=code=>page.evaluate(c=>(0,eval)(c),code);
    // Assert a genuine pointer hit, not a click on a different stacked screen.
    const click=async (selector,scroll=false)=>{
      // Resolve and measure the CURRENT connected element in one browser
      // evaluation. Never retain a handle across a render. Wait only for
      // mounting/layout, not for a covering overlay or a disabled purchase.
      const probe=await page.waitForFunction((sel,scroll)=>{
        const el=document.querySelector(sel);
        if(!el||!el.isConnected)return false;
        // Scroll the same current element that is measured below. A separate
        // scroll evaluation can be invalidated by a normal catalog render.
        if(scroll)el.scrollIntoView({block:'center',inline:'center',behavior:'instant'});
        const r=el.getBoundingClientRect();
        if(r.width<=0||r.height<=0)return false;
        const x=r.left+r.width/2,y=r.top+r.height/2;
        const top=document.elementFromPoint(x,y);
        return {ok:!!top&&el.contains(top)&&!el.disabled,x,y,top:top?.outerHTML.slice(0,320),target:el.outerHTML.slice(0,320)};
      },{timeout:10000,polling:'raf'},selector,scroll);
      const hit=await probe.jsonValue();
      await probe.dispose();
      assert.ok(hit.ok,'Pointer blocked for '+selector+': '+JSON.stringify(hit));
      // Use the verified viewport point directly. Puppeteer's ElementHandle.click
      // performs a second layout/scroll/handle lookup; that handle may detach
      // on a normal render. One native tap only; never retry a purchase.
      await page.mouse.click(hit.x,hit.y);
    };
    // A rendered lobby and an owned writer are not an interactive startup:
    // splashOff removes the splash asynchronously and boot may schedule the
    // login calendar. Wait for both real conditions before routing ANY case.
    // Keep the fixture, rewards, pointer checks and native close unchanged.
    await page.waitForFunction(()=>{
      try{
        const s=(0,eval)('start.writerLifecycle()');
        if(!s.armed||s.blocked||s.writer.status!=='owned'||document.getElementById('splash'))return false;
        if(!document.querySelector('.lobby .resbox .hud-water'))return false;
        return !(0,eval)('loginCan()')||!!document.querySelector('.ui03-calendar-overlay .ui03-close[data-iclose]');
      }catch{return false}
    },{timeout:35000});
    const startup=await page.evaluate(()=>({
      splash:!!document.getElementById('splash'),
      calendar:!!document.querySelector('.ui03-calendar-overlay'),
      loginAvailable:(0,eval)('loginCan()')
    }));
    assert.equal(startup.splash,false,'startup splash still mounted');
    if(startup.loginAvailable)assert.equal(startup.calendar,true,'scheduled login calendar missing');
    if(startup.calendar){
      await click('.ui03-calendar-overlay .ui03-close[data-iclose]');
      await page.waitForFunction(()=>!document.querySelector('.ui03-calendar-overlay'),{timeout:10000});
    }
    assert.equal(await page.evaluate(()=>!!document.querySelector('#splash,.ui03-calendar-overlay')),false,'startup overlay still mounted');
    console.log('PASS ART-BOOT',id,width+'x'+height,JSON.stringify(startup));
    // Close any old info/detail presentation before routing, just like shoptab.
    await run('closeInfo(true);closeOverlay()');
    const scrollTap=selector=>click(selector,true);
    console.log('START ART-SCENARIO',id,path.basename(html),width+'x'+height);
    const started=Date.now();
    await cases[id]({page,width,height,shots,run,click,scrollTap});
    assert.deepEqual(errors,[]);
    console.log('PASS SHOP-ART',path.basename(html),width+'x'+height,id,Date.now()-started+'ms');
    }finally{await context.close()}
    }
  }
}finally{if(browser)await browser.close();await server.close()}
