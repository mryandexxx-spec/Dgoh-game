// Isolated resolution and frame pacing research; no production changes.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer-core';
import {serve} from '../lib/serve.mjs';
const html=path.resolve(process.argv[2]||'dist/pwa/index.html'),out=path.resolve(process.argv[3]||'dist/gfx-engine-07-adaptive-r1');
fs.mkdirSync(out,{recursive:true});
const save=JSON.parse(fs.readFileSync('tests/fixtures/saves/03-late.json','utf8'));
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const srv=await serve(path.dirname(html)),all=[];
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
try{
 for(const [quality,width,height,fps] of [['med',844,390,60],['low',667,375,30]]){
  const page=await browser.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(/arena-loop|arena-pose/.test(m.text()))errors.push(m.text());});
  await page.setViewport({width,height,deviceScaleFactor:3,isMobile:true,hasTouch:true,isLandscape:true});
  await page.setRequestInterception(true);
  page.on('request',r=>/^(data|blob):|^http:\/\/127\.0\.0\.1:/.test(r.url())?r.continue():r.abort());
  await page.evaluateOnNewDocument((save,quality)=>{
   const n=new Date(),y=n.getFullYear(),m=String(n.getMonth()+1).padStart(2,'0'),d=String(n.getDate()).padStart(2,'0');
   save.login={m:y+'-'+m,n:1,last:y+'-'+m+'-'+d};
   localStorage.setItem('dune-goh-v1',JSON.stringify(save));
   localStorage.setItem('dune-gfx',JSON.stringify({p:quality,auto:0}));
   localStorage.setItem('dune-cine-off','true');
   try{Object.defineProperty(navigator,'serviceWorker',{value:undefined});}catch{}
   let seed=12345;Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return(seed>>>0)/4294967296;};
  },save,quality);
  await page.goto(srv.url(path.basename(html)),{waitUntil:'load'});
  await page.waitForFunction(()=>{try{const p=start.writerLifecycle();return p.armed&&!p.blocked&&p.writer.status==='owned';}catch{return false;}},{timeout:30000});
  await page.evaluate(async()=>{await loadB3();});
  await sleep(3500);
  await page.evaluate(()=>{
   closeInfo(true);closeOverlay();S.skipDlg=true;
   launch({mode:'camp',dlg:false,scene:'canyon',i:0,title:'Adaptive render lab',desert:false,squad:['leto','paul','jessica','duncan','gurney'],enemy:['baron','feyd','rabban','piter','trooper'].map(id=>enemyProg(id,85,false))});
   clearTimeout(BT.timer);BT.auto=false;
   const u=BT.B.units.find(x=>x.def.id==='paul');BT.waiting=u;BT.B.active=u;BT.B.actor=u.uid;ensureCur(BT.B,u);renderBattle();
  });
  await page.waitForFunction(()=>BT?.arena?.scene?.getFrameId()>0&&Object.values(BT.arena.units).filter(o=>['paul','leto','jessica','duncan'].includes(o.def.id)).every(o=>o.root._clipRest&&o.root.getChildMeshes().filter(m=>m.skeleton).every(m=>(m.material.diffuseTexture||m.material.albedoTexture)?.isReady())),{timeout:30000});
  await page.evaluate(async()=>{await BT.arena.scene.whenReadyAsync();});
  await sleep(800);
  const diagnostic=await page.evaluate(()=>{
   const real=curHost(),sc=BT.arena,engine=sc.engine,scene=sc.scene;
   if(!real?.isCur(sc)||Object.values(sc.units).length!==10)throw Error('wrong real arena');
   real.stop();const oldStart=real.start,own=Object.prototype.hasOwnProperty.call(real,'start');real.start=()=>{};
   const priorScaling=engine.getHardwareScalingLevel(),oldNow=Object.getOwnPropertyDescriptor(performance,'now');
   const prevFps=localStorage.getItem('dune-battle-fps');
   let clock=10000;
   const pacing=[];
   try{
    Object.defineProperty(performance,'now',{configurable:true,value:()=>clock});
    // Exercise the actual compiled EngineHost frame method without constructing
    // a second engine or scheduling a competing rAF loop. Synthetic time only.
    for(const hz of [30,60,90,120]){
     for(const target of [30,60]){
      clock=10000;setBattleFps(target);
      let rendered=0,mode='idle';
      const owner={isArena:true,mode:()=>mode,frame:()=>{rendered++;}},dom={isConnected:true},cv={parentNode:dom};
      const h=Object.create(Object.getPrototypeOf(real));
      Object.assign(h,{cur:{owner,host:dom},cv,modeN:{},lastT:0,lastR:0,rendPrev:true,disp:[],prevM:'',warmUntil:0,frames:0,drawN:0,draws:0,ring:{t:new Float64Array(128),iv:new Float32Array(128),ct:new Float32Array(128),n:0,i:0}});
      h.perfBegin(owner);let n=0,priorSkip=false,independent=[];
      for(let i=0;i<5*hz;i++){clock=10000+i*1000/hz;const before=rendered;h.frame();if(priorSkip&&i)independent.push(1000/hz);priorSkip=rendered===before;}
      mode='active';n=rendered;
      for(let i=5*hz;i<25*hz;i++){clock=10000+i*1000/hz;h.frame();}
      const report=h.perfEnd(owner),actual=(rendered-n)/20;
      pacing.push({hz,target,actual,oldDisp:h.dispMs(),idleIndependentSamples:independent.length,independentIdleMedian:independent.length?independent[0]:null,report});
     }
    }
   }finally{
    if(oldNow)Object.defineProperty(performance,'now',oldNow);else delete performance.now;
    if(prevFps===null)localStorage.removeItem('dune-battle-fps');else localStorage.setItem('dune-battle-fps',prevFps);
   }
   window.__scaleLab={real,sc,engine,scene,priorScaling,oldStart,own};
   return {pacing,renderer:engine.getGlInfo().renderer,initialScaling:priorScaling};
  });
  const result=await page.evaluate(async()=>{
   const L=window.__scaleLab,{real,sc,engine,scene,priorScaling}=L,gl=engine._gl;
   const req=(ok,msg)=>{if(!ok)throw Error(msg);};
   const snapshot=()=>({camera:[sc.camera.position.asArray(),sc.camera.getTarget().asArray(),sc.camera.fov],
    roots:Object.values(sc.units).map(o=>({id:o.def.id,p:o.root.position.asArray(),r:o.root.rotation.asArray()})),
    combat:BT.B.units.map(u=>({uid:u.uid,hp:u.hp,shield:u.shield,alive:u.alive,tm:u.tm})),
    meshes:scene.meshes.length,materials:scene.materials.length,skeletons:scene.skeletons.length,
    css:[sc.w,sc.h],owner:real.isCur(sc)});
   const project=()=>Object.values(sc.units).map(o=>sc.project(o.root.position));
   const res=()=>({textures:scene.textures.length,cache:engine.getLoadedTexturesCache().length,wrappers:engine._renderTargetWrapperCache?.length??null});
   const capture=()=>{const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight,pix=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pix);
    const c=document.createElement('canvas');c.width=w;c.height=h;const cx=c.getContext('2d'),im=cx.createImageData(w,h);
    for(let y=0;y<h;y++)im.data.set(pix.subarray((h-1-y)*w*4,(h-y)*w*4),y*w*4);cx.putImageData(im,0,0);
    const d=document.createElement('canvas');d.width=sc.w;d.height=sc.h;d.getContext('2d').drawImage(c,0,0,d.width,d.height);return d.toDataURL('image/jpeg',.92);};
   const original=Object.values(sc.units).flatMap(o=>o.root.getChildMeshes().map(m=>({m,material:m.material,skeleton:m.skeleton})));
   const rows=[],images={},old={},G={draws:0,passes:0,px:0,area:0,used:false};
   // Same GL counters as the existing perf baseline, attached only during lab.
   for(const name of ['viewport','bindFramebuffer','clear','drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']){
    const fn=gl[name];if(typeof fn!=='function')continue;
    old[name]={fn,own:Object.prototype.hasOwnProperty.call(gl,name)};
    gl[name]=function(...args){
     if(name==='viewport'){G.area=args[2]*args[3];G.used=false;}
     else if(name==='bindFramebuffer'||name==='clear')G.used=false;
     else{G.draws++;if(!G.used){G.passes++;G.px+=G.area;G.used=true;}}
     return fn.apply(this,args);
    };
   }
   let initial,initialProj,initialResources;
   try{
    for(const [index,factor] of [1,.9,.8,1,.8,1].entries()){
     const start=performance.now();
     engine.setHardwareScalingLevel(priorScaling/factor);engine.resize();
     scene.render();gl.finish();const resizeFrameMs=performance.now()-start;
     await scene.whenReadyAsync();
     for(let i=0;i<3;i++){scene.render();gl.finish();}
     if(index===0){initial=snapshot();initialProj=project();initialResources=res();}
     const stats=[];
     for(let i=0;i<8;i++){
      G.draws=G.passes=G.px=0;G.used=false;const t=performance.now();
      scene.render();gl.finish();stats.push({ms:performance.now()-t,draws:G.draws,passes:G.passes,px:G.px});
     }
     sc.placeHud();
     const current=snapshot(),proj=project(),drift=Math.max(...proj.map((p,i)=>Math.hypot(p[0]-initialProj[i][0],p[1]-initialProj[i][1])));
     req(JSON.stringify(initial)===JSON.stringify(current),'scene/game/ownership changed');
     req(drift<1,'projection drift '+drift);
     req(original.every(x=>x.m.material===x.material&&x.m.skeleton===x.skeleton),'actor resources changed');
     req(engine.getRenderWidth()>0&&engine.getRenderHeight()>0,'bad render size');
     const median=key=>stats.map(x=>x[key]).sort((a,b)=>a-b)[4];
     const row={index,factor,width:engine.getRenderWidth(),height:engine.getRenderHeight(),resizeFrameMs,projectionDrift:drift,resources:res(),medianMs:median('ms'),draws:median('draws'),passes:median('passes'),passPixels:median('px')};
     rows.push(row);images['scale-'+index+'-'+factor]=capture();
    }
    const baseline=rows[0],last=rows.at(-1);
    req(last.width===baseline.width&&last.height===baseline.height,'resolution not restored');
    for(const r of rows.filter(r=>r.factor<1))req(r.width*r.height<baseline.width*baseline.height,'no backbuffer reduction');
    return {rows,images,initialResources,finalResources:res(),initial};
   }finally{
    for(const [name,x]of Object.entries(old)){if(x.own)gl[name]=x.fn;else delete gl[name];}
    engine.setHardwareScalingLevel(priorScaling);engine.resize();
    if(L.own)real.start=L.oldStart;else delete real.start;real.start();
   }
  });
  for(const [label,img]of Object.entries(result.images))fs.writeFileSync(path.join(out,quality+'-'+width+'-'+label+'.jpg'),Buffer.from(img.split(',')[1],'base64'));
  delete result.images;
  assert.deepEqual(errors,[]);
  all.push({quality,width,height,fps,diagnostic,...result});
  console.log('ADAPTIVE_LAB '+JSON.stringify({quality,width,diagnostic,rows:result.rows,initialResources:result.initialResources,finalResources:result.finalResources}));
  await page.close();
 }
 fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(all,null,2));
 console.log('PASS isolated pacing traces and actual WebGL scaling / HUD projection, visual and performance selection pending');
}finally{await browser.close();await srv.close();}
