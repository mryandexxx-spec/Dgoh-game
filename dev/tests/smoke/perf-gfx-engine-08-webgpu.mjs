// Research only. The prepare step modifies an ephemeral CI checkout after
// building the unmodified WebGL control. Never deploy or merge this lab.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer-core';
import {serve} from '../lib/serve.mjs';
if(process.argv.includes('--prepare')){
 const patch=(file,from,to)=>{
  const src=fs.readFileSync(file,'utf8');
  assert.equal(src.split(from).length,2,'unique lab anchor '+file);
  fs.writeFileSync(file,src.replace(from,to));
 };
 patch('tools/build.mjs','plugins: [noWgsl],','plugins: [],');
 patch('src/render3d/babylon.js',"import { Engine } from '@babylonjs/core/Engines/engine.js';",
  "import { Engine } from '@babylonjs/core/Engines/engine.js';\nimport { WebGPUEngine } from '@babylonjs/core/Engines/webgpuEngine.js';");
 patch('src/render3d/babylon.js','globalThis.__B3 = B3;',[
  'globalThis.__gfx08Prepare = async () => {',
  ' const cv = document.createElement("canvas");',
  ' const engine = new WebGPUEngine(cv,{antialias:false,stencil:true,alpha:true,powerPreference:"high-performance"});',
  ' try { await engine.initAsync(); } catch(e) { try{engine.dispose();}catch{} throw e; }',
  ' const device = engine._device;',
  ' globalThis.__gfx08DeviceErrors = [];',
  ' device?.addEventListener("uncapturederror",e=>globalThis.__gfx08DeviceErrors.push(String(e.error?.message||e.error)));',
  ' device?.lost.then(info=>globalThis.__gfx08DeviceErrors.push("device lost: "+info.reason+" "+info.message));',
  ' globalThis.__gfx08Prepared = {cv,engine};',
  '};',
  'globalThis.__B3 = B3;'].join('\n'));
 patch('src/render3d/base.js','const B3_SCRIPT_WAIT_MS = 12000;','const B3_SCRIPT_WAIT_MS = 50000;');
 patch('src/render3d/base.js','script.onload = () => finish(true);',[
  'script.onload = async () => {',
  ' try { await globalThis.__gfx08Prepare(); finish(true); }',
  ' catch(e) { globalThis.__gfx08InitError = String(e?.stack||e); console.error("WebGPU lab init",e); finish(false); }',
  '};'].join('\n'));
 patch('src/render3d/engine-host.js',"const cv = this.cv = document.createElement('canvas'); cv.setAttribute('aria-hidden', 'true');\n    const E = this.engine = new B3.Engine(cv, false, { stencil: true, antialias: false, alpha: true, premultipliedAlpha: false, preserveDrawingBuffer: false, powerPreference: 'high-performance' }, false);",[
  'const prepared = globalThis.__gfx08Prepared;',
  'if (!prepared) throw Error("WebGPU lab: no prepared engine; fallback forbidden");',
  'globalThis.__gfx08Prepared = null;',
  'const cv = this.cv = prepared.cv; cv.setAttribute("aria-hidden", "true");',
  'const E = this.engine = prepared.engine;'].join('\n    '));
 console.log('Prepared temporary native WebGPU build, no fallback');
 process.exit(0);
}
const out=path.resolve(process.argv[2]||'dist/gfx-engine-08-webgpu-r1');
fs.mkdirSync(out,{recursive:true});
const save=JSON.parse(fs.readFileSync('tests/fixtures/saves/03-late.json','utf8'));
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',headless:true,
 args:['--no-sandbox','--enable-unsafe-webgpu','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const servers={webgl:await serve(path.resolve('dist/gfx08-webgl/pwa')),webgpu:await serve(path.resolve('dist/gfx08-webgpu/pwa'))};
const rows=[],sleep=ms=>new Promise(r=>setTimeout(r,ms));
const timeout=(p,ms,label)=>{let timer;return Promise.race([p,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error(label)),ms);})]).finally(()=>clearTimeout(timer));};
const req=(ok,msg)=>{if(!ok)throw Error(msg);};
try{
 for(const [quality,width,height]of [['med',844,390],['low',667,375]])for(const backend of ['webgl','webgpu']){
  const page=await browser.newPage(),errors=[],warnings=[],external=[];
  const row={backend,quality,width,height,status:'BLOCKED',stage:'boot',errors,warnings,external};
  rows.push(row);
  page.on('pageerror',e=>errors.push(String(e.message)));
  page.on('console',m=>{const s=m.text();
   if(m.type()==='error'||/arena-loop|arena-pose|WebGPU lab init|Shader.*(error|failed)/i.test(s))errors.push(s.slice(0,2500));
   if(/shield film unavailable|shader|webgpu|validation/i.test(s)&&warnings.length<100)warnings.push(s.slice(0,1200));
  });
  await page.setViewport({width,height,deviceScaleFactor:3,isMobile:true,hasTouch:true,isLandscape:true});
  await page.setRequestInterception(true);
  page.on('request',r=>{if(/^(data|blob):|^http:\/\/127\.0\.0\.1:/.test(r.url()))r.continue();else{external.push(r.url());r.abort();}});
  await page.evaluateOnNewDocument((save,quality)=>{
   const n=new Date(),y=n.getFullYear(),m=String(n.getMonth()+1).padStart(2,'0'),d=String(n.getDate()).padStart(2,'0');
   save.login={m:y+'-'+m,n:1,last:y+'-'+m+'-'+d};
   localStorage.setItem('dune-goh-v1',JSON.stringify(save));
   localStorage.setItem('dune-gfx',JSON.stringify({p:quality,auto:0}));
   localStorage.setItem('dune-cine-off','true');
   window.__DGOH_PERF_NO_BAKE__=true;
   try{Object.defineProperty(navigator,'serviceWorker',{value:undefined});}catch{}
   let seed=12345;Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return(seed>>>0)/4294967296;};
  },save,quality);
  const label=backend+'-'+quality+'-'+width;
  try{
   await page.goto(servers[backend].url('index.html'),{waitUntil:'load',timeout:60000});
   await page.waitForFunction(()=>{try{const p=start.writerLifecycle();return p.armed&&!p.blocked&&p.writer.status==='owned';}catch{return false;}},{timeout:30000});
   if(backend==='webgpu'){
    row.stage='adapter';
    row.adapter=await timeout(page.evaluate(async()=>{
     if(!navigator.gpu)return {available:false,reason:'navigator.gpu absent'};
     const a=await navigator.gpu.requestAdapter({powerPreference:'high-performance'});
     return a?{available:true,info:a.info?{vendor:a.info.vendor,architecture:a.info.architecture,device:a.info.device,description:a.info.description,isFallbackAdapter:a.info.isFallbackAdapter}:null,features:[...a.features]}:{available:false,reason:'requestAdapter returned null'};
    }),15000,'adapter timeout');
    req(row.adapter.available,'No WebGPU adapter: '+row.adapter.reason);
   }
   row.stage='engine';
   const boot=performance.now(),loaded=await timeout(page.evaluate(async()=>({ready:await loadB3(),failure:window.__gfx08InitError||null})),60000,'loadB3 timeout');
   row.engineReadyMs=performance.now()-boot;row.engineInit=loaded;
   req(loaded.ready,'3D initialization failed: '+loaded.failure);
   await page.waitForFunction(()=>!!curHost()?.engine,{timeout:20000}).catch(()=>{});
   await sleep(3500);
   row.stage='arena';
   await page.evaluate(()=>{
    closeInfo(true);closeOverlay();S.skipDlg=true;
    launch({mode:'camp',dlg:false,scene:'canyon',i:0,title:'WebGPU research',desert:false,
      squad:['leto','paul','jessica','duncan','gurney'],enemy:['baron','feyd','rabban','piter','trooper'].map(id=>enemyProg(id,85,false))});
    clearTimeout(BT.timer);BT.auto=false;
    for(const u of BT.B.units){u.maxHp=u.hp=1e7;u.maxShield=u.shield=1e6;}
    const u=BT.B.units.find(x=>x.def.id==='paul');BT.waiting=u;BT.B.active=u;BT.B.actor=u.uid;ensureCur(BT.B,u);renderBattle();
   });
   await page.waitForFunction(()=>BT?.arena?.scene?.getFrameId()>0&&Object.values(BT.arena.units).length===10&&
    Object.values(BT.arena.units).filter(o=>['leto','paul','jessica','duncan'].includes(o.def.id)).every(o=>o.root._clipRest&&o.root.getChildMeshes().filter(m=>m.skeleton).every(m=>(m.material.diffuseTexture||m.material.albedoTexture)?.isReady())),{timeout:35000});
   await timeout(page.evaluate(async()=>{await BT.arena.scene.whenReadyAsync();}),25000,'arena shader/texture readiness timeout');
   await sleep(1200);
   row.stage='parity';
   row.arena=await page.evaluate(()=>{
    const a=BT.arena,h=curHost(),e=a.engine,s=a.scene,actors=Object.values(a.units);
    const rigIds=actors.filter(o=>o.root._clipRest).map(o=>o.def.id).sort();
    const shields=actors.map(o=>({id:o.def.id,attached:!!o.shieldField,ratio:o.shieldK,meshes:o.shieldField?.meshes?.length||0,shaderLanguages:[...new Set((o.shieldField?.meshes||[]).map(m=>m.material.shaderLanguage))]}));
    return {isWebGPU:e.isWebGPU===true,name:e.constructor.name,webGLVersion:e.webGLVersion??null,owner:h.isCur(a),engines:B3.EngineStore.Instances.filter(x=>!x.isDisposed).length,
     width:e.getRenderWidth(),height:e.getRenderHeight(),renderer:e.getGlInfo?.()||null,rigIds,shields,
     camera:[a.camera.position.asArray(),a.camera.getTarget().asArray(),a.camera.fov],
     roots:actors.map(o=>[o.def.id,o.base.asArray()]),meshes:s.meshes.length,materials:s.materials.length,skeletons:s.skeletons.length,
     textures:s.textures.length,cache:e.getLoadedTexturesCache().length,frame:s.getFrameId(),activeMeshes:s.getActiveMeshes().length,
     pcf:!!a.shadows?.usePercentageCloserFiltering,bloom:!!a.pipe?.bloomEnabled,
     field:[...document.querySelectorAll('.unit:not(.dead) .world-label')].length,
     deviceErrors:window.__gfx08DeviceErrors||[]};
   });
   req(row.arena.isWebGPU===(backend==='webgpu'),'wrong backend/fallback');
   req(row.arena.owner&&row.arena.engines===1,'engine ownership invariant');
   req(['leto','paul','jessica','duncan'].every(id=>row.arena.rigIds.includes(id)),'authored model missing');
   req(row.arena.activeMeshes>0&&row.arena.width>0&&row.arena.height>0,'empty render');
   req(row.arena.shields.filter(s=>['leto','paul','jessica','duncan'].includes(s.id)).every(s=>s.attached&&s.meshes>0&&s.ratio>0),'authored shield film not attached/active');
   await page.screenshot({path:path.join(out,label+'-idle.png')});
   row.stage='combat';
   const start=await page.evaluate(()=>{
    const a=BT.arena,u=BT.B.units.find(x=>x.def.id==='paul');BT.speed=1;BT.waiting=u;BT.B.active=u;BT.B.actor=u.uid;u.cd={};ensureCur(BT.B,u);renderBattle();doAct(u,'basic',BT.cur);clearTimeout(BT.timer);
    return {frame:a.scene.getFrameId(),action:!!a.units[u.uid].act};
   });
   req(start.action,'actual basic action not dispatched');
   await sleep(400);
   await page.screenshot({path:path.join(out,label+'-attack.png')});
   await page.waitForFunction(()=>{const a=BT.arena,o=Object.values(a.units).find(o=>o.def.id==='paul');return !o.act&&o.root._clip==='Idle';},{timeout:25000});
   row.recovery=await page.evaluate(()=>{
    const a=BT.arena,h=curHost();return {frames:a.scene.getFrameId(),perf:h.perfNow(),errors:[...ERR_T.keys()].filter(x=>/arena-loop|arena-pose|frame\|/.test(x)),deviceErrors:window.__gfx08DeviceErrors||[]};
   });
   req(row.recovery.frames>start.frame,'frame did not advance');
   req(!row.recovery.errors.length&&!row.recovery.deviceErrors.length,'runtime/device error');
   await page.screenshot({path:path.join(out,label+'-recovered.png')});
   row.stage='dispose';
   row.disposal=await page.evaluate(()=>{
    const a=BT.arena,e=a.engine;clearTimeout(BT.timer);leaveBattle();closeInfo(true);closeOverlay();view='lobby';render();
    return {arenaDisposed:!a.alive,scenes:e.scenes.length,engines:B3.EngineStore.Instances.filter(x=>!x.isDisposed).length,deviceErrors:window.__gfx08DeviceErrors||[]};
   });
   req(row.disposal.arenaDisposed&&row.disposal.engines<=1&&!row.disposal.deviceErrors.length,'disposal invariant');
   req(!errors.length,'browser console/runtime errors: '+errors.slice(0,3).join('; '));
   req(!warnings.some(x=>/shield film unavailable/i.test(x)),'shield shader compatibility');
   row.stage='complete';row.status='PASS_RUNTIME_ONLY';
  }catch(e){row.reason=String(e?.stack||e).slice(0,3500);try{row.failureState=await timeout(page.evaluate(()=>({init:window.__gfx08InitError||null,deviceErrors:window.__gfx08DeviceErrors||[],has3d:typeof HAS3D==='undefined'?null:HAS3D,engine:curHost()?.engine?.constructor?.name||null})),5000,'failure snapshot timeout');await page.screenshot({path:path.join(out,label+'-blocked.png')});}catch{}}
  finally{await page.close();fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(rows,null,2));console.log('WEBGPU_LAB '+JSON.stringify(row));}
 }
 assert.equal(rows.filter(r=>r.backend==='webgl'&&r.status==='PASS_RUNTIME_ONLY').length,2,'both unmodified WebGL controls must pass');
 const candidates=rows.filter(r=>r.backend==='webgpu');
 console.log('LAB_RESULT '+JSON.stringify({webgl:2,webgpuPassed:candidates.filter(r=>r.status==='PASS_RUNTIME_ONLY').length,blocked:candidates.filter(r=>r.status!=='PASS_RUNTIME_ONLY').map(r=>({quality:r.quality,stage:r.stage,reason:r.reason})),productionMigration:false,physicalPerformanceQualified:false}));
}finally{await browser.close();await Promise.all(Object.values(servers).map(s=>s.close()));}
