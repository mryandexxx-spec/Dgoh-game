// Package 9: real browser HUD interactions at both landscape phone sizes.
// This tests the shipped PWA (not the visual approval mockup).
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { serve } from '../lib/serve.mjs';
const require = createRequire(import.meta.url);
const puppeteer = require('puppeteer-core');
const html = path.resolve(process.argv[2] || 'dist/pwa/index.html');
const out = path.resolve(process.argv[3] || 'dist/pkg9-shots');
const chrome = process.env.CHROME_PATH || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(f => fs.existsSync(f));
if (!chrome) throw Error('Chrome not found');
const SAVE = fs.readFileSync('tests/fixtures/saves/03-late.json', 'utf8');
fs.mkdirSync(out, { recursive: true });
const browser = await puppeteer.launch({ executablePath: chrome, headless: true,
  args: ['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
const srv = await serve(path.dirname(html));
let errorsCount = 0;
try {
  for (const [width,height,gfx] of [[844,390,'med'],[667,375,'low']]) {
    const page = await browser.newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.setViewport({ width,height,deviceScaleFactor:1,isMobile:true,hasTouch:true,isLandscape:true });
    await page.setRequestInterception(true);
    page.on('request', r => /^(data|blob):|^http:\/\/127\.0\.0\.1:/.test(r.url()) ? r.continue() : r.abort());
    await page.evaluateOnNewDocument((save,p) => {
      localStorage.setItem('dune-goh-v1',save);
      localStorage.setItem('dune-cine-off','true');
      localStorage.setItem('dune-gfx',JSON.stringify({p,auto:0}));
      try {Object.defineProperty(navigator,'serviceWorker',{value:undefined});}catch(e){}
    }, SAVE, gfx);
    await page.goto(srv.url(path.basename(html)), {waitUntil:'load'});
    await page.evaluate(async () => {
      if (!await loadB3()) throw Error('3D unavailable');
      const ids=['leto','duncan','paul','jessica','gurney'];
      const enemies=Object.keys(CH).filter(id=>CH[id]&&!CH[id].boss).slice(5,10);
      launch({mode:'camp',dlg:false,scene:'court',i:0,title:'Проверка A3+A4',desert:false,
        squad:ids,enemy:enemies.map(id=>enemyProg(id,65,false))});
    });
    await page.waitForFunction(() => !!(window.BT && BT.waiting && document.querySelector('.battle.pkg9 .pkg9-action')), {timeout:30000});
    const a = await page.evaluate(() => {
      const el = s => document.querySelector(s);
      const box = s => {const r=el(s)?.getBoundingClientRect();return r && {x:r.x,y:r.y,w:r.width,h:r.height,right:r.right,bottom:r.bottom};};
      return { pkg9:!!el('.battle.pkg9'), drawer:!!el('.pkg9-drawer'),
        actor:box('.pkg9-actor'), abilities:[...document.querySelectorAll('.pkg9-action .abil')].map(n => {
          const r=n.getBoundingClientRect();return {x:r.x,y:r.y,right:r.right,bottom:r.bottom};
        }), controls:box('.pkg9-controls'), enemy:box('.pkg9-enemy'),
        compact:el('#battle').classList.contains('compact-world-hud') };
    });
    const inside = r => r && r.x >= -1 && r.y >= -1 && r.right <= width+1 && r.bottom <= height+1;
    const pass = a.pkg9 && !a.drawer && inside({...a.actor,right:a.actor.x+a.actor.w,bottom:a.actor.y+a.actor.h}) &&
      a.abilities.length >= 3 && a.abilities.every(inside) &&
      inside({...a.controls,right:a.controls.x+a.controls.w,bottom:a.controls.y+a.controls.h}) &&
      inside({...a.enemy,right:a.enemy.x+a.enemy.w,bottom:a.enemy.y+a.enemy.h}) &&
      a.compact === (gfx==='low');
    await page.screenshot({path:path.join(out,'battle-'+width+'-'+gfx+'.png')});
    await page.click('[data-bdrawer]');
    const open = await page.$('.pkg9-drawer .pkg9-log') !== null;
    const drawerBox=await page.$eval('.pkg9-drawer',e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,right:r.right,bottom:r.bottom};});
    const drawerSafe=inside(drawerBox)&&drawerBox.x>=6&&drawerBox.y>=a.controls.bottom;
    await page.screenshot({path:path.join(out,'r3-info-'+width+'-'+gfx+'.png')});
    await page.click('.pkg9-dhead [data-bdrawer]');
    const closed = await page.$('.pkg9-drawer') === null;
    await page.click('[data-hud]');
    const hidden = await page.$eval('#battle', e => e.classList.contains('hud-hidden'));
    const compact = await page.$eval('#battle', e => e.classList.contains('compact-world-hud'));
    const good = pass && open && drawerSafe && closed && hidden && compact === a.compact && errors.length===0;
    console.log((good?'PASS':'FAIL')+' package9 HUD '+width+'x'+height+' / '+gfx+' actions='+a.abilities.length+' drawer='+open+'/'+closed+' errors='+errors.length);
    if (!good) {console.log(JSON.stringify({a,open,closed,hidden,compact,errors}));errorsCount++;}
    // R3: real native arena, no modal; explicit ally target and exact spend.
    const run=c=>page.evaluate(c=>(0,eval)(c),c);
    const check=(ok,message)=>{if(!ok)throw Error('R3 '+width+' '+message);};
    await run("clearTimeout(BT.timer);BT.auto=false;BT.hudVisible=true;finishAtreidesRoot(BT.B);BT.waiting=BT.B.units.find(x=>x.def.id==='duncan');startTurn(BT.B,BT.waiting);BT.waiting.cd.special=0;BT.B.atreides.sides.A.points=3;BT.B.atreides.sides.A.stats.initial=3;renderBattle();");
    await page.waitForSelector('.atr-loyalty-segmented');
    check(await page.$$eval('.atr-loyalty-pips i',a=>a.length===6&&a.filter(x=>x.classList.contains('on')).length===3),'Loyalty segments');
    const target=await run("curTargets(BT.B,BT.waiting).at(-1).uid");
    await run('BT.cur='+JSON.stringify(target)+';renderBattle();');
    check(await page.$eval('.pkg9-enemy-info b',e=>e.textContent)===await run('BT.B.units.find(x=>x.uid==='+JSON.stringify(target)+').def.sn'),'actual selected enemy');
    check(await page.evaluate(()=>{const a=document.querySelector('.atr-loyalty').getBoundingClientRect(),b=document.querySelector('.pkg9-enemy').getBoundingClientRect(),c=document.querySelector('.pkg9-controls').getBoundingClientRect();return a.left>=c.right&&a.right<=b.left;}),'Loyalty overlaps controls or target');
    await run('BT.B.atreides.sides.A.points=0;renderBattle();');
    await page.click('[data-ab="special"]');
    check(await page.$$eval('.atr-fan-choice',a=>a.some(x=>x.textContent.includes('Усиленное прикрытие')&&x.disabled)),'unaffordable enhancement enabled');
    check(await page.$$eval('.atr-fan-choice',a=>a.some(x=>x.textContent.startsWith('Прикрытие')&&!x.disabled)),'ordinary Cover disabled');
    await page.click('[data-atr-cancel]');
    await run('BT.B.atreides.sides.A.points=3;renderBattle();');
    await page.click('[data-ab="special"]');
    check(await page.$('#bpop')===null,'modal appeared');
    const groups=await page.$$eval('.atr-fan-choice',a=>a.map(x=>({text:x.textContent,disabled:x.disabled,idx:x.dataset.atrGroup})));
    const enhanced=groups.find(x=>x.text.includes('Усиленное прикрытие'));
    check(groups.length===3&&enhanced&&!enhanced.disabled,'Duncan choices');
    await page.screenshot({path:path.join(out,'r3-fan-'+width+'-'+gfx+'.png')});
    await page.click('[data-atr-group="'+enhanced.idx+'"]');
    // Inspect the real hit target, not a DOM-only click. DOMRect translation
    // can round a 44px CSS box by a fraction of a device-independent pixel.
    const markerMetrics=()=>[...document.querySelectorAll('.atr-pick-marker')].map(e=>{
      const r=e.getBoundingClientRect(), c=getComputedStyle(e), hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2), label=e.closest('.world-label'), box=label.getBoundingClientRect();
      return {uid:e.dataset.atrTarget,x:r.x,y:r.y,w:r.width,h:r.height,right:r.right,bottom:r.bottom,cssW:parseFloat(c.width),cssH:parseFloat(c.height),hit:e.contains(hit),occluder:hit?.outerHTML.slice(0,180),label:{x:box.x,y:box.y,w:box.width,h:box.height}};
    });
    const waitMarkers=async tag=>{
      await page.waitForSelector('.atr-pick-marker');
      try{
        await page.waitForFunction(()=>{const a=[...document.querySelectorAll('.atr-pick-marker')];return a.length===4&&a.every(e=>{
          const r=e.getBoundingClientRect(),c=getComputedStyle(e);
          return parseFloat(c.width)>=44&&parseFloat(c.height)>=44&&r.width>=43.9&&r.height>=43.9&&r.left>=0&&r.top>=0&&r.right<=innerWidth+.1&&r.bottom<=innerHeight+.1&&e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
        });},{timeout:10000,polling:'raf'});
      }catch(error){
        console.error('R3 marker geometry '+tag+' '+width+' '+JSON.stringify(await page.evaluate(markerMetrics)));
        await page.screenshot({path:path.join(out,'r3-marker-failure-'+tag+'-'+width+'-'+gfx+'.png')});
        throw error;
      }
    };
    await waitMarkers('first');
    check(await page.$$eval('.atr-pick-marker',a=>a.length)===4,'eligible allies');
    check(await run('BT.B.atreides.sides.A.points')===3,'spent before target');
    await page.screenshot({path:path.join(out,'r3-target-'+width+'-'+gfx+'.png')});
    await page.click('[data-atr-back]');
    await page.click('[data-atr-cancel]');
    check(await run('BT.B.atreides.sides.A.points')===3,'cancel spent');
    await page.click('[data-ab="special"]');
    await page.click('[data-atr-group="'+enhanced.idx+'"]');
    const paul=await run("BT.B.units.find(x=>x.def.id==='paul').uid");
    await waitMarkers('stale');
    // Revalidate at commit: a stale unaffordable selection must not act.
    await run('BT.B.atreides.sides.A.points=0;');
    await page.click('[data-atr-target="'+paul+'"]');
    check(await run("BT.waiting?.def.id==='duncan'&&BT.B.atreides.sides.A.points===0"),'stale command consumed a turn');
    check(await page.$('.atr-pick-marker')===null,'stale selection not cleared');
    await run('BT.B.atreides.sides.A.points=3;renderBattle();');
    await page.click('[data-ab="special"]');
    await page.click('[data-atr-group="'+enhanced.idx+'"]');
    await waitMarkers('commit');
    await page.click('[data-atr-target="'+paul+'"]');
    check(await run('BT.B.atreides.sides.A.points')===1,'wrong spend');
    check(await run('BT.B.atreides.sides.A.cover.target')===paul,'wrong cover target');
    check(await page.$('.atr-pick-marker')===null,'stale markers');
    await run('clearTimeout(BT.timer)');
    if(errors.length)throw Error(errors.join('; '));
    await page.close();
  }
} finally {await browser.close();await srv.close();}
if (errorsCount) process.exit(1);
