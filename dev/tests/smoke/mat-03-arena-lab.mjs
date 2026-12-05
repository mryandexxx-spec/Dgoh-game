// Research only: compiled v189, exact real scenes, no runtime source edit.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import puppeteer from 'puppeteer-core';
import {serve} from '../lib/serve.mjs';
const catalog=JSON.parse(fs.readFileSync('tests/smoke/mat-03-catalog.json','utf8'));
const html=path.resolve('dist/pwa/index.html'),out=path.resolve('dist/mat-03');
const save=JSON.parse(fs.readFileSync('tests/fixtures/saves/03-late.json','utf8'));
const baseTiles=process.argv.includes('--base-tiles'),quality=process.env.MAT03_PROFILE||'med';
assert.ok(['med','low','high'].includes(quality));fs.mkdirSync(out,{recursive:true});
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const srv=await serve(path.dirname(html));const all=[];
const only=process.env.MAT03_CASES?.split(',').filter(Boolean)||Object.keys(catalog.cases);
assert.ok(only.length&&new Set(only).size===only.length&&only.every(k=>Object.hasOwn(catalog.cases,k)),'Invalid case selection');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const width=quality==='med'?844:quality==='low'?667:960,height=quality==='med'?390:quality==='low'?375:600;
async function setup(p,errors){
 p.on('pageerror',e=>errors.push(e.message));
 await p.setViewport({width,height,deviceScaleFactor:3,isMobile:quality!=='high',hasTouch:quality!=='high',isLandscape:true});
 await p.emulateTimezone('Europe/Moscow');await p.setRequestInterception(true);
 p.on('request',r=>(/^(file|data|blob):|^http:\/\/127\.0\.0\.1:/.test(r.url())?r.continue():r.abort()).catch(()=>{}));
 await p.evaluateOnNewDocument((save,quality)=>{
  const now=new Date(),y=now.getFullYear(),m=String(now.getMonth()+1).padStart(2,'0'),d=String(now.getDate()).padStart(2,'0');
  save.login={m:y+'-'+m,n:1,last:y+'-'+m+'-'+d};
  localStorage.setItem('dune-goh-v1',JSON.stringify(save));localStorage.setItem('dune-gfx',JSON.stringify({p:quality,auto:0}));localStorage.setItem('dune-cine-off','true');
  try{Object.defineProperty(navigator,'serviceWorker',{value:undefined});}catch{}
  let seed=12345;Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return(seed>>>0)/4294967296;};
  window.__matStats={draws:0,passes:0,pixels:0,seg:false};
  for(const C of [window.WebGLRenderingContext,window.WebGL2RenderingContext])if(C){
   const pr=C.prototype,vp=pr.viewport,bf=pr.bindFramebuffer;
   pr.viewport=function(x,y,w,h){this.__matArea=w*h;window.__matStats.seg=false;return vp.call(this,x,y,w,h);};
   pr.bindFramebuffer=function(t,f){if(t!==0x8CA8)window.__matStats.seg=false;return bf.call(this,t,f);};
   for(const k of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']){
    const orig=pr[k];if(typeof orig==='function')pr[k]=function(...args){const s=window.__matStats;s.draws++;if(!s.seg){s.seg=true;s.passes++;s.pixels+=this.__matArea||0;}return orig.apply(this,args);};
   }
  }
 },save,quality);
 await p.goto(srv.url(path.basename(html)),{waitUntil:'load',timeout:60000});
 await p.waitForFunction(()=>{try{const s=start.writerLifecycle();return s.armed&&!s.blocked&&s.writer.status==='owned'&&!document.getElementById('splash')&&!document.querySelector('.ui03-calendar-overlay');}catch{return false;}},{timeout:35000});
}
const manifest=baseTiles?null:JSON.parse(fs.readFileSync('dist/pwa/mat-lab/manifest.json','utf8'));
if(manifest)for(const m of Object.values(manifest))for(const [file,x] of Object.entries(m.files)){
 const bytes=fs.readFileSync(path.join('dist/pwa/mat-lab',file));assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),x.sha256,file);assert.equal(bytes.length,x.bytes,file);
}
async function capture(p,stem){
 const frame=await p.evaluate(()=>{
  const {scene,gl}=window.__matLab;scene.render();gl.finish();
  const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight,p=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,p);
  const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d'),im=g.createImageData(w,h);
  for(let y=0;y<h;y++)im.data.set(p.subarray((h-y-1)*w*4,(h-y)*w*4),y*w*4);g.putImageData(im,0,0);
  return c.toDataURL('image/jpeg',.92).split(',')[1];
 });
 fs.writeFileSync(path.join(out,stem+'-canvas.jpg'),Buffer.from(frame,'base64'));
 await p.screenshot({path:path.join(out,stem+'.jpg'),type:'jpeg',quality:90});
}
// Cache identity is observed, not retained through an extra strong GPU reference.
async function cacheProof(p){
 return p.evaluate(()=>{
  const L=window.__matLab,{scene,engine}=L;
  L.ids ||= new WeakMap(); L.serial ||= 0;
  const id=t=>{if(!t)return null;if(!L.ids.has(t))L.ids.set(t,++L.serial);return L.ids.get(t);};
  const owners=new Map();
  for(const s of engine.scenes)for(const t of s.textures){
   const it=t.getInternalTexture?.();if(!it)continue;
   const k=id(it);if(!owners.has(k))owners.set(k,[]);
   owners.get(k).push({scene:s.uniqueId,name:t.name,texture:t.uniqueId,ready:t.isReady()});
  }
  return engine.getLoadedTexturesCache().map(t=>({id:id(t),url:t.url||'',source:t.source,width:t.width,height:t.height,ready:t.isReady,refs:t._references??null,owners:owners.get(id(t))||[]})).sort((a,b)=>a.id-b.id);
 });
}
async function metric(p){
 return p.evaluate(async()=>{
  const L=window.__matLab,{scene,gl,engine}=L;
  await Promise.race([scene.whenReadyAsync(),new Promise((_,reject)=>setTimeout(()=>reject(Error('shader readiness timeout')),40000))]);
  for(let i=0;i<4;i++){scene.render();gl.finish();}
  if(JSON.stringify(L.geom())!==L.baseGeom)throw Error('Geometry changed');
  if(L.targets.some(t=>t.m.lightmapTexture!==t.old.lightmap))throw Error('Lightmap changed');
  const samples=[];for(let i=0;i<12;i++){
   window.__matStats={draws:0,passes:0,pixels:0,seg:false};const t=performance.now();scene.render();gl.finish();samples.push({...window.__matStats,ms:performance.now()-t});
  }
  const mean=k=>samples.reduce((n,x)=>n+x[k],0)/samples.length,peak=k=>Math.max(...samples.map(s=>s[k]));
  const tex=scene.textures.map(t=>({name:t.name,w:t.getSize().width,h:t.getSize().height,ready:t.isReady()}));
  return {draws:mean('draws'),peakDraws:peak('draws'),passes:mean('passes'),peakPasses:peak('passes'),pixels:mean('pixels'),peakPixels:peak('pixels'),syncMedianMs:samples.map(s=>s.ms).sort((a,b)=>a-b)[6],samples,
   meshes:scene.meshes.length,vertices:scene.meshes.reduce((s,m)=>s+m.getTotalVertices(),0),indices:scene.meshes.reduce((s,m)=>s+m.getTotalIndices(),0),textures:tex.length,texturePixels:tex.reduce((s,t)=>s+t.w*t.h,0),cachedTextures:engine.getLoadedTexturesCache().length,renderTargets:scene.customRenderTargets.length,renderer:engine.getGlInfo().renderer};
 });
}
async function restore(p){
 await p.evaluate(()=>{
  const L=window.__matLab;
  for(const t of L.targets){t.m.diffuseTexture=t.old.diffuse;t.m.bumpTexture=t.old.bump;t.m.invertNormalMapX=t.old.normalX;t.m.invertNormalMapY=t.old.normalY;t.m.diffuseColor.copyFrom(t.old.color);}
  for(const tx of L.loaded.splice(0))tx.dispose();
 });
}
try{
 if(baseTiles){
  const c=await browser.createBrowserContext(),p=await c.newPage(),errors=[];
  try{await setup(p,errors);
   for(const kind of ['sand','salt','rock','tile']){
    const data=await p.evaluate(kind=>groundCanvas(kind).toDataURL('image/png').split(',')[1],kind);
    fs.writeFileSync(path.join(out,'base-'+kind+'.png'),Buffer.from(data,'base64'));
   }
   assert.deepEqual(errors,[]);
  }finally{await c.close();}
 }else{
  const failures=[];
  for(const key of only){
   const variants=catalog.cases[key];
   const row={key,quality,width,height,variants:[],errors:[]};all.push(row);
   const context=await browser.createBrowserContext(),p=await context.newPage(),errors=[];
   try{
    await setup(p,errors);assert.ok(await p.evaluate(async()=>await loadB3()),'WebGL unavailable');
    await p.evaluate(key=>{
     closeInfo(true);closeOverlay();S.skipDlg=true;
     launch({mode:'camp',dlg:false,scene:key,i:0,title:'Material batch',desert:false,squad:['leto','paul','jessica','duncan','gurney'],enemy:['baron','feyd','rabban','piter','trooper'].map(id=>enemyProg(id,85,false))});
     clearTimeout(BT.timer);BT.auto=false;const u=BT.B.units.find(x=>x.def.id==='paul');BT.waiting=u;BT.B.active=u;BT.B.actor=u.uid;ensureCur(BT.B,u);renderBattle();
    },key);
    await p.waitForFunction(key=>BT?.arena?.key===key&&BT.arena.scene.getFrameId()>0&&Object.keys(BT.arena.units).length===10&&Object.values(BT.arena.units).filter(o=>['paul','jessica'].includes(o.def.id)).every(o=>o.root._clipRest&&o.root.getChildMeshes().filter(m=>m.skeleton).every(m=>(m.material.diffuseTexture||m.material.albedoTexture)?.isReady())),{timeout:60000},key);
    row.targets=await p.evaluate(async({key,quality,variants})=>{
     const sc=BT.arena,scene=sc.scene,engine=sc.engine,gl=engine._gl,host=curHost();
     await (sc._arenaMaterialTask||Promise.resolve());
     if(key==='canyon'&&sc._arenaMaterialAttempts?.some(a=>a.format==='ktx2'&&a.result!=='ready'))throw Error('Published Canyon baseline KTX2 failed');
     await Promise.race([scene.whenReadyAsync(),new Promise((_,reject)=>setTimeout(()=>reject(Error('scene readiness timeout')),40000))]);
     if(!host?.running||!engine.getRenderingCanvas().isConnected||document.querySelector('#splash,.ui03-calendar-overlay')||gfx(sc.small).level!==quality)throw Error('Missing unobscured real arena/profile');
     const targets=[];
     for(const spec of [...new Map(Object.values(variants).flat().map(x=>[x.slot,x])).values()]){
      let meshes;
      if(spec.slot==='ground')meshes=[sc.ground];
      else{
       const color=spec.color==='env.sand2'?sc.env.sand2:spec.color==='mesa'?(sc.env.night?'#3a2c34':'#7a4434'):spec.color;
       const want=B3.Color3.FromHexString(color);
       meshes=scene.meshes.filter(m=>!m.skeleton&&!m.isPickable&&(!m.parent||spec.slot==='harvester')&&m.material?.diffuseColor?.equalsWithEpsilon(want,.0001)&&(spec.names.includes(m.name)||spec.names.includes('batch:'+m.metadata?.staticPropBatch?.kind)));
      }
      const count=meshes.reduce((n,m)=>n+(m.metadata?.staticPropBatch?.count||1),0);
      if(count!==spec.count)throw Error('Target count '+spec.slot+' '+count+' expected '+spec.count);
      const mats=[...new Set(meshes.map(m=>m.material))];if(mats.length!==1)throw Error('Material identity '+spec.slot);
      const m=mats[0];if(!(m instanceof B3.StandardMaterial)||meshes.some(x=>!x.isVerticesDataPresent(B3.VertexBuffer.UVKind))||scene.meshes.some(x=>x.material===m&&!meshes.includes(x)))throw Error('Unsafe binding '+spec.slot);
      targets.push({slot:spec.slot,m,meshes,old:{diffuse:m.diffuseTexture,bump:m.bumpTexture,normalX:m.invertNormalMapX,normalY:m.invertNormalMapY,lightmap:m.lightmapTexture,color:m.diffuseColor.clone()}});
     }
     host.stop();
     const geom=()=>scene.meshes.map(m=>[m.uniqueId,m.getTotalVertices(),m.getTotalIndices()]);
     window.__matLab={sc,scene,engine,gl,host,targets,geom,baseGeom:JSON.stringify(geom()),loaded:[]};
     return targets.map(t=>({slot:t.slot,count:t.meshes.length,lightmap:!!t.old.lightmap,color:t.old.color.toHexString(),originalRepeat:t.old.diffuse?.uScale||null}));
    },{key,quality,variants});
    const stem=quality+'-'+key;
    // First qualify a no-change control. Drain pending renderer allocations
    // and record all identities across complete shadow refresh periods.
    // A genuinely unstable baseline remains HOLD; no count tolerance.
    row.prewarm=[];
    let prior=null, stable=false;
    for(let i=0;i<4;i++){
     const m=await metric(p), cache=await cacheProof(p);
     row.prewarm.push({metric:m,cache});
     const signature=JSON.stringify(cache.map(x=>[x.id,x.ready,x.width,x.height]));
     if(prior===signature){stable=true;break;}
     prior=signature;
    }
    if(!stable)throw Error('Unstable untouched baseline cache');
    await capture(p,stem+'-baseline');
    row.baseline=await metric(p);row.baselineCache=await cacheProof(p);
    if(JSON.stringify(row.baselineCache.map(x=>[x.id,x.ready,x.width,x.height]))!==prior)throw Error('Baseline capture changed cache identities');
    for(const [label,specs] of Object.entries(variants)){
     const result={label,specs,attempts:[],hold:[]};row.variants.push(result);
     try{
      const absent=specs.filter(s=>!manifest[s.id]).map(s=>s.id);
      if(absent.length)throw Error('Unavailable candidates: '+absent.join(','));
      result.attempts=await p.evaluate(async({specs,quality})=>{
       const L=window.__matLab,{scene}=L,attempts=[],controller=new AbortController();
       const load=async(s,role)=>{
        const stem='/mat-lab/mat03-'+s.id+'-'+role,records=[];
        let tx=null;if(ktx2Cfg())tx=await arenaTextureAttempt(scene,stem+'.ktx2',true,role,s.repeat,controller.signal,records);
        if(!tx)tx=await arenaTextureAttempt(scene,stem+'.jpg',false,role,s.repeat,controller.signal,records);
        for(const record of records)attempts.push({...record,id:s.id,slot:s.slot});
        if(!tx)throw Error('Both formats failed '+s.id+'/'+role+' '+JSON.stringify(records));
        L.loaded.push(tx);return tx;
       };
       for(const s of specs){
        const t=L.targets.find(t=>t.slot===s.slot);
        t.m.diffuseTexture=await load(s,'alb');
        if(s.tint)t.m.diffuseColor.copyFrom(B3.Color3.FromHexString(s.tint));
        if(quality!=='low'&&s.normal>0){t.m.bumpTexture=await load(s,'nrm');t.m.bumpTexture.level=s.normal;t.m.invertNormalMapX=false;t.m.invertNormalMapY=true;}
       }
       return attempts;
      },{specs,quality});
      result.metric=await metric(p);result.candidateCache=await cacheProof(p);await capture(p,stem+'-'+label);
      const b=row.baseline,t=result.metric;
      for(const k of ['draws','peakDraws','passes','peakPasses','pixels','peakPixels','texturePixels'])if(t[k]>b[k]*1.10)result.hold.push(k);
      for(const k of ['meshes','vertices','indices','renderTargets'])if(t[k]!==b[k])result.hold.push(k);
      if(specs.some(s=>!result.attempts.some(a=>a.id===s.id&&a.slot===s.slot&&a.role==='alb'&&a.format==='ktx2'&&a.result==='ready')||(quality!=='low'&&s.normal>0&&!result.attempts.some(a=>a.id===s.id&&a.slot===s.slot&&a.role==='nrm'&&a.format==='ktx2'&&a.result==='ready'))))result.hold.push('KTX2');
     }catch(e){result.error=String(e?.message||e);result.hold.push('candidate-error');}
     finally{
      await restore(p);
      result.control=await metric(p);result.controlCache=await cacheProof(p);
      const old=new Map(row.baselineCache.map(x=>[x.id,x])),now=new Map(result.controlCache.map(x=>[x.id,x]));
      result.cacheDelta={lost:[...old.values()].filter(x=>!now.has(x.id)),added:[...now.values()].filter(x=>!old.has(x.id))};
      if(result.cacheDelta.lost.length||result.cacheDelta.added.length)result.hold.push('restore-cache-identities');
      for(const k of ['textures','cachedTextures','texturePixels','meshes','vertices','indices','renderTargets'])if(result.control[k]!==row.baseline[k])result.hold.push('restore-'+k);
      for(const k of ['draws','peakDraws','passes','peakPasses','pixels','peakPixels'])if(result.control[k]>row.baseline[k]*1.10)result.hold.push('control-'+k);
     }
     if(result.hold.length)row.errors.push(label+': '+result.hold.join(',')+(result.error?' '+result.error:''));
    }
    row.lifecycle=await p.evaluate(async()=>{
     const L=window.__matLab,owned=L.engine.getLoadedTexturesCache().filter(t=>String(t.url||'').includes('/mat-lab/'));
     L.host.start();delete window.__matLab;
     leaveBattle();closeInfo(true);closeOverlay();view='lobby';render();
     return {disposed:!L.sc.alive&&L.scene.isDisposed,remaining:L.engine.getLoadedTexturesCache().filter(t=>owned.includes(t)||String(t.url||'').includes('/mat-lab/')).length};
    });
    if(!row.lifecycle.disposed||row.lifecycle.remaining)row.errors.push('lifecycle');
    if(errors.length)row.errors.push(...errors.map(e=>'page: '+e));
   }catch(e){row.errors.push(String(e?.message||e));}
   finally{await context.close();fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(all,null,2));console.log('MAT03_RESULT '+JSON.stringify(row));}
   if(row.errors.length)failures.push(key+': '+row.errors.join('; '));
  }
  assert.equal(all.length,only.length);
  if(failures.length)throw Error(failures.join('\n'));
 }
}finally{await browser.close();await srv.close();}
