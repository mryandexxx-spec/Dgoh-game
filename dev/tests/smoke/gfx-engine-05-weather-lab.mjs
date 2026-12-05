// RESEARCH ONLY: v183 actual weather CPU / GPU / CPU-return in one engine.
// Production weather factory unchanged; do not merge this branch.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
import {serve} from '../lib/serve.mjs';
const html=path.resolve(process.argv[2]||'dist/pwa/index.html'),out=path.resolve(process.argv[3]||'dist/gfx-engine-05');
fs.mkdirSync(out,{recursive:true});
const save=JSON.parse(fs.readFileSync('tests/fixtures/saves/03-late.json','utf8'));
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const srv=await serve(path.dirname(html)),all=[];
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
try{
 for(const quality of ['med','low']){
  const page=await browser.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.setViewport({width:quality==='med'?844:667,height:quality==='med'?390:375,deviceScaleFactor:3,isMobile:true,hasTouch:true,isLandscape:true});
  await page.setRequestInterception(true);
  page.on('request',r=>/^(data|blob):|^http:\/\/127\.0\.0\.1:/.test(r.url())?r.continue():r.abort());
  await page.evaluateOnNewDocument((save,quality)=>{
   const now=new Date(), y=now.getFullYear(),m=String(now.getMonth()+1).padStart(2,'0'),d=String(now.getDate()).padStart(2,'0');
   save.login={m:y+'-'+m,n:1,last:y+'-'+m+'-'+d};
   localStorage.setItem('dune-goh-v1',JSON.stringify(save));
   localStorage.setItem('dune-gfx',JSON.stringify({p:quality,auto:0}));
   localStorage.setItem('dune-cine-off','true');
   window.__DGOH_PERF_NO_BAKE__=true;
   try{Object.defineProperty(navigator,'serviceWorker',{value:undefined});}catch{}
   let seed=12345;Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return(seed>>>0)/4294967296;};
   window.__weatherDraws=0;
   for(const C of [window.WebGLRenderingContext,window.WebGL2RenderingContext])if(C)for(const key of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']){
    const orig=C.prototype[key];if(typeof orig==='function')C.prototype[key]=function(...args){window.__weatherDraws++;return orig.apply(this,args);};
   }
  },save,quality);
  await page.goto(srv.url(path.basename(html)),{waitUntil:'load'});
  await page.waitForFunction(()=>{try{const p=start.writerLifecycle();return p.armed&&!p.blocked&&p.writer.status==='owned';}catch{return false;}},{timeout:30000});
  await page.evaluate(async()=>{await loadB3();});await sleep(2500);
  for(const arena of ['storm','caladan']){
   await page.evaluate(arena=>{closeInfo(true);closeOverlay();S.skipDlg=true;launch({mode:'camp',dlg:false,scene:arena,i:0,title:'Weather lab',desert:false,squad:['leto','paul','jessica','duncan','gurney'],enemy:['baron','feyd','rabban','piter','trooper'].map(id=>enemyProg(id,85,false))});clearTimeout(BT.timer);BT.auto=false;const u=BT.B.units.find(x=>x.def.id==='paul');BT.waiting=u;BT.B.active=u;BT.B.actor=u.uid;ensureCur(BT.B,u);renderBattle();},arena);
   await page.waitForFunction(()=>BT?.arena?.scene?.getFrameId()>0&&Object.values(BT.arena.units).filter(o=>['paul','jessica'].includes(o.def.id)).every(o=>o.root._clipRest&&o.root.getChildMeshes().filter(m=>m.skeleton).every(m=>(m.material.diffuseTexture||m.material.albedoTexture)?.isReady())),{timeout:30000});
   await page.evaluate(async()=>{await BT.arena.scene.whenReadyAsync();});
   await sleep(2000);
   const setup=await page.evaluate(arena=>{
    const sc=BT.arena,scene=sc.scene,engine=sc.engine,host=curHost(),cpu=sc.parts.find(p=>p.name===(arena==='storm'?'storm':'rain'));
    if(!host?.running||!cpu||BT.B.units.length!==10||sc.key!==arena||document.querySelector('.ui03-calendar-overlay'))throw Error('Incorrect weather fixture');
    const config=p=>({capacity:p.getCapacity(),emitRate:p.emitRate,minLifeTime:p.minLifeTime,maxLifeTime:p.maxLifeTime,minSize:p.minSize,maxSize:p.maxSize,minEmitPower:p.minEmitPower,maxEmitPower:p.maxEmitPower,blendMode:p.blendMode,billboardMode:p.billboardMode,preWarmCycles:p.preWarmCycles,preWarmStepOffset:p.preWarmStepOffset,updateSpeed:p.updateSpeed,color1:p.color1.asArray(),color2:p.color2.asArray(),colorDead:p.colorDead.asArray(),emitter:p.emitter.asArray(),boxMin:p.particleEmitterType.minEmitBox.asArray(),boxMax:p.particleEmitterType.maxEmitBox.asArray(),dir1:p.particleEmitterType.direction1.asArray(),dir2:p.particleEmitterType.direction2.asArray()});
    const snapshot=()=>({systems:scene.particleSystems.length,meshes:scene.meshes.length,textures:scene.textures.length,cachedTextures:engine.getLoadedTexturesCache().length,materials:scene.materials.length,renderTargets:scene.customRenderTargets.length});
    const original=snapshot(),support=engine.webGLVersion>=2&&!!engine.getCaps().supportTransformFeedbacks&&B3.GPUParticleSystem.IsSupported;
    const combat=()=>JSON.stringify(BT.B.units.map(u=>({uid:u.uid,hp:u.hp,shield:u.shield,dead:u.dead})));
    window.__weatherLab={sc,scene,engine,host,cpu,config,snapshot,original,support,combat,before:combat(),gpu:null};
    return {support,config:config(cpu),original,renderer:engine.getGlInfo().renderer};
   },arena);
   const capture=async (name)=>{
    await page.evaluate(()=>{const L=window.__weatherLab;L.host.countDraws(true);L.host.ring.n=0;});
    await sleep(2400);
    const live=await page.evaluate(()=>{
     const L=window.__weatherLab, R=L.host.ring, v=[],c=[];for(let j=0;j<R.n;j++){const i=(R.i-1-j+128)%128;if(R.iv[i]>0)v.push(R.iv[i]);c.push(R.ct[i]);}
     const quant=(a,p)=>a.length?a.sort((x,y)=>x-y)[Math.min(a.length-1,Math.floor(a.length*p))]:null;
     const p=L.gpu||L.cpu;return {samples:c.length,p50CpuMs:quant(c,.5),p95CpuMs:quant(c,.95),p95IntervalMs:quant(v,.95),active:p.getActiveCount(),ready:p.isReady(),class:p.getClassName(),resources:L.snapshot()};
    });
    const still=await page.evaluate(()=>{
     const L=window.__weatherLab,{scene,host,engine}=L,gl=engine._gl;
     if(document.querySelector('.ui03-calendar-overlay')||L.combat()!==L.before)throw Error('Overlay or combat changed');
     host.stop();const draws=[],times=[];
     for(let i=0;i<8;i++){scene.render();gl.finish();}
     for(let i=0;i<24;i++){const d=window.__weatherDraws,t=performance.now();scene.render();gl.finish();times.push(performance.now()-t);draws.push(window.__weatherDraws-d);}
     times.sort((a,b)=>a-b);draws.sort((a,b)=>a-b);
     scene.render();gl.finish();
     return {draws:draws[12],syncMedianMs:times[12],syncP95Ms:times[22]};
    });
    await page.screenshot({path:path.join(out,quality+'-'+arena+'-'+name+'.jpg'),type:'jpeg',quality:90});
    await page.evaluate(()=>window.__weatherLab.host.start());
    assert(live.ready&&live.active>0,'Weather not actually active: '+name);
    return {name,...live,...still};
   };
   const rows=[await capture('cpu')];
   let gpuError=null,converted=null,cleanup=null;
   try{
    converted=await page.evaluate(async()=>{
     const L=window.__weatherLab,{scene,cpu,host}=L;
     // Forced unsupported policy must leave the existing CPU system unchanged.
     const canUse=allow=>allow&&L.support;
     if(canUse(false)||!scene.particleSystems.includes(cpu))throw Error('CPU fallback failed');
     if(!canUse(true))return {supported:false};
     host.stop();
     const index=scene.particleSystems.indexOf(cpu);
     if(index<0)throw Error('CPU not in scene');
     L.cpuIndex=index;
     // Keep CPU detached only for reversible research, not a production pattern.
     const gpu=L.gpu=B3.GPUParticleSystem.fromParticleSystem(cpu,scene,{capacity:cpu.getCapacity(),randomTextureSize:256,emitRateControl:true});
     gpu.name=cpu.name+'-gpu-lab';
     scene.particleSystems.splice(index,1);
     if(gpu.particleTexture!==cpu.particleTexture||JSON.stringify(L.config(gpu))!==JSON.stringify(L.config(cpu)))throw Error('GPU config or shared texture mismatch');
     gpu.start();
     const deadline=performance.now()+15000;
     while(!gpu.isReady()&&performance.now()<deadline)await new Promise(r=>setTimeout(r,50));
     if(!gpu.isReady())throw Error('GPU shader readiness timeout');
     host.start();
     return {supported:true,config:L.config(gpu),emitRateControl:gpu.emitRateControl,sharedTexture:gpu.particleTexture===cpu.particleTexture};
    });
    if(converted.supported){await sleep(1400);rows.push(await capture('gpu'));}
   }catch(e){gpuError=String(e);}
   finally{
    cleanup=await page.evaluate(()=>{
     const L=window.__weatherLab,{scene,cpu,host}=L;host.stop();if(L.gpu){L.gpu.dispose(false);L.gpu=null;}
     if(!scene.particleSystems.includes(cpu))scene.particleSystems.splice(Math.min(L.cpuIndex??scene.particleSystems.length,scene.particleSystems.length),0,cpu);
     if(!cpu.particleTexture?.isReady()||L.combat()!==L.before)throw Error('CPU restoration failed');
     host.start();return {restored:scene.particleSystems.includes(cpu),textureReady:cpu.particleTexture.isReady(),resources:L.snapshot()};
    });
   }
   rows.push(await capture('cpu-return'));
   const record={quality,arena,setup,converted,gpuError,cleanup,rows};
   all.push(record);fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(all,null,2));console.log('WEATHER_RESULT '+JSON.stringify(record));
   assert(cleanup.restored&&cleanup.textureReady,'CPU fallback not restored');
   for(const k of Object.keys(setup.original))assert(cleanup.resources[k]<=setup.original[k],'Resource not released '+k);
   await page.evaluate(()=>{const L=window.__weatherLab;L.host.countDraws(false);delete window.__weatherLab;clearTimeout(BT.timer);leaveBattle();closeInfo(true);closeOverlay();});
  }
  assert.deepEqual(errors,[],'Browser errors');await page.close();
 }
 assert.equal(all.length,4);assert(all.every(x=>x.rows.length===3&&x.converted?.supported&&!x.gpuError),'GPU qualification failed; inspect recorded fallback/results');
}finally{await browser.close();await srv.close();}
