// RESEARCH ONLY. Actual compiled game, paired fixed-pose lighting variants.
// No production source, save, model, textures or animation changes.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer-core';
import {serve} from '../lib/serve.mjs';
const html=path.resolve(process.argv[2]||'dist/pwa/index.html');
const out=path.resolve(process.argv[3]||'dist/gfx-engine-03');
fs.mkdirSync(out,{recursive:true});
const save=JSON.parse(fs.readFileSync('tests/fixtures/saves/03-late.json','utf8'));
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const srv=await serve(path.dirname(html));const all=[];
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
try{
 for(const quality of ['med','low']){
  const page=await browser.newPage();const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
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
   window.__matDraws=0;
   for(const C of [window.WebGLRenderingContext,window.WebGL2RenderingContext])if(C)for(const key of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']){
    const orig=C.prototype[key];if(typeof orig==='function')C.prototype[key]=function(...args){window.__matDraws++;return orig.apply(this,args);};
   }
  },save,quality);
  await page.goto(srv.url(path.basename(html)),{waitUntil:'load'});
  await page.waitForFunction(()=>{try{const p=start.writerLifecycle();return p.armed&&!p.blocked&&p.writer.status==='owned';}catch{return false;}},{timeout:30000});
  await page.evaluate(async()=>{await loadB3();});
  await sleep(3500);
  const close=()=>page.evaluate(()=>{closeInfo(true);closeOverlay();});
  const runScene=async(label,actorIds)=>{
   const hero=!label.startsWith('battle-');
   await page.evaluate(async({hero,label,actorIds})=>{
    const sc=hero?HERO_STAGE:BT.arena,scene=sc.scene,engine=sc.engine,gl=engine._gl;
    if(document.querySelector('.ui03-calendar-overlay'))throw Error('Calendar obscures benchmark');
    if(!engine.getRenderingCanvas().isConnected)throw Error('Detached canvas');
    const actors=hero?[sc.o]:Object.values(sc.units).filter(o=>actorIds.includes(o.def.id));
    if(actors.length!==actorIds.length)throw Error('Missing actors '+JSON.stringify(actorIds));
    const host=curHost();if(!host?.running)throw Error('Host not rendering');host.stop();
    if(hero){heroHold(true);sc.auto=false;sc.intro=0;sc.yaw=0;if(sc.warm)sc.warmEnd(sc.warm.o);sc.tick(10000,1.3);if(sc.warm)sc.warmEnd(sc.warm.o);}
    const litMeshes=actors.flatMap(o=>o.root.getChildMeshes().filter(m=>m.material?._lit));
    if(!litMeshes.length)throw Error('Missing lit actor meshes');
    const originalLights=scene.lights.slice();
    const original=originalLights.map(l=>({name:l.name,intensity:l.intensity,diffuse:l.diffuse?.asArray(),specular:l.specular?.asArray(),ground:l.groundColor?.asArray()}));
    const state=originalLights.map(l=>({l,intensity:l.intensity,specular:l.specular?.clone(),ground:l.groundColor?.clone()}));
    const originalMaterials=litMeshes.map(m=>m.material);
    const shadow= sc.shadows?.getShadowMap()?.renderList?.slice()||[];
    window.__matLab={sc,scene,engine,gl,host,hero,label,litMeshes,original,originalMaterials,originalLights,state,shadow,fill:null};
   },{hero,label,actorIds});
   const original=await page.evaluate(()=>window.__matLab.original);
   const setVariant=async variant=>page.evaluate(async variant=>{
    const L=window.__matLab,{scene,gl,sc,hero}=L;
    if(L.fill){L.fill.dispose();L.fill=null;}
    for(const {l,intensity,specular,ground} of L.state){l.intensity=intensity;if(specular)l.specular.copyFrom(specular);if(ground)l.groundColor.copyFrom(ground);}
    if(variant==='soft'||variant==='sculpted'){
     const soft=variant==='soft';
     if(hero){
      const initial=l=>L.state.find(s=>s.l===l).intensity;
      sc.hemi.intensity=soft?.76:.90;
      sc.hemi.groundColor.copyFrom(B3.Color3.Lerp(L.state.find(s=>s.l===sc.hemi).ground,sc.hemi.diffuse,soft?.18:.30));
      sc.key.intensity=initial(sc.key)*(soft?.94:.85);
      sc.key.specular.scaleInPlace(soft?.45:.28);
      sc.rim.intensity=initial(sc.rim)*(soft?.90:.85);
      sc.rim.specular.scaleInPlace(.55);
      sc.rim2.intensity=initial(sc.rim2)*(soft?.86:.95);
      sc.rim2.specular.scaleInPlace(soft?.22:.12);
     }else{
      // Only lit character geometry. Do not change baked terrain lighting,
      // shadow map ownership, camera, environment probe or FX materials.
      const fill=L.fill=new B3.HemisphericLight('lab-character-bounce',new B3.Vector3(.2,1,.3),scene);
      fill.diffuse=B3.Color3.FromHexString('#e1ded7');
      fill.groundColor=B3.Color3.FromHexString('#827b76');
      fill.specular=B3.Color3.Black();fill.intensity=soft?.42:.72;
      fill.includedOnlyMeshes=L.litMeshes.slice();
      if(fill.includedOnlyMeshes.includes(sc.ground)||fill.includedOnlyMeshes.includes(sc.sky))throw Error('Fill leaked to terrain');
     }
    }
    await Promise.race([scene.whenReadyAsync(),new Promise((_,reject)=>setTimeout(()=>reject(Error('Light compile timeout '+variant)),30000))]);
    for(let i=0;i<8;i++){scene.render();gl.finish();}
    const shadow=sc.shadows?.getShadowMap()?.renderList||[];
    return {sameMaterials:L.litMeshes.every((m,i)=>m.material===L.originalMaterials[i]),sameShadowCasters:shadow.length===L.shadow.length&&shadow.every((m,i)=>m===L.shadow[i]),lights:scene.lights.length,fillMeshes:L.fill?.includedOnlyMeshes.length||0,originalLights:L.originalLights.map(l=>({name:l.name,intensity:l.intensity})),fillIntensity:L.fill?.intensity||0};
   },variant);
   const measurements=[];
   for(const variant of ['baseline','soft','sculpted','control-return']){
    const attached=await setVariant(variant);
    assert(attached.sameMaterials&&attached.sameShadowCasters,'material or shadow ownership changed');
    const frame=await page.evaluate(()=>{
     const L=window.__matLab,{scene,gl,engine}=L;scene.render();gl.finish();
     const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight,p=new Uint8Array(w*h*4);
     gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,p);const c=document.createElement('canvas');c.width=w;c.height=h;
     const ctx=c.getContext('2d'),im=ctx.createImageData(w,h);
     for(let y=0;y<h;y++)im.data.set(p.subarray((h-1-y)*w*4,(h-y)*w*4),y*w*4);ctx.putImageData(im,0,0);
     return {png:c.toDataURL('image/png'),width:w,height:h,renderer:engine.getGlInfo().renderer};
    });
    fs.writeFileSync(path.join(out,quality+'-'+label+'-'+variant+'-canvas.png'),Buffer.from(frame.png.split(',')[1],'base64'));
    await page.evaluate(()=>{if(document.querySelector('.ui03-calendar-overlay'))throw Error('Calendar covers frame');window.__matLab.scene.render();window.__matLab.gl.finish();});
    await page.screenshot({path:path.join(out,quality+'-'+label+'-'+variant+'.jpg'),type:'jpeg',quality:88});
    const metric=await page.evaluate(()=>{
     const {scene,gl,engine}=window.__matLab,times=[],draws=[];
     for(let i=0;i<24;i++){const d=window.__matDraws,t=performance.now();scene.render();gl.finish();times.push(performance.now()-t);draws.push(window.__matDraws-d);}
     const median=a=>a.slice().sort((x,y)=>x-y)[Math.floor(a.length/2)];
     return{syncMedianMs:median(times),syncP95Ms:times.slice().sort((a,b)=>a-b)[22],draws:median(draws),samples:times.length,meshes:scene.meshes.length,activeMeshes:scene.getActiveMeshes().length,textures:scene.textures.length,cachedTextures:engine.getLoadedTexturesCache().length,renderTargets:scene.customRenderTargets.length};
    });
    measurements.push({variant,attached,metric,width:frame.width,height:frame.height,renderer:frame.renderer});
   }
   await page.evaluate(()=>{const L=window.__matLab;L.host.start();if(L.hero)heroHold(false);delete window.__matLab;});
   const b=measurements[0].metric,r=measurements.at(-1).metric;
   for(const m of measurements.slice(1,3)){m.deltaDraws=100*(m.metric.draws/b.draws-1);m.deltaSyncMs=100*(m.metric.syncMedianMs/b.syncMedianMs-1);m.resourceHold=m.deltaDraws>10||m.metric.meshes!==b.meshes||m.metric.textures>b.textures||m.metric.renderTargets>b.renderTargets;}
   const entry={quality,label,original,measurements,controlDriftMs:100*(r.syncMedianMs/b.syncMedianMs-1),timingQualified:false};
   all.push(entry);console.log('LIGHT_RESULT '+JSON.stringify(entry));fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(all,null,2));
  };
  for(const id of ['paul','jessica']){
   await close();await page.evaluate(id=>openDetail(id),id);
   await page.waitForFunction(id=>HERO_STAGE?.o?.def?.id===id&&HERO_STAGE.o.root._clipRest&&HERO_STAGE.o.root.getChildMeshes().filter(m=>m.skeleton).every(m=>(m.material.diffuseTexture||m.material.albedoTexture)?.isReady()),{timeout:30000},id);
   await page.evaluate(async()=>{await HERO_STAGE.scene.whenReadyAsync();});
   await sleep(600);
   await runScene(id,[id]);
  }
  for(const arena of ['canyon','giedi']){
  await close();
  await page.evaluate(arena=>{S.skipDlg=true;launch({mode:'camp',dlg:false,scene:arena,i:0,title:'Light lab',desert:false,squad:['leto','paul','jessica','duncan','gurney'],enemy:['baron','feyd','rabban','piter','trooper'].map(id=>enemyProg(id,85,false))});clearTimeout(BT.timer);BT.auto=false;const u=BT.B.units.find(x=>x.def.id==='paul');BT.waiting=u;BT.B.active=u;BT.B.actor=u.uid;ensureCur(BT.B,u);renderBattle();},arena);
  await page.waitForFunction(()=>BT?.arena?.scene?.getFrameId()>0&&Object.values(BT.arena.units).filter(o=>['paul','jessica'].includes(o.def.id)).every(o=>o.root._clipRest&&o.root.getChildMeshes().filter(m=>m.skeleton).every(m=>(m.material.diffuseTexture||m.material.albedoTexture)?.isReady())),{timeout:30000});
  await page.evaluate(async()=>{await BT.arena.scene.whenReadyAsync();});
  await sleep(800);
  await runScene('battle-'+arena,['leto','paul','jessica','duncan','gurney','baron','feyd','rabban','piter','trooper']);
  await page.evaluate(()=>{clearTimeout(BT.timer);leaveBattle();closeInfo(true);closeOverlay();});
  }
  assert.deepEqual(errors,[],'page errors');await page.close();
 }
 assert.equal(all.length,8);assert(all.every(x=>x.measurements.length===4));
}finally{await browser.close();await srv.close();}
