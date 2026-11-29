// ABIL-01D/E compiled native DOM. Staged battle only.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer-core';
import {serve} from '../lib/serve.mjs';
const html=path.resolve(process.argv[2]||'dist/pwa/index.html'), save=fs.readFileSync(new URL('../fixtures/saves/01-legacy-v1.json',import.meta.url),'utf8');
const chrome=process.env.CHROME_PATH||['/usr/bin/google-chrome','/usr/bin/chromium'].find(fs.existsSync);assert.ok(chrome);
const server=await serve(path.dirname(html)),browser=await puppeteer.launch({executablePath:chrome,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
try{for(const [w,h] of [[844,390],[667,375]]){
 const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 try{
 await page.setViewport({width:w,height:h,isMobile:true,hasTouch:true,isLandscape:true,deviceScaleFactor:1});
 await page.evaluateOnNewDocument(save=>{localStorage.setItem('dune-goh-v1',save);localStorage.setItem('dune-gfx',JSON.stringify({p:'low',auto:0}));try{Object.defineProperty(navigator,'serviceWorker',{value:undefined,configurable:true});}catch{}const g=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...a){return /^webgl/.test(t)?null:g.call(this,t,...a);};},save);
 await page.goto(server.url(path.basename(html)),{waitUntil:'load',timeout:75000});
 await page.waitForFunction(()=>{try{const s=start.writerLifecycle();return s.armed&&!s.blocked&&s.writer.status==='owned'&&!document.getElementById('splash');}catch{return false;}},{timeout:60000});
 const run=c=>page.evaluate(c=>(0,eval)(c),c);
 await run("closeInfo(true);closeOverlay();S.skipDlg=true;set_view('camp');render();startBattle(3);");
 await page.waitForFunction(()=>!!BT?.B&&!BT.done,{timeout:60000});
 assert.ok(await run("!!BT.B.atreides && BT.B.atreides.sides.A.cap===6"),'actual campaign entry must activate revised faction');
 await run("clearTimeout(BT.timer);BT.auto=false;BT.B=createBattle(['leto','duncan','paul','jessica','gurney'].map(id=>({id,lvl:50,stars:5,gear:8})),[{id:'feyd',lvl:50,stars:5,gear:8}],{seed:12,atreidesR3:true});BT.waiting=BT.B.units.find(x=>x.def.id==='duncan');BT.B.atreides.sides.A.points=3;BT.B.atreides.sides.A.stats.initial=3;startTurn(BT.B,BT.waiting);BT.waiting.cd.special=0;BT.cur=BT.B.units.find(x=>x.side==='B').uid;BT._hc=null;renderBattle();");
 assert.equal(await page.$eval('.atr-loyalty',x=>x.textContent),'Верность 3/6');
 await page.click('[data-ab="special"]');
 await page.waitForSelector('.atr-command-grid');
 assert.equal(await run('BT.B.atreides.sides.A.points'),3);
 assert.ok(await page.evaluate(()=>{const box=document.querySelector('.bpopbox'),r=box.getBoundingClientRect();return box.scrollHeight<=box.clientHeight+1&&r.top>=0&&r.bottom<=innerHeight+1&&[...box.querySelectorAll('.atr-command-choice')].every(e=>e.getBoundingClientRect().height>=44)}),'command popup fits viewport');
 await page.click('[data-bpopx]');assert.equal(await run('BT.B.atreides.sides.A.points'),3);
 await page.click('[data-ab="special"]');
 const idx=await page.$$eval('.atr-command-choice',a=>a.find(x=>x.textContent.includes('Усиленное прикрытие · Пол')&&!x.disabled)?.dataset.atrChoice);
 assert.ok(idx!==undefined);
 await page.click('[data-atr-choice="'+idx+'"]');
 assert.equal(await run('BT.B.atreides.sides.A.points'),1);
 assert.equal(await run('BT.B.atreides.sides.A.cover.target'),await run("BT.B.units.find(x=>x.def.id==='paul').uid"));
 await run('clearTimeout(BT.timer);hcSkill("leto:ult");skTab(1);');
 assert.ok((await page.$eval('.swdesc',e=>e.textContent)).includes('20%'));
 await page.click('[data-skt="7"]');
 const desc=await page.$eval('.swdesc',e=>e.textContent);assert.ok(desc.includes('25%')&&desc.includes('Перезарядка: 4')&&desc.includes('3 Верности'),desc);
 assert.equal(errors.length,0,errors.join('; '));
 }finally{await page.close();}
 console.log('ABIL-01D/E command UI PASS '+w+'x'+h);
}}finally{await browser.close();await server.close();}
