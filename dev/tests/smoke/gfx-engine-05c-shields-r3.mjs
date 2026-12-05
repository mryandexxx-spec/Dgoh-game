// RESEARCH ONLY: character-conforming shield comparison on actual game. Never merge.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer-core';
import {serve} from '../lib/serve.mjs';
const html=path.resolve(process.argv[2]||'dist/pwa/index.html');
const out=path.resolve(process.argv[3]||'dist/gfx-engine-05c-shields-r3');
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
  // Research plugin is installed before first material bind by arena-only hook.
  await page.evaluate(()=>{
   const B=window.__B3, owners=new WeakMap(), actors=new WeakMap();
   class Field extends B.MaterialPluginBase {
    constructor(m){super(m,'DgohShieldLab',210,{},true,false);this.params=[0,0,0,0];this.point=[0,0,0,0];this.art=[0,0,0,0];this.film=[0,0,0,0];this._enable(true);}
    getClassName(){return 'DgohShieldLab';}
    getUniforms(){return{ubo:[{name:'dghFieldParams',size:4,type:'vec4'},{name:'dghFieldPoint',size:4,type:'vec4'},{name:'dghFieldArt',size:4,type:'vec4'},{name:'dghFieldFilm',size:4,type:'vec4'}],fragment:'uniform vec4 dghFieldParams;\nuniform vec4 dghFieldPoint;\nuniform vec4 dghFieldArt;\nuniform vec4 dghFieldFilm;'};}
    bindForSubMesh(ubo){ubo.updateFloat4('dghFieldParams',...this.params);ubo.updateFloat4('dghFieldPoint',...this.point);ubo.updateFloat4('dghFieldArt',...this.art);ubo.updateFloat4('dghFieldFilm',...this.film);}
    getCustomCode(kind){
     if(kind!=='fragment')return null;
     const c=this._material instanceof B.PBRMaterial?'finalColor':'color';
     return {CUSTOM_FRAGMENT_BEFORE_FRAGCOLOR:
      'if(dghFieldParams.x>0.0 || dghFieldParams.y>0.0 || dghFieldArt.y>0.0){'+
      'float dgG=clamp(1.0-abs(dot(normalize(normalW),normalize(viewDirectionW))),0.0,1.0);'+
      'float dgThin=smoothstep(0.42,0.94,dgG);'+
      'float dgSoft=pow(dgG,1.65);'+
      'float dgRim=mix(0.16*dgSoft+0.84*dgThin,dgSoft,dghFieldArt.x);'+
      'float dgDist=length(vPositionW-dghFieldPoint.xyz);'+
      'float dgDelta=(dgDist-dghFieldParams.z)*8.0;'+
      'float dgWave=exp(-dgDelta*dgDelta);'+
      'float dgY=clamp((vPositionW.y-dghFieldPoint.w)/max(dghFieldArt.w,0.1),0.0,1.0);'+
      'float dgSweep=1.0-smoothstep(0.03,0.18,abs(dgY-dghFieldArt.z));'+
      'float dgEdge=dgRim*dghFieldParams.x;'+
      'vec3 dgCool=vec3(0.16,0.68,1.05);'+
      'vec3 dgPulse=vec3(0.42,0.91,1.25)*dgWave*dghFieldParams.y;'+
      'vec3 dgEvent=mix(dgCool,vec3(1.0,0.77,0.53),step(0.5,dghFieldParams.w))*dgSweep*dghFieldArt.y*(0.2+0.8*dgRim);'+
      'if(dghFieldFilm.x<0.5){'+c+'.rgb += dgCool*dgEdge + dgPulse + dgEvent;}else{'+
      // Use unperturbed vertex normals, not the texture bump pattern, for the optical film.
      'vec3 dgGeomNormal=normalW;\n#ifdef NORMAL\n dgGeomNormal=normalize(vNormalW);\n#endif\n'+
      'float dgGrazing=clamp(1.0-abs(dot(normalize(dgGeomNormal),normalize(viewDirectionW))),0.0,1.0);'+
      'float dgCrest=smoothstep(0.53,0.93,dgGrazing);'+
      'float dgShoulder=max(0.0,smoothstep(0.19,0.70,dgGrazing)-0.78*dgCrest);'+
      'float dgLocal=(vPositionW.x-dghFieldPoint.x)/max(dghFieldArt.w,0.1);'+
      'float dgBand=smoothstep(-0.45,0.65,sin(11.0*dgY+2.2*dgLocal+dghFieldFilm.z));'+
      'float dgIntegrity=mix(0.32+0.68*dgBand,0.90+0.10*dgBand,smoothstep(0.13,0.75,dghFieldFilm.y));'+
      'float dgCoat=dghFieldParams.x*dgIntegrity;'+
      'float dgSilver=clamp(dgCrest*dgCoat*0.78,0.0,0.8);'+
      c+'.rgb=mix('+c+'.rgb,max('+c+'.rgb,vec3(0.87,0.95,1.0)),dgSilver);'+
      c+'.rgb+=vec3(0.08,0.23,0.36)*dgShoulder*dgCoat*(0.62+0.38*dgBand);'+
      // Contact is a surface wave; no detached world-space ring or refraction pass.
      c+'.rgb+=vec3(0.37,0.73,1.0)*dgWave*dghFieldParams.y*(0.45+0.55*dgCrest);'+
      'vec3 dgFilmEvent=mix(vec3(0.32,0.68,0.94),vec3(1.0,0.31,0.12),step(0.5,dghFieldParams.w));'+
      c+'.rgb+=dgFilmEvent*dgSweep*dghFieldArt.y*(0.25+0.75*dgCrest);}}'};
    }
   }
   window.__shieldSilhouetteLabInstall=(o,arena)=>{
    const meshes=o.root.getChildMeshes().filter(m=>m.material?._lit&&m.getTotalVertices()>0&&m.isVerticesDataPresent(B.VertexBuffer.NormalKind));
    const materials=[...new Set(meshes.map(m=>m.material))];
    if(!meshes.length)throw Error('Missing lab actor surfaces');
    const plugins=materials.map(m=>{
     if(owners.has(m)&&owners.get(m)!==o)throw Error('Cross-actor shared material');
     owners.set(m,o);return new Field(m);
    });
    actors.set(o,{meshes,materials,plugins});
   };
   window.__shieldLabActors=actors;
  });
  const runScene=async(label)=>{
   await page.evaluate(label=>{
    const sc=BT.arena,scene=sc.scene,engine=sc.engine,host=curHost();
    if(!host?.isCur(sc)||!engine.getRenderingCanvas().isConnected||sc.key!==label||document.querySelector('.ui03-calendar-overlay'))throw Error('Wrong arena');
    host.stop();const start=host.start,own=Object.prototype.hasOwnProperty.call(host,'start');host.start=()=>{};
    try{
     const actors=Object.values(sc.units).map(o=>{
      const a=window.__shieldLabActors.get(o);
      if(!a||!o.bubble||!a.meshes.length||a.plugins.length!==a.materials.length)throw Error('Lab hook missing on '+o.def.id);
      return{o,...a,original:a.meshes.map(m=>({m,material:m.material,skeleton:m.skeleton}))};
     });
     if(actors.length!==10||actors.filter(a=>a.o.shieldK>0&&a.o.bubble.isEnabled()).length<5)throw Error('Expected real 5v5 shields');
     const counts=()=>({meshes:scene.meshes.length,materials:scene.materials.length,textures:scene.textures.length,renderTargets:scene.customRenderTargets.length,shadows:sc.shadows.getShadowMap()?.renderList?.length});
     const combat=()=>JSON.stringify(BT.B.units.map(u=>({uid:u.uid,hp:u.hp,shield:u.shield,dead:u.dead})));
     const pose=()=>JSON.stringify({camera:[...sc.camera.position.asArray(),...sc.camera.getTarget().asArray(),sc.camera.fov],actors:actors.map(a=>[a.o.root.position.asArray(),a.o.root.rotation.asArray(),a.o.root._clip,a.o.body.position.asArray()])});
     const snap=()=>({combat:combat(),pose:pose(),counts:counts(),bubbles:actors.map(a=>({a,b:a.o.bubble,enabled:a.o.bubble.isEnabled(),alpha:a.o.bubble.material.alpha,k:a.o.shieldK,visible:a.o.bubble._shieldVisible})),ripples:(sc.tr||[]).filter(t=>t.mesh._fxk==='shieldRipple').map(t=>({m:t.mesh,enabled:t.mesh.isEnabled()}))});
     const reset=(s)=>{
      for(const x of s.bubbles){x.b.setEnabled(x.enabled);x.b.material.alpha=x.alpha;}
      for(const x of s.ripples)x.m.setEnabled(x.enabled);
      for(const a of actors){for(const p of a.plugins){p.params=[0,0,0,0];p.point=[0,0,0,0];p.art=[0,0,0,0];p.film=[0,0,0,0];}}
     };
     const L=window.__shieldLab={sc,scene,engine,host,start,own,actors,counts,combat,pose,snap,reset,stage:snap(),target:actors.find(a=>a.o.side==='B'&&a.o.shieldK>0),label};
     if(!L.target)throw Error('No shielded enemy');
    }catch(e){if(own)host.start=start;else delete host.start;host.start();throw e;}
   },label);
   const measurements=[];
   async function capture(phase,variant){
    const row=await page.evaluate(async({phase,variant})=>{
     const L=window.__shieldLab,{scene,sc,engine,host,actors,stage}=L,B=window.__B3,gl=engine._gl;
     if(curHost()!==host||host.running)throw Error('Host restarted during lab');
     L.reset(stage);
     const alternative=variant!=='baseline'&&variant!=='return';
     if(alternative){
      for(const x of stage.bubbles)x.b.setEnabled(false);
      for(const x of stage.ripples)x.m.setEnabled(false);
      for(const a of actors){
       const isTarget=a===L.target;
       let ratio=a.o.dead?0:Math.max(0,Math.min(1,a.o.shieldK||0));
       const isWeak=variant==='edge-weak'||variant==='film-weak', isZero=variant==='edge-zero'||variant==='film-zero';
       const film=variant.startsWith('film-'), state=film?variant.slice(5):variant;
       if(isTarget&&isWeak)ratio=.15;
       if(isTarget&&isZero)ratio=0;
       const isAcquire=isTarget&&state.startsWith('acquire-'),isBreak=isTarget&&state.startsWith('break-');
       if(isBreak)ratio=0;
       let strength=ratio>0?(.30+.55*Math.sqrt(ratio)):0;
       const soft=variant==='veil';
       if(soft)strength*=.82;
       const p=a.o.root.position;
       const incoming=L.actors.find(x=>x.o.def.id==='paul').o.root.position.subtract(p);incoming.y=0;
       if(incoming.lengthSquared()<.001)incoming.set(1,0,0);else incoming.normalize();
       const point=[p.x+incoming.x*.28,p.y+(a.o.h||1.9)*.58,p.z+incoming.z*.28,p.y];
       let pulse=0,radius=.18,sweep=0,sweepY=0,warm=0;
       if(phase==='attack'&&isTarget&&ratio>0){
        if(state==='hit-start'){pulse=.86;radius=.12;}
        if(state==='hit-expand'){pulse=.53;radius=.54;}
        if(state==='hit-end'){pulse=.10;radius=1.05;}
       }
       if(isAcquire){const early=state==='acquire-start';strength*=early?.34:.9;sweep=early?.75:.27;sweepY=early?.24:.8;}
       if(isBreak){const early=state==='break-start';warm=1;sweep=early?.9:0;sweepY=early?.7:1;}
       for(const plugin of a.plugins){plugin.params=[strength,pulse,radius,warm];plugin.point=point;plugin.art=[soft?1:0,sweep,sweepY,a.o.h||1.9];plugin.film=[film?1:0,ratio,(variant==='film-b'?3.2:0.6)+(a.o.phase||0)*0.45,0];}
      }
     }
     await Promise.race([scene.whenReadyAsync(),new Promise((_,reject)=>setTimeout(()=>reject(Error('Readiness timeout '+variant)),35000))]);
     // Warm actual one-pass material shaders before capturing.
     const draws=[],times=[];
     for(let i=0;i<5;i++){scene.resetCachedMaterial();scene.render();gl.finish();}
     await new Promise(r=>setTimeout(r,150));
     for(let i=0;i<5;i++){const d=window.__matDraws,t=performance.now();scene.resetCachedMaterial();scene.render();gl.finish();draws.push(window.__matDraws-d);times.push(performance.now()-t);}
     if(L.combat()!==stage.combat||L.pose()!==stage.pose||stage.bubbles.some(x=>x.a.o.shieldK!==x.k||x.b._shieldVisible!==x.visible||x.b.material.alpha!==x.alpha)||actors.some(a=>a.original.some(x=>x.m.material!==x.material||x.m.skeleton!==x.skeleton)))throw Error('Combat/pose/material drift '+variant);
     if(actors.some(a=>a.meshes.some(m=>m.isEnabled()&&m.subMeshes.some(sm=>!m.material.isReadyForSubMesh(m,sm)))))throw Error('Actor material not ready');
     const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight,pix=new Uint8Array(w*h*4);
     gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pix);
     if(gl.getError()!==gl.NO_ERROR)throw Error('WebGL readback error '+variant);
     const cv=document.createElement('canvas');cv.width=w;cv.height=h;const ctx=cv.getContext('2d'),im=ctx.createImageData(w,h);
     for(let y=0;y<h;y++)im.data.set(pix.subarray((h-1-y)*w*4,(h-y)*w*4),y*w*4);ctx.putImageData(im,0,0);
     const median=a=>a.slice().sort((x,y)=>x-y)[Math.floor(a.length/2)];
     return{png:cv.toDataURL('image/png'),phase,variant,draws:median(draws),softwareMedianMs:median(times),counts:L.counts(),width:w,height:h,
      target:L.target.o.def.id,realShield:L.target.o.shieldK,activeSpheres:stage.bubbles.filter(x=>x.b.isEnabled()).length,activePlugins:actors.reduce((n,a)=>n+a.plugins.filter(p=>p.params[0]>0||p.params[1]>0||p.art[1]>0).length,0),targetActivePlugins:L.target.plugins.filter(p=>p.params[0]>0||p.params[1]>0||p.art[1]>0).length,
      authored:actors.filter(a=>a.o.root._authored).map(a=>a.o.def.id),actors:actors.map(a=>({id:a.o.def.id,meshes:a.meshes.length,materials:a.materials.length,standard:a.materials.filter(m=>m instanceof B.StandardMaterial).length,pbr:a.materials.filter(m=>m instanceof B.PBRMaterial).length})),
      bake:!!sc.ground.material.lightmapTexture,renderer:engine.getGlInfo().renderer};
    },{phase,variant});
    const name=quality+'-'+label+'-'+phase+'-'+variant;
    fs.writeFileSync(path.join(out,name+'-canvas.png'),Buffer.from(row.png.split(',')[1],'base64'));delete row.png;
    await page.screenshot({path:path.join(out,name+'.jpg'),type:'jpeg',quality:90});
    measurements.push(row);console.log('SHIELD_LAB '+JSON.stringify(row));
   }
   try{
    for(const variant of ['baseline','edge','film-a','film-b','film-weak','film-zero','film-acquire-start','film-break-start','film-break-end','return'])await capture('idle',variant);
    await page.evaluate(()=>{
     const L=window.__shieldLab;L.reset(L.stage);
     const u=BT.B.units.find(x=>x.def.id==='paul'),o=L.sc.units[u.uid];
     if(!o.root._clipRest)throw Error('Actual Paul model required');
     BT.speed=1;BT.auto=false;BT.waiting=u;BT.B.active=u;BT.B.actor=u.uid;ensureCur(BT.B,u);
     const actualTarget=BT.cur;doAct(u,'basic',actualTarget);clearTimeout(BT.timer);
     if(!o.act||o.act.kind!=='melee')throw Error('Real melee pose missing');
     o.act.t0=performance.now()-unmapK(.54,o.act)*o.act.dur;
     L.sc._loop();
     if(!o.act||!o.act.fx)throw Error('Actual contact pose not reached');
     const hit=L.actors.find(a=>a.o.uid===actualTarget?.uid&&a.o.side==='B'&&a.o.shieldK>0);
     if(hit)L.target=hit;
     else if(!(L.target.o.shieldK>0))L.target=L.actors.find(a=>a.o.side==='B'&&a.o.shieldK>0);
     if(!L.target)throw Error('No remaining shield for contact visualization');
     L.stage=L.snap();
    });
    for(const variant of ['baseline','hit-expand','film-hit-start','film-hit-expand','film-hit-end','return'])await capture('attack',variant);
    for(const phase of ['idle','attack']){
     const rows=measurements.filter(m=>m.phase===phase),a=rows[0],z=rows.at(-1);
     assert.deepEqual(z.counts,a.counts,'resource restore '+phase);
     assert.equal(z.activeSpheres,a.activeSpheres,'sphere restore');
     for(const s of rows.slice(1,-1)){
      assert(s.activeSpheres===0&&s.activePlugins>0,'surface path missing '+s.variant);
      assert.equal(s.counts.meshes,a.counts.meshes,'surface added meshes');
      assert.equal(s.counts.textures,a.counts.textures,'surface added textures');
      assert.equal(s.counts.materials,a.counts.materials,'surface added materials');
      assert(s.draws<=a.draws*1.10,'surface draw growth '+s.variant);
     }
     if(phase==='idle'){
      for(const v of ['film-zero','film-break-end'])assert.equal(rows.find(m=>m.variant===v).targetActivePlugins,0,'target visual not cleared '+v);
      for(const v of ['edge','film-a','film-b','film-weak','film-acquire-start','film-break-start'])assert(rows.find(m=>m.variant===v).targetActivePlugins>0,'missing target state '+v);
     }
    }
    all.push({quality,label,measurements});fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(all,null,2));
   }finally{
    await page.evaluate(()=>{const L=window.__shieldLab;if(!L)return;try{L.reset(L.stage);}finally{if(L.own)L.host.start=L.start;else delete L.host.start;delete window.__shieldLab;L.host.start();}});
   }
  };
  for(const arena of ['canyon','giedi']){
  await close();
  await page.evaluate(arena=>{S.skipDlg=true;launch({mode:'camp',dlg:false,scene:arena,i:0,title:'Shield silhouette lab',desert:false,squad:['leto','paul','jessica','duncan','gurney'],enemy:['baron','feyd','rabban','piter','trooper'].map(id=>enemyProg(id,85,false))});clearTimeout(BT.timer);BT.auto=false;const u=BT.B.units.find(x=>x.def.id==='paul');BT.waiting=u;BT.B.active=u;BT.B.actor=u.uid;ensureCur(BT.B,u);renderBattle();},arena);
  await page.waitForFunction(()=>BT?.arena?.scene?.getFrameId()>0&&Object.values(BT.arena.units).filter(o=>['paul','jessica'].includes(o.def.id)).every(o=>o.root._clipRest&&o.root.getChildMeshes().filter(m=>m.skeleton).every(m=>(m.material.diffuseTexture||m.material.albedoTexture)?.isReady())),{timeout:30000});
  await page.evaluate(async()=>{await BT.arena.scene.whenReadyAsync();});
  await sleep(800);
  await runScene(arena);
  await page.evaluate(()=>{clearTimeout(BT.timer);leaveBattle();closeInfo(true);closeOverlay();});
  }
  assert.deepEqual(errors,[],'page errors');await page.close();
 }
 assert.equal(all.length,6);assert(all.every(x=>x.measurements.length===16));
}finally{await browser.close();await srv.close();}
