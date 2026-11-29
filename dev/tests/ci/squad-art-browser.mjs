// GLOBAL-REWORK/SQUAD R7.1 — live game, real writer, native pointer, one EngineHost.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer-core';
import {serve} from '../lib/serve.mjs';
const html=path.resolve(process.argv[2]||'dist/pwa/index.html');
const fixture=fs.readFileSync(new URL('../fixtures/saves/03-late.json',import.meta.url),'utf8');
const chrome=process.env.CHROME_PATH||['/usr/bin/google-chrome','/usr/bin/chromium'].find(fs.existsSync);
assert.ok(chrome);
const out=path.resolve('dist/squad-art-shots',path.basename(html,'.html'));
fs.mkdirSync(out,{recursive:true});
const server=await serve(path.dirname(html));
const browser=await puppeteer.launch({executablePath:chrome,headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--disable-dev-shm-usage']});
const results=[];
try{
 for(const [w,h,gfx] of [[844,390,'med'],[667,375,'low']]){
  const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  const run=code=>page.evaluate(c=>(0,eval)(c),code);
  const ready=()=>page.waitForFunction(()=>{const s=SQUAD_ART_STAGE;return !!(s?.alive&&s.isCur()&&s.scene.isReady()&&s.w===s.cv.clientWidth&&s.h===s.cv.clientHeight&&s.ids.every(id=>s.actors.has(id))&&[...document.querySelectorAll('#sq-art [data-sq-actor]')].every(e=>e.style.left));},{timeout:60000});
  const shot=async label=>{await page.evaluate(()=>document.fonts.ready);await page.screenshot({path:path.join(out,w+'-'+label+'.png')});};
  const tap=async(sel,scroll=false)=>{
   if(scroll)await page.$eval(sel,e=>e.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'}));
   // The roster is rebuilt after each selection. Wait for the new DOM and
   // scroll geometry to settle BEFORE measuring a native pointer target.
   await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
   const p=await page.$eval(sel,e=>{const r=e.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2,hit=document.elementFromPoint(x,y);return{x,y,ok:r.width>0&&r.height>0&&!e.disabled&&e.contains(hit),hit:hit?.closest('button')?.outerHTML.slice(0,200)};});
   assert.ok(p.ok,'Native hit '+sel+' '+JSON.stringify(p));await page.touchscreen.tap(p.x,p.y);
  };
  const labels=()=>page.evaluate(()=>{const b=document.querySelector('#sq-art .scene').getBoundingClientRect(),r=[...document.querySelectorAll('#sq-art [data-sq-actor]')].map(e=>e.getBoundingClientRect()).sort((a,b)=>a.left-b.left);return r.every((v,i)=>v.left>=b.left-1&&v.right<=b.right+1&&(!i||v.left>=r[i-1].right-1));});
  try{
   await page.setViewport({width:w,height:h,deviceScaleFactor:1,isMobile:true,hasTouch:true,isLandscape:true});
   if(gfx==='low')await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);
   await page.evaluateOnNewDocument((save,gfx)=>{localStorage.setItem('dune-goh-v1',save);localStorage.setItem('dune-gfx',JSON.stringify({p:gfx,auto:0}));localStorage.setItem('dune-cine-off','true');try{Object.defineProperty(navigator,'serviceWorker',{value:undefined,configurable:true});}catch{}},fixture,gfx);
   await page.goto(server.url(path.basename(html)),{waitUntil:'load',timeout:75000});
   await page.waitForFunction(()=>{try{const s=start.writerLifecycle();return s.armed&&!s.blocked&&s.writer.status==='owned';}catch{return false;}},{timeout:45000});
   await page.waitForFunction(()=>!document.getElementById('splash'),{timeout:15000});
   await run("closeInfo(true);closeOverlay();set_view('camp');render();openSquadSel('camp',0)");
   await ready();
   const selected=await run('sqArr().slice()');assert.ok(selected.length>0&&selected.length<=5);
   const id=selected[0];
   assert.ok(await run('SQUAD_ART_STAGE.actors.size===sqArr().length'));
   assert.ok(await run('B3.EngineStore.Instances.filter(e=>!e.isDisposed).length===1'));
   assert.ok(await run("!!SQUAD_ART_STAGE.ground&&!!SQUAD_ART_STAGE.sky"));
   assert.ok(await page.evaluate(()=>!document.querySelector('#sq-art .scene img,#sq-art .scene .sqfig')));
   assert.equal(await page.$('#overlay .hc'),null,'squad roster cannot masquerade as hero detail root');
   assert.equal(await page.$('#sq-art .sqcard'),null,'new selector must not trigger timer-based legacy long press');
   for(const cid of selected)assert.equal(await page.$('[data-sqadd="'+cid+'"]'),null);
   assert.ok(await labels());
   await page.evaluate(()=>{window.__squadStage=SQUAD_ART_STAGE;window.__squadCanvas=SQUAD_ART_STAGE.cv;window.__squadDistance=SQUAD_ART_STAGE.layoutInfo.distance;});
   await shot('A');await tap('#sq-art aside [data-sq-art-fold]');
   await page.waitForFunction(()=>SQUAD_ART_STAGE.layoutInfo.fold&&SQUAD_ART_STAGE.w===SQUAD_ART_STAGE.cv.clientWidth,{timeout:10000});
   assert.ok(await page.evaluate(()=>SQUAD_ART_STAGE===window.__squadStage&&SQUAD_ART_STAGE.cv===window.__squadCanvas));
   assert.ok(await page.evaluate(()=>SQUAD_ART_STAGE.layoutInfo.distance<=window.__squadDistance));
   assert.ok(await labels());await shot('B');await tap('#sq-art .topline [data-sq-art-fold]');await ready();
   await page.waitForFunction(()=>!SQUAD_ART_STAGE.layoutInfo.fold);
   // Pick a real interior pixel of the actual hero. One tap, no fallback.
   const pt=await page.evaluate(id=>{const s=SQUAD_ART_STAGE,r=s.cv.getBoundingClientRect(),match=(x,y)=>{const hit=s.scene.pick(x,y,m=>!!m.metadata?.squadId&&m.isEnabled());return hit?.hit&&hit.pickedMesh.metadata.squadId===id&&document.elementFromPoint(r.left+x,r.top+y)===s.cv;};let best=null;for(let y=r.height*.23;y<r.height*.73;y+=5)for(let x=r.width*.10;x<r.width*.90;x+=5){if(!match(x,y))continue;let score=0;for(const dx of [-5,0,5])for(const dy of [-5,0,5])if(match(x+dx,y+dy))score++;if(!best||score>best.score)best={x:r.left+x,y:r.top+y,score};if(score===9)return best;}return best;},id);
   assert.ok(pt&&pt.score>=5,'real hero interior');await page.touchscreen.tap(pt.x,pt.y);
   await page.waitForFunction(id=>!sqArr().includes(id),{timeout:8000},id);await ready();
   assert.equal(await run('sqArr().length'),selected.length-1);
   assert.ok(await page.$('[data-sqadd="'+id+'"]'));
   assert.ok(await page.evaluate(()=>SQUAD_ART_STAGE===window.__squadStage&&SQUAD_ART_STAGE.actors.size===sqArr().length));
   await shot('partial');await tap('[data-sqadd="'+id+'"]',true);await ready();
   assert.ok(await run('sqArr().includes('+JSON.stringify(id)+')'));
   assert.equal(await page.$('[data-sqadd="'+id+'"]'),null);
   await tap('[data-sq-art-dialog="leader"]');await shot('leader');
   await tap('#sq-art dialog [data-sqlead="0"]');await ready();
   await tap('[data-sq-art-dialog="enemy"]');await shot('enemy');await tap('#sq-art dialog .dfoot [data-sq-art-close]');
   await tap('[data-sq-art-dialog="clear"]');await tap('#sq-art dialog .dfoot [data-sq-art-close]');assert.equal(await run('sqArr().length'),selected.length);
   await tap('[data-sq-art-dialog="clear"]');await tap('#sq-art dialog [data-sqclear]');
   await page.waitForFunction(()=>sqArr().length===0);assert.ok(await page.$eval('[data-sqgo]',e=>e.disabled));await ready();await shot('empty');
   const restored=[];
   for(const cid of selected){
    assert.deepEqual(await run('sqArr().slice()'),restored,'before adding '+cid);
    assert.ok(await page.$('[data-sqadd="'+cid+'"]'),'eligible unselected hero '+cid+' missing from roster');
    await tap('[data-sqadd="'+cid+'"]',true);
    restored.push(cid);
    await page.waitForFunction(expected=>JSON.stringify(sqArr())===JSON.stringify(expected),{timeout:8000},restored);
    await ready();
    assert.deepEqual(await run('sqArr().slice()'),restored,'exact native addition '+cid);
    assert.equal(await page.$('[data-sqadd="'+cid+'"]'),null);
   }
   // Actual selected hero detail control; no direct programmatic route or save mutation.
   await tap('[data-sq-art-dialog="leader"]');await tap('#sq-art dialog [data-sq-art-detail="'+id+'"]');
   await page.waitForFunction(()=>!SQUAD_ART_STAGE&&!!document.querySelector('#overlay .csheet.hc'),{timeout:30000});
   assert.equal(await run('detailCid'),id);assert.deepEqual(await run('sqArr().slice()'),selected);
   await tap('#overlay .csheet [data-dback]');await ready();
   // An unselected hero has an independent information control, not a long press.
   const other=await page.$eval('#sq-art .rgrid [data-sq-art-detail]',b=>b.dataset.sqArtDetail);
   await tap('#sq-art .rgrid [data-sq-art-detail="'+other+'"]',true);
   await page.waitForFunction(()=>!SQUAD_ART_STAGE&&!!document.querySelector('#overlay .csheet.hc'),{timeout:30000});
   assert.equal(await run('detailCid'),other);assert.deepEqual(await run('sqArr().slice()'),selected);
   await tap('#overlay .csheet [data-dback]');await ready();
   assert.equal(await run('B3.EngineStore.Instances.filter(e=>!e.isDisposed).length'),1);
   if(gfx==='low'){const before=await run('SQUAD_ART_STAGE.motionElapsed');await new Promise(r=>setTimeout(r,350));assert.equal(await run('SQUAD_ART_STAGE.motionElapsed'),before,'low/reduced motion clock');}
   const close=async()=>{await tap('#sq-art [data-sqback]');await page.waitForFunction(()=>!SQUAD_ART_STAGE&&!SQ,{timeout:10000});};
   await close();
   // Each actual mode uses the original eligibility and battle readiness rules.
   await run("cq().diff='easy';cq().squad=S.squad.slice();openSquadSel('conq','0-0-0')");await ready();assert.ok(await run("sqArr().every(id=>sqPool().includes(id))"));await shot('conq');await close();
   await run("openSquadSel('trial',0)");await ready();assert.ok(await run('sqArr().every(id=>sqPool().includes(id))'));assert.equal(await page.$eval('[data-sqgo]',e=>e.disabled),await run('sqArr().length<TRIAL_SQ'));await shot('trial');await close();
   await run("S.jKey='muaddib';S.jPicks[JK()]=[];openSquadSel('journey',3)");await ready();assert.ok(await run('sqArr().length<=4'));assert.equal(await page.$eval('[data-sq-actor="muaddib"]',e=>e.disabled),true);assert.ok(await run('SQUAD_ART_STAGE.actors.has("muaddib")'));await shot('journey');await close();
   await run("S.raid={tier:0,hp:RAID_TIERS[0].hp,maxHp:RAID_TIERS[0].hp,used:['paul'],log:[]};S.raidPick=['paul','duncan'];openSquadSel('raid',0)");await ready();assert.ok(await run('!sqArr().includes("paul")'));assert.equal(await page.$eval('[data-sqadd="paul"]',e=>e.disabled),true);await shot('raid');await close();
   assert.equal(await run('loadSave.writer.check().ok'),true);assert.deepEqual(errors,[]);
   results.push({w,h,gfx,modes:5,selected,errors});
  }catch(e){await shot('failure').catch(()=>{});const state=await page.evaluate(()=>({mode:typeof SQ!=='undefined'?SQ:null,selected:typeof SQ!=='undefined'&&SQ?sqArr().slice():[],roster:[...document.querySelectorAll('#sq-art [data-sqadd]')].map(b=>b.dataset.sqadd),scroll:document.querySelector('#sq-art .rgrid')?.scrollTop})).catch(()=>null);console.error('SQUAD failure state',JSON.stringify(state));results.push({w,h,gfx,error:String(e),errors,state});throw e;}finally{await page.close();}
 }
 // Degraded mode: no WebGL, selection still works without any portrait substitution.
 const page=await browser.newPage();
 try{
  await page.setViewport({width:667,height:375,deviceScaleFactor:1,isMobile:true,hasTouch:true,isLandscape:true});
  await page.evaluateOnNewDocument(save=>{localStorage.setItem('dune-goh-v1',save);localStorage.setItem('dune-cine-off','true');const orig=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...a){return /^webgl/.test(t)?null:orig.call(this,t,...a);};try{Object.defineProperty(navigator,'serviceWorker',{value:undefined,configurable:true});}catch{}},fixture);
  await page.goto(server.url(path.basename(html)),{waitUntil:'load',timeout:75000});
  await page.waitForFunction(()=>{try{const s=start.writerLifecycle();return s.armed&&!s.blocked&&s.writer.status==='owned';}catch{return false;}},{timeout:45000});
  // Native input must follow the actual splash lifecycle, even when WebGL is
  // unavailable and startup completes much faster than the normal 3D route.
  // Never remove the splash, disable its pointer handling or click through it.
  await page.waitForFunction(()=>!document.getElementById('splash'),{timeout:15000});
  await page.evaluate(()=>{closeInfo(true);closeOverlay();set_view('camp');render();openSquadSel('camp',0);});await page.waitForSelector('#sq-art.sq-fallback');assert.equal(await page.$('#sq-art .scene canvas'),null);
  const before=await page.evaluate(()=>sqArr().slice());assert.ok(before.length);
  await page.screenshot({path:path.join(out,'667-fallback-before.png')});
  const point=await page.$eval('#sq-art [data-sqrm="0"]',e=>{const r=e.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2,hit=document.elementFromPoint(x,y);return{x,y,ok:r.width>0&&r.height>0&&e.contains(hit),hit:hit?.outerHTML.slice(0,300)};});
  assert.ok(point.ok,'fallback native hit '+JSON.stringify(point));
  assert.equal(await page.evaluate(()=>HAS_GL),false,'actual no-WebGL capability');
  await page.touchscreen.tap(point.x,point.y);
  await page.waitForFunction(expected=>JSON.stringify(sqArr())===JSON.stringify(expected),{timeout:8000},before.slice(1));
  assert.deepEqual(await page.evaluate(()=>sqArr().slice()),before.slice(1),'exact fallback removal');
  assert.ok(await page.$('#sq-art [data-sqadd="'+before[0]+'"]'),'removed hero returns to roster');
  await page.screenshot({path:path.join(out,'667-fallback.png')});results.push({fallback:true});
 }catch(e){await page.screenshot({path:path.join(out,'667-fallback-failure.png')}).catch(()=>{});const state=await page.evaluate(()=>({selected:typeof SQ!=='undefined'&&SQ?sqArr().slice():[],overlays:[...document.querySelectorAll('#overlay2 > *')].map(e=>e.className),label:document.querySelector('#sq-art [data-sqrm="0"]')?.outerHTML})).catch(()=>null);console.error('SQUAD fallback failure',JSON.stringify(state));results.push({fallback:false,error:String(e),state});throw e;}finally{await page.close();}
}finally{fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(results,null,2));await browser.close();server.close();}
console.log('PASS SQUAD R7.1: live shared scene, mode constraints, direct mesh touch, lifecycle and degraded mode',html);
