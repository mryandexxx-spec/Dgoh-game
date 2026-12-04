// RESEARCH ONLY. Actual compiled game, paired fixed-pose material variants.
// No production source, save, model, textures, lighting or animation changes.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer-core';
import {serve} from '../lib/serve.mjs';
const html=path.resolve(process.argv[2]||'dist/pwa/index.html');
const out=path.resolve(process.argv[3]||'dist/gfx-engine-02');
fs.mkdirSync(out,{recursive:true});
const save=JSON.parse(fs.readFileSync('tests/fixtures/saves/03-late.json','utf8'));
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const srv=await serve(path.dirname(html));const all=[];
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
try{
 for(const quality of ['med','low']){
  const page=await browser.newPage();const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.setViewport({width:844,height:390,deviceScaleFactor:3,isMobile:true,hasTouch:true,isLandscape:true});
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
   const hero=label!=='battle';
   await page.evaluate(async({hero,label,actorIds})=>{
    const sc=hero?HERO_STAGE:BT.arena,scene=sc.scene,engine=sc.engine,gl=engine._gl;
    if(document.querySelector('.ui03-calendar-overlay'))throw Error('Calendar obscures benchmark');
    if(!engine.getRenderingCanvas().isConnected)throw Error('Detached canvas');
    const actors=hero?[sc.o]:Object.values(sc.units).filter(o=>actorIds.includes(o.def.id));
    if(actors.length!==actorIds.length)throw Error('Missing actors '+JSON.stringify(actorIds));
    const targets=[];
    for(const o of actors){
     const names=o.def.id==='paul'?['blade']:['hood','mantle'];
     if(!o.root._authored)throw Error('Not authored '+o.def.id);
     for(const k of names){
      const mesh=o.root.getChildMeshes().find(x=>x.name===o.def.id+'_'+k&&x.skeleton);
      if(!mesh||!mesh.material)throw Error('Missing authored material '+o.def.id+'_'+k);
      const m=mesh.material,tex=m.albedoTexture||m.diffuseTexture;
      if(!tex?.isReady())throw Error('Albedo not ready '+mesh.name);
      if(m.metallicTexture)throw Error('Unexpected ORM; preserve calibrated mapping '+mesh.name);
      targets.push({mesh,old:m,k,tex,normal:m.bumpTexture||null});
     }
    }
    const host=curHost();if(!host?.running)throw Error('Host not rendering');host.stop();
    if(hero){heroHold(true);sc.auto=false;sc.intro=0;sc.yaw=-.3;sc.tick(10000,1.3);}
    const snapshot=()=>targets.map(({mesh,old,k,tex,normal})=>({mesh:mesh.name,k,class:old.getClassName(),albedo:tex.name,normal:normal?.name||null,roughness:old.roughness??null,metallic:old.metallic??null,specularPower:old.specularPower??null,textureReady:tex.isReady()}));
    window.__matLab={sc,scene,engine,gl,host,targets,snapshot,hero,label,oldState:targets.map(({old})=>({specular:old.specularColor?.clone()||null,power:old.specularPower,roughness:old.roughness,metallic:old.metallic})),candidate:[]};
   },{hero,label,actorIds});
   const original=await page.evaluate(()=>window.__matLab.snapshot());
   const setVariant=async variant=>page.evaluate(async variant=>{
    const L=window.__matLab,{scene,gl,targets,oldState}=L;
    for(let i=0;i<targets.length;i++){const {mesh,old}=targets[i],s=oldState[i];mesh.material=old;if(s.specular)old.specularColor.copyFrom(s.specular);if(s.power!==undefined)old.specularPower=s.power;if(s.roughness!==undefined)old.roughness=s.roughness;if(s.metallic!==undefined)old.metallic=s.metallic;}
    for(const m of L.candidate.splice(0))m.dispose(false,false);
    for(const {mesh,old,k,tex,normal} of targets){
     const blade=k==='blade';
     if(variant==='refined'){
      if(old instanceof B3.StandardMaterial){old.specularColor.setAll(blade?.52:.10);old.specularPower=blade?64:18;}
      else if(old instanceof B3.PBRMaterial){old.roughness=blade?.46:.88;old.metallic=blade?.15:0;}
      else throw Error('Unsupported original material');
     }
     if(variant==='pbr'){
      const m=new B3.PBRMaterial('lab_'+mesh.name,scene);L.candidate.push(m);
      m.albedoTexture=tex;m.albedoColor=old.albedoColor?.clone()||old.diffuseColor?.toLinearSpace()||B3.Color3.White();
      m.bumpTexture=normal;m.invertNormalMapX=!!old.invertNormalMapX;m.invertNormalMapY=!!old.invertNormalMapY;
      m.roughness=blade?.46:.88;m.metallic=blade?.15:0;
      m.environmentIntensity=.55;m.directIntensity=1.15;m.usePhysicalLightFalloff=false;
      m.backFaceCulling=old.backFaceCulling;m.twoSidedLighting=!!old.twoSidedLighting;m.sideOrientation=old.sideOrientation;
      m.alpha=old.alpha;m.alphaMode=old.alphaMode;m.transparencyMode=old.transparencyMode;m.maxSimultaneousLights=old.maxSimultaneousLights;
      m.emissiveColor.copyFrom(old.emissiveColor||B3.Color3.Black());m.emissiveTexture=old.emissiveTexture||null;
      if(!blade){m.sheen.isEnabled=true;m.sheen.intensity=.12;m.sheen.roughness=.78;m.sheen.color=B3.Color3.White();}
      mesh.material=m;
     }
    }
    await Promise.race([scene.whenReadyAsync(),new Promise((_,reject)=>setTimeout(()=>reject(Error('Material compile timeout '+variant)),30000))]);
    for(let i=0;i<4;i++){scene.render();gl.finish();}
    return targets.map(({mesh,tex,normal})=>({mesh:mesh.name,class:mesh.material.getClassName(),sameAlbedo:(mesh.material.albedoTexture||mesh.material.diffuseTexture)===tex,sameNormal:(mesh.material.bumpTexture||null)===normal}));
   },variant);
   const measurements=[];
   for(const variant of ['baseline','refined','pbr','control-return']){
    const attached=await setVariant(variant);
    assert(attached.every(x=>x.sameAlbedo&&x.sameNormal),'texture references changed');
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
     for(let i=0;i<18;i++){const d=window.__matDraws,t=performance.now();scene.render();gl.finish();times.push(performance.now()-t);draws.push(window.__matDraws-d);}
     const median=a=>a.slice().sort((x,y)=>x-y)[Math.floor(a.length/2)];
     return{syncMedianMs:median(times),syncP95Ms:times.slice().sort((a,b)=>a-b)[17],draws:median(draws),samples:times.length,meshes:scene.meshes.length,activeMeshes:scene.getActiveMeshes().length,textures:scene.textures.length,cachedTextures:engine.getLoadedTexturesCache().length,renderTargets:scene.customRenderTargets.length};
    });
    measurements.push({variant,attached,metric,width:frame.width,height:frame.height,renderer:frame.renderer});
   }
   await page.evaluate(()=>{const L=window.__matLab;L.host.start();if(L.hero)heroHold(false);delete window.__matLab;});
   const b=measurements[0].metric,r=measurements.at(-1).metric;
   for(const m of measurements.slice(1,3)){m.deltaDraws=100*(m.metric.draws/b.draws-1);m.deltaSyncMs=100*(m.metric.syncMedianMs/b.syncMedianMs-1);m.resourceHold=m.deltaDraws>10||m.metric.meshes!==b.meshes||m.metric.textures>b.textures||m.metric.renderTargets>b.renderTargets;}
   const entry={quality,label,original,measurements,controlDriftMs:100*(r.syncMedianMs/b.syncMedianMs-1)};
   all.push(entry);console.log('MATERIAL_RESULT '+JSON.stringify(entry));fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(all,null,2));
  };
  for(const id of ['paul','jessica']){
   await close();await page.evaluate(id=>openDetail(id),id);
   await page.waitForFunction(id=>HERO_STAGE?.o?.def?.id===id&&HERO_STAGE.o.root._clipRest&&HERO_STAGE.o.root.getChildMeshes().filter(m=>m.skeleton).every(m=>(m.material.diffuseTexture||m.material.albedoTexture)?.isReady()),{timeout:30000},id);
   await page.evaluate(async()=>{await HERO_STAGE.scene.whenReadyAsync();});
   await sleep(600);
   await runScene(id,[id]);
  }
  await close();
  await page.evaluate(()=>{S.skipDlg=true;launch({mode:'camp',dlg:false,scene:'canyon',i:0,title:'Material lab',desert:false,squad:['leto','paul','jessica','duncan','gurney'],enemy:['baron','feyd','rabban','piter','trooper'].map(id=>enemyProg(id,85,false))});clearTimeout(BT.timer);BT.auto=false;const u=BT.B.units.find(x=>x.def.id==='paul');BT.waiting=u;BT.B.active=u;BT.B.actor=u.uid;ensureCur(BT.B,u);renderBattle();});
  await page.waitForFunction(()=>BT?.arena?.scene?.getFrameId()>0&&Object.values(BT.arena.units).filter(o=>['paul','jessica'].includes(o.def.id)).every(o=>o.root._clipRest&&o.root.getChildMeshes().filter(m=>m.skeleton).every(m=>(m.material.diffuseTexture||m.material.albedoTexture)?.isReady())),{timeout:30000});
  await page.evaluate(async()=>{await BT.arena.scene.whenReadyAsync();});
  await sleep(800);
  await runScene('battle',['paul','jessica']);
  assert.deepEqual(errors,[],'page errors');await page.close();
 }
 assert.equal(all.length,6);assert(all.every(x=>x.measurements.length===4));
}finally{await browser.close();await srv.close();}
