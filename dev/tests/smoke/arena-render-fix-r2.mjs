// RESEARCH ONLY: isolate dark arena rendering. Normal build, no production mutations.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer-core';
import {serve} from '../lib/serve.mjs';
const html=path.resolve(process.argv[2]||'dist/pwa/index.html');
const out=path.resolve(process.argv[3]||'dist/arena-render-fix-r2');
fs.mkdirSync(out,{recursive:true});
const save=JSON.parse(fs.readFileSync('tests/fixtures/saves/03-late.json','utf8'));
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const srv=await serve(path.dirname(html));const all=[];
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
try{
 for(const quality of ['med','low','high']){
  const page=await browser.newPage();const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.setViewport({width:quality==='low'?667:844,height:quality==='low'?375:390,deviceScaleFactor:3,isMobile:true,hasTouch:true,isLandscape:true});
  await page.setRequestInterception(true);
  page.on('request',r=>/^(data|blob):|^http:\/\/127\.0\.0\.1:/.test(r.url())?r.continue():r.abort());
  await page.evaluateOnNewDocument((save,quality)=>{
   const now=new Date(), y=now.getFullYear(),m=String(now.getMonth()+1).padStart(2,'0'),d=String(now.getDate()).padStart(2,'0');
   save.login={m:y+'-'+m,n:1,last:y+'-'+m+'-'+d};
   localStorage.setItem('dune-goh-v1',JSON.stringify(save));
   localStorage.setItem('dune-gfx',JSON.stringify({p:quality,auto:0}));
   localStorage.setItem('dune-cine-off','true');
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
  const runScene=async(label)=>{
   await page.evaluate(label=>{
    const sc=BT.arena,scene=sc.scene,engine=sc.engine,gl=engine._gl,host=curHost(),cv=engine.getRenderingCanvas();
    if(!host?.isCur(sc)||!cv.isConnected||sc.key!==label||document.querySelector('.ui03-calendar-overlay'))throw Error('Incorrect arena');
    host.stop();const start=host.start,own=Object.prototype.hasOwnProperty.call(host,'start');host.start=()=>{};
    try{
     const actors=Object.values(sc.units), meshes=actors.flatMap(o=>o.root.getChildMeshes().filter(m=>m.material?._lit));
     if(actors.length!==10||!meshes.length)throw Error('Wrong actor fixture');
     const textured=meshes.filter(m=>m.material.diffuseTexture||m.material.albedoTexture);
     if(!textured.length||textured.some(m=>!(m.material.diffuseTexture||m.material.albedoTexture).isReady()))throw Error('Missing ready textures');
     const mats=Array.from(new Set(textured.map(m=>m.material))).map(m=>({m,disableLighting:m.disableLighting,unlit:m.unlit,emissiveTexture:m.emissiveTexture,emissive:m.emissiveColor.clone(),diffuse:m.diffuseColor?.clone()}));
     const ip=scene.imageProcessingConfiguration, hemi=scene.lights.find(l=>l.name==='hemi'),sun=sc.sun;
     if(!ip||!hemi||!sun||!sc.pipe||typeof scene.postProcessesEnabled!=='boolean'||typeof scene.shadowsEnabled!=='boolean')throw Error('Missing rendering subsystem');
     const bubbles=actors.filter(o=>o.bubble).map(o=>({o,b:o.bubble,enabled:o.bubble.isEnabled(),alpha:o.bubble.material.alpha,k:o.shieldK,visible:o.bubble._shieldVisible}));
     const combat=()=>JSON.stringify(BT.B.units.map(u=>({uid:u.uid,hp:u.hp,shield:u.shield,dead:u.dead})));
     const camera=()=>JSON.stringify({p:sc.camera.position.asArray(),r:sc.camera.rotation.asArray(),fov:sc.camera.fov,target:sc.camera.getTarget().asArray()});
     const original={particles:scene.particlesEnabled,post:scene.postProcessesEnabled,shadows:scene.shadowsEnabled,env:scene.environmentTexture,
      tone:ip.toneMappingEnabled,toneType:ip.toneMappingType,exposure:ip.exposure,contrast:ip.contrast,vig:ip.vignetteEnabled,applyByPostProcess:ip.applyByPostProcess,
      hemiDiffuse:hemi.diffuse.clone(),hemiGround:hemi.groundColor.clone(),sunDir:sun.direction.clone(),sunPos:sun.position.clone(),
      vertex:textured.map(m=>m.useVertexColors),meshCount:scene.meshes.length,materialCount:scene.materials.length,textureCount:scene.textures.length};
     const reset=()=>{
      scene.particlesEnabled=original.particles;scene.postProcessesEnabled=original.post;scene.shadowsEnabled=original.shadows;scene.environmentTexture=original.env;
      ip.toneMappingEnabled=original.tone;ip.toneMappingType=original.toneType;ip.exposure=original.exposure;ip.contrast=original.contrast;ip.vignetteEnabled=original.vig;ip.applyByPostProcess=original.applyByPostProcess;
      hemi.diffuse.copyFrom(original.hemiDiffuse);hemi.groundColor.copyFrom(original.hemiGround);
      sun.direction.copyFrom(original.sunDir);sun.position.copyFrom(original.sunPos);
      for(let i=0;i<textured.length;i++)textured[i].useVertexColors=original.vertex[i];
      for(const x of mats){if(x.m instanceof B3.StandardMaterial){x.m.disableLighting=x.disableLighting;x.m.emissiveTexture=x.emissiveTexture;x.m.diffuseColor.copyFrom(x.diffuse);}else if(x.m instanceof B3.PBRMaterial)x.m.unlit=x.unlit;x.m.emissiveColor.copyFrom(x.emissive);}
      for(const s of bubbles)s.b.setEnabled(s.enabled);
     };
     const css=[];for(let el=cv;el;el=el.parentElement){const s=getComputedStyle(el),r=el.getBoundingClientRect();css.push({tag:el.tagName,id:el.id,cls:el.className,filter:s.filter,opacity:s.opacity,backdropFilter:s.backdropFilter,mixBlendMode:s.mixBlendMode,background:s.backgroundColor,rect:[r.x,r.y,r.width,r.height]});}
     const rect=cv.getBoundingClientRect(),stack=document.elementsFromPoint(rect.x+rect.width*.5,rect.y+rect.height*.5).map(el=>{const s=getComputedStyle(el);return{tag:el.tagName,id:el.id,cls:el.className,background:s.backgroundColor,opacity:s.opacity,filter:s.filter,z:s.zIndex}});
     const info={scene:label,quality:JSON.parse(localStorage.getItem('dune-gfx')).p,renderer:engine.getGlInfo().renderer,
      lights:scene.lights.map(l=>({name:l.name,kind:l.getClassName(),intensity:l.intensity,diffuse:l.diffuse.asArray(),ground:l.groundColor?.asArray(),direction:l.direction?.asArray(),position:l.position?.asArray(),enabled:l.isEnabled()})),
      post:{enabled:original.post,tone:original.tone,exposure:original.exposure,contrast:original.contrast,vignette:original.vig,applyByPostProcess:original.applyByPostProcess},
      baked:!!sc.ground.material.lightmapTexture,groundLightmap:sc.ground.material.lightmapTexture?.name,probe:original.env?.name,shadows:original.shadows,shadowCount:sc.shadows.getShadowMap()?.renderList?.length,
      materials:actors.map(o=>({id:o.def.id,side:o.side,meshes:o.root.getChildMeshes().filter(m=>m.material?._lit).map(m=>({name:m.name,kind:m.material.getClassName(),color:(m.material.diffuseColor||m.material.albedoColor)?.asArray(),emissive:m.material.emissiveColor?.asArray(),texture:(m.material.diffuseTexture||m.material.albedoTexture)?.name,gamma:(m.material.diffuseTexture||m.material.albedoTexture)?.gammaSpace,vertex:m.useVertexColors,hasVertexColors:m.isVerticesDataPresent(B3.VertexBuffer.ColorKind),receiveShadows:m.receiveShadows,lights:m.lightSources?.map(l=>l.name),maxLights:m.material.maxSimultaneousLights,normal:m.material.bumpTexture?.name}))})),
      css,stack,shields:bubbles.map(s=>({id:s.o.def.id,alpha:s.alpha,enabled:s.enabled,k:s.k})),camera:JSON.parse(camera())};
     window.__arenaLab={sc,scene,engine,gl,host,start,own,actors,textured,mats,ip,hemi,sun,bubbles,original,reset,combat,camera,combatBefore:combat(),cameraBefore:camera(),info,meshMaterials:meshes.map(m=>[m,m.material])};
    }catch(e){if(own)host.start=start;else delete host.start;host.start();throw e;}
   },label);
   const info=await page.evaluate(()=>window.__arenaLab.info),measurements=[];
   assert.equal(info.quality,quality,'Unexpected graphics profile');
   fs.writeFileSync(path.join(out,quality+'-'+label+'-metadata.json'),JSON.stringify(info,null,2));
   try{
    for(const variant of ['production','contrast-only','vignette-only','standard-tone','no-tone','exposure-only','hemi-only','standard-hemi','neutral-grade-hemi','isolated-base','candidate-no-shield','return-production']){
     const frame=await page.evaluate(async variant=>{
      const L=window.__arenaLab,{sc,scene,engine,gl,ip,hemi,sun,original}=L;
      if(curHost()!==L.host||L.host.running)throw Error('Host restarted during diagnostic');
      L.reset();
      // Keep genuine shield state and all production effects in every candidate.
      // Only the two explicitly isolated controls hide shield meshes.
      const neutralHemi=()=>{
       // Giedi inherits a nearly black red horizon as its actual fill.
       // Retain a modest warm tint rather than making the world white.
       if(sc.key==='giedi'){hemi.diffuse.set(.8,.72,.68);hemi.groundColor.set(.32,.27,.25);}
      };
      const neutralGrade=()=>{ip.toneMappingEnabled=false;ip.exposure=1;ip.contrast=1;ip.vignetteEnabled=false;};
      if(variant==='isolated-base'||variant==='candidate-no-shield')for(const s of L.bubbles)s.b.setEnabled(false);
      switch(variant){
       case 'contrast-only':ip.contrast=1;break;
       case 'vignette-only':ip.vignetteEnabled=false;break;
       case 'standard-tone':ip.toneMappingType=B3.ImageProcessingConfiguration.TONEMAPPING_STANDARD;break;
       case 'no-tone':ip.toneMappingEnabled=false;break;
       case 'exposure-only':ip.exposure=1;break;
       case 'hemi-only':neutralHemi();break;
       case 'standard-hemi':ip.toneMappingType=B3.ImageProcessingConfiguration.TONEMAPPING_STANDARD;ip.contrast=1;ip.vignetteEnabled=false;neutralHemi();break;
       case 'neutral-grade-hemi':case 'candidate-no-shield':neutralGrade();neutralHemi();break;
      }
      await Promise.race([scene.whenReadyAsync(),new Promise((_,reject)=>setTimeout(()=>reject(Error('Readiness timeout '+variant)),30000))]);
      for(let i=0;i<3;i++){scene.render();gl.finish();}
      if(L.combat()!==L.combatBefore||L.camera()!==L.cameraBefore||L.meshMaterials.some(([m,mat])=>m.material!==mat)||L.bubbles.some(s=>s.o.shieldK!==s.k||s.b._shieldVisible!==s.visible||s.b.material.alpha!==s.alpha))throw Error('State or ownership drift '+variant);
      const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight,p=new Uint8Array(w*h*4);
      gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,p);
      if(gl.getError()!==gl.NO_ERROR)throw Error('WebGL readback error '+variant);
      const c=document.createElement('canvas');c.width=w;c.height=h;const ctx=c.getContext('2d'),im=ctx.createImageData(w,h);
      for(let y=0;y<h;y++)im.data.set(p.subarray((h-1-y)*w*4,(h-y)*w*4),y*w*4);ctx.putImageData(im,0,0);
      // Descriptive upper-body crop, not semantic segmentation; keep projection fixed.
      const roi=L.actors.map(o=>{
       const pos=o.root.position.add(new B3.Vector3(0,(o.h||2)*.68,0));
       const v=B3.Vector3.Project(pos,B3.Matrix.Identity(),scene.getTransformMatrix(),sc.camera.viewport.toGlobal(w,h));
       const r=Math.max(3,Math.round(h*.025)),cx=Math.round(v.x),cy=Math.round(v.y);
       let n=0,sum=0,dark=0,alpha=0;
       for(let y=Math.max(0,cy-r);y<Math.min(h,cy+r+1);y++)for(let x=Math.max(0,cx-r);x<Math.min(w,cx+r+1);x++){
        const i=(y*w+x)*4,v=.2126*im.data[i]+.7152*im.data[i+1]+.0722*im.data[i+2];sum+=v;dark+=v<30;alpha+=im.data[i+3];n++;
       }
       return{id:o.def.id,side:o.side,x:cx,y:cy,r,n,luma:n?sum/n:null,darkFraction:n?dark/n:null,alpha:n?alpha/n:null};
      });
      return {png:c.toDataURL('image/png'),width:w,height:h,roi,meshCount:scene.meshes.length,materialCount:scene.materials.length,textureCount:scene.textures.length,post:scene.postProcessesEnabled,shadows:scene.shadowsEnabled,probe:scene.environmentTexture?.name,enabledShields:L.bubbles.filter(s=>s.b.isEnabled()).length};
     },variant);
     const name=quality+'-'+label+'-'+variant;
     fs.writeFileSync(path.join(out,name+'-canvas.png'),Buffer.from(frame.png.split(',')[1],'base64'));
     delete frame.png;
     await page.screenshot({path:path.join(out,name+'.jpg'),type:'jpeg',quality:90});
     measurements.push({variant,...frame});
     console.log('ARENA_PROBE '+JSON.stringify({quality,label,variant,roi:frame.roi.map(r=>[r.id,r.luma]),meshCount:frame.meshCount,textureCount:frame.textureCount}));
    }
    const a=measurements[0],z=measurements.at(-1),i=measurements.find(m=>m.variant==='isolated-base'),j=measurements.find(m=>m.variant==='candidate-no-shield');
    assert.equal(a.meshCount,z.meshCount,'mesh count restore');assert.equal(a.materialCount,z.materialCount,'material count restore');assert.equal(a.textureCount,z.textureCount,'texture count restore');assert.equal(a.enabledShields,z.enabledShields,'shield restore');assert.deepEqual(i.roi.map(r=>[r.x,r.y]),j.roi.map(r=>[r.x,r.y]),'projection drift');assert(measurements.filter(m=>!['isolated-base','candidate-no-shield'].includes(m.variant)).every(m=>m.enabledShields===a.enabledShields),'candidate shield count drift');
    all.push({quality,label,info,measurements});fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(all,null,2));
   }finally{
    await page.evaluate(()=>{const L=window.__arenaLab;if(!L)return;try{L.reset();}finally{if(L.own)L.host.start=L.start;else delete L.host.start;delete window.__arenaLab;L.host.start();}});
   }
  };
  for(const arena of ['canyon','giedi']){
  await close();
  await page.evaluate(arena=>{S.skipDlg=true;launch({mode:'camp',dlg:false,scene:arena,i:0,title:'Arena render diagnostic',desert:false,squad:['leto','paul','jessica','duncan','gurney'],enemy:['baron','feyd','rabban','piter','trooper'].map(id=>enemyProg(id,85,false))});clearTimeout(BT.timer);BT.auto=false;const u=BT.B.units.find(x=>x.def.id==='paul');BT.waiting=u;BT.B.active=u;BT.B.actor=u.uid;ensureCur(BT.B,u);renderBattle();},arena);
  await page.waitForFunction(()=>BT?.arena?.scene?.getFrameId()>0&&Object.values(BT.arena.units).filter(o=>['paul','jessica'].includes(o.def.id)).every(o=>o.root._clipRest&&o.root.getChildMeshes().filter(m=>m.skeleton).every(m=>(m.material.diffuseTexture||m.material.albedoTexture)?.isReady())),{timeout:30000});
  await page.evaluate(async()=>{await BT.arena.scene.whenReadyAsync();});
  await sleep(800);
  await runScene(arena);
  await page.evaluate(()=>{clearTimeout(BT.timer);leaveBattle();closeInfo(true);closeOverlay();});
  }
  assert.deepEqual(errors,[],'page errors');await page.close();
 }
 assert.equal(all.length,6);assert(all.every(x=>x.measurements.length===12));
}finally{await browser.close();await srv.close();}
