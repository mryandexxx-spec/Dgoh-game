// Isolated research only. Actual game scene; no persistent runtime source changes.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer-core';
import {serve} from '../lib/serve.mjs';
const html=path.resolve('dist/pwa/index.html'),out=path.resolve('dist/mat-01');
const save=JSON.parse(fs.readFileSync('tests/fixtures/saves/03-late.json','utf8'));
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const srv=await serve(path.dirname(html)); const all=[];
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
try{
 for(const quality of ['med','low']) for(const key of ['canyon','giedi']){
  const page=await browser.newPage(),errors=[];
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
   try{Object.defineProperty(navigator,'serviceWorker',{value:undefined});}catch{}
   let seed=12345;Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return(seed>>>0)/4294967296;};
   window.__matDraws=0;
   for(const C of [window.WebGLRenderingContext,window.WebGL2RenderingContext])if(C)for(const k of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']){
    const orig=C.prototype[k];if(typeof orig==='function')C.prototype[k]=function(...args){window.__matDraws++;return orig.apply(this,args);};
   }
  },save,quality);
  await page.goto(srv.url(path.basename(html)),{waitUntil:'load'});
  await page.waitForFunction(()=>{try{const p=start.writerLifecycle();return p.armed&&!p.blocked&&p.writer.status==='owned';}catch{return false;}},{timeout:30000});
  await page.evaluate(async()=>{await loadB3();});
  await sleep(3500);
  await page.evaluate(key=>{closeInfo(true);closeOverlay();S.skipDlg=true;launch({mode:'camp',dlg:false,scene:key,i:0,title:'Material lab',desert:false,squad:['leto','paul','jessica','duncan','gurney'],enemy:['baron','feyd','rabban','piter','trooper'].map(id=>enemyProg(id,85,false))});clearTimeout(BT.timer);BT.auto=false;const u=BT.B.units.find(x=>x.def.id==='paul');BT.waiting=u;BT.B.active=u;BT.B.actor=u.uid;ensureCur(BT.B,u);renderBattle();},key);
  await page.waitForFunction(key=>BT?.arena?.key===key&&BT.arena.scene.getFrameId()>0&&Object.values(BT.arena.units).filter(o=>['paul','jessica'].includes(o.def.id)).every(o=>o.root._clipRest&&o.root.getChildMeshes().filter(m=>m.skeleton).every(m=>(m.material.diffuseTexture||m.material.albedoTexture)?.isReady())),{timeout:45000},key);
  await page.evaluate(async()=>{await BT.arena.scene.whenReadyAsync();});
  await sleep(800);
  const original=await page.evaluate(({key,quality})=>{
   const sc=BT.arena,scene=sc.scene,engine=sc.engine,gl=engine._gl,host=curHost();
   if(!host?.running||!engine.getRenderingCanvas().isConnected||document.querySelector('.ui03-calendar-overlay'))throw Error('Missing unobscured real arena');
   if(Object.keys(sc.units).length!==10)throw Error('Expected 5v5');
   const color=key==='canyon'?'#a85a34':'#1a1212';
   const same=m=>m?.diffuseColor?.equalsWithEpsilon(B3.Color3.FromHexString(color),.0001);
   const props=scene.meshes.filter(m=>!m.parent&&!m.skeleton&&!m.isPickable&&same(m.material)&&(key==='canyon'?m.name==='rk':m.name==='bx'||m.metadata?.staticPropBatch?.kind==='towers'));
   if(!props.length)throw Error('No matching static props '+key);
   const materials=[...new Set(props.map(m=>m.material))];
   const targets=[{m:sc.ground.material,meshes:[sc.ground],name:key==='canyon'?'sand':'concrete',repeat:key==='canyon'?18:12},...materials.map(m=>({m,meshes:props.filter(x=>x.material===m),name:key==='canyon'?'rock':'metal',repeat:key==='canyon'?3:1}))];
   for(const t of targets){
    if(!(t.m instanceof B3.StandardMaterial))throw Error('Unexpected base class');
    if(t.meshes.some(m=>!m.isVerticesDataPresent(B3.VertexBuffer.UVKind)))throw Error('No UV');
    if(scene.meshes.some(m=>m.material===t.m&&!t.meshes.includes(m)))throw Error('Material used outside target');
    t.old={diffuse:t.m.diffuseTexture,bump:t.m.bumpTexture,normalX:t.m.invertNormalMapX,normalY:t.m.invertNormalMapY,lightmap:t.m.lightmapTexture,color:t.m.diffuseColor.clone()};
   }
   host.stop();
   const geom=()=>scene.meshes.map(m=>[m.uniqueId,m.getTotalVertices(),m.getTotalIndices()]);
   window.__matLab={sc,scene,engine,gl,host,targets,geom,baseGeom:JSON.stringify(geom()),loaded:[],formats:[]};
   return {quality,key,targets:targets.map(t=>({name:t.name,count:t.meshes.length,repeat:t.repeat,lightmap:!!t.old.lightmap})),bake:!!sc.ground.material.lightmapTexture};
  },{key,quality});
  const variants=[];
  for(const variant of ['baseline','textured','control-return']){
   const state=await page.evaluate(async({variant,quality})=>{
    const L=window.__matLab,{scene,gl,targets}=L;
    const restore=()=>{
     for(const t of targets){t.m.diffuseTexture=t.old.diffuse;t.m.bumpTexture=t.old.bump;t.m.invertNormalMapX=t.old.normalX;t.m.invertNormalMapY=t.old.normalY;t.m.diffuseColor.copyFrom(t.old.color);}
     for(const tex of L.loaded.splice(0))tex.dispose();
    };
    restore();
    if(variant==='textured'){
     const load=async(t,role)=>{
      const base='/mat-lab/mat01-'+t.name+'-'+role;
      const one=(ext)=>new Promise((resolve,reject)=>{
       let tx;let timer=setTimeout(()=>{tx?.dispose();reject(Error('timeout '+ext));},20000);
       tx=new B3.Texture(base+ext,scene,false,true,B3.Texture.TRILINEAR_SAMPLINGMODE,()=>{clearTimeout(timer);resolve(tx);},(m,e)=>{clearTimeout(timer);tx?.dispose();reject(Error(String(m||e)));});
      });
      let tx,format='ktx2';try{tx=await one('.ktx2');}catch(e){format='jpg';tx=await one('.jpg');}
      tx.uScale=tx.vScale=t.repeat;tx.wrapU=tx.wrapV=B3.Texture.WRAP_ADDRESSMODE;tx.anisotropicFilteringLevel=4;tx.gammaSpace=role==='alb';
      L.loaded.push(tx);L.formats.push({material:t.name,role,format});
      return tx;
     };
     for(const t of targets){
      t.m.diffuseTexture=await load(t,'alb');
      // Lift only the existing tower surface tint, not scene lights or ground vertex colors.
      if(t.name==='metal')t.m.diffuseColor.copyFrom(B3.Color3.FromHexString('#534541'));
      if(quality==='med'){t.m.bumpTexture=await load(t,'nrm');t.m.bumpTexture.level=t.name==='metal'?.40:.40;t.m.invertNormalMapX=false;t.m.invertNormalMapY=true;}
     }
    }
    await Promise.race([scene.whenReadyAsync(),new Promise((_,reject)=>setTimeout(()=>reject(Error('compile timeout')),40000))]);
    for(let i=0;i<4;i++){scene.render();gl.finish();}
    if(JSON.stringify(L.geom())!==L.baseGeom)throw Error('Geometry changed');
    if(targets.some(t=>t.m.lightmapTexture!==t.old.lightmap))throw Error('Lightmap changed');
    return {formats:L.formats.slice(),materials:targets.map(t=>({name:t.name,albedo:t.m.diffuseTexture?.name,normal:t.m.bumpTexture?.name||null,lightmap:!!t.m.lightmapTexture}))};
   },{variant,quality});
   const frame=await page.evaluate(()=>{
    const {scene,gl}=window.__matLab;scene.render();gl.finish();
    const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight,p=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,p);
    const c=document.createElement('canvas');c.width=w;c.height=h;const ctx=c.getContext('2d'),im=ctx.createImageData(w,h);
    for(let y=0;y<h;y++)im.data.set(p.subarray((h-1-y)*w*4,(h-y)*w*4),y*w*4);ctx.putImageData(im,0,0);
    return {png:c.toDataURL('image/png'),width:w,height:h};
   });
   const stem=path.join(out,quality+'-'+key+'-'+variant);
   fs.writeFileSync(stem+'-canvas.png',Buffer.from(frame.png.split(',')[1],'base64'));
   await page.evaluate(()=>{window.__matLab.scene.render();window.__matLab.gl.finish();});
   await page.screenshot({path:stem+'.jpg',type:'jpeg',quality:90});
   const metric=await page.evaluate(()=>{
    const {scene,gl,engine}=window.__matLab,times=[],draws=[];
    for(let i=0;i<12;i++){const d=window.__matDraws,t=performance.now();scene.render();gl.finish();times.push(performance.now()-t);draws.push(window.__matDraws-d);}
    const median=a=>a.slice().sort((x,y)=>x-y)[Math.floor(a.length/2)];
    const tex=scene.textures.map(t=>({name:t.name,w:t.getSize().width,h:t.getSize().height,ready:t.isReady()}));
    return {syncMedianMs:median(times),draws:median(draws),meshes:scene.meshes.length,vertices:scene.meshes.reduce((s,m)=>s+m.getTotalVertices(),0),indices:scene.meshes.reduce((s,m)=>s+m.getTotalIndices(),0),textures:tex.length,texturePixels:tex.reduce((s,t)=>s+t.w*t.h,0),cachedTextures:engine.getLoadedTexturesCache().length,renderTargets:scene.customRenderTargets.length,renderer:engine.getGlInfo().renderer};
   });
   variants.push({variant,state,metric,width:frame.width,height:frame.height});
  }
  const b=variants[0].metric,t=variants[1].metric,c=variants[2].metric;
  const entry={original,variants,drawDeltaPct:100*(t.draws/b.draws-1),controlDriftPct:100*(c.syncMedianMs/b.syncMedianMs-1),hold:t.draws>b.draws*1.1||t.renderTargets!==b.renderTargets||c.textures!==b.textures||c.cachedTextures!==b.cachedTextures||variants[1].state.formats.some(x=>x.format!=='ktx2')};
  all.push(entry);fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(all,null,2));console.log('MAT01_RESULT '+JSON.stringify(entry));
  await page.evaluate(()=>{window.__matLab.host.start();delete window.__matLab;});
  assert.deepEqual(errors,[],'page errors');await page.close();
 }
 assert.equal(all.length,4);
}finally{await browser.close();await srv.close();}
