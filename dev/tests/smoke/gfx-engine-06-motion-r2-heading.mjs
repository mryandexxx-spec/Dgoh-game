// Isolated research only. Controlled replay of the actual authored combat pose
// path on real 5v5 WebGL actors. No game resolver, reward or timing changes.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer-core';
import {serve} from '../lib/serve.mjs';
const html=path.resolve(process.argv[2]||'dist/pwa/index.html'),out=path.resolve(process.argv[3]||'dist/gfx-engine-06-motion-r2-heading');
fs.mkdirSync(out,{recursive:true});
const save=JSON.parse(fs.readFileSync('tests/fixtures/saves/03-late.json','utf8'));
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const srv=await serve(path.dirname(html)),all=[];
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const yawAngle=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)))*180/Math.PI;
const qAngle=(a,b)=>{const dot=a.reduce((s,x,i)=>s+x*b[i],0),na=Math.hypot(...a),nb=Math.hypot(...b);return 2*Math.acos(Math.min(1,Math.abs(dot)/(na*nb)))*180/Math.PI;};
const poseError=(a,b)=>{const v=a.map((x,i)=>qAngle(x,b[i]));return {max:Math.max(...v),rms:Math.sqrt(v.reduce((s,x)=>s+x*x,0)/v.length)};};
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
   launch({mode:'camp',dlg:false,scene:'canyon',i:0,title:'Motion heading lab',desert:false,squad:['leto','paul','jessica','duncan','gurney'],enemy:['baron','feyd','rabban','piter','trooper'].map(id=>enemyProg(id,85,false))});
   clearTimeout(BT.timer);BT.auto=false;
   const u=BT.B.units.find(x=>x.def.id==='paul');BT.waiting=u;BT.B.active=u;BT.B.actor=u.uid;ensureCur(BT.B,u);renderBattle();
  });
  await page.waitForFunction(()=>BT?.arena?.scene?.getFrameId()>0&&Object.values(BT.arena.units).filter(o=>['paul','leto','jessica','duncan'].includes(o.def.id)).every(o=>o.root._clipRest&&o.root.getChildMeshes().filter(m=>m.skeleton).every(m=>(m.material.diffuseTexture||m.material.albedoTexture)?.isReady())),{timeout:30000});
  await page.evaluate(async()=>{await BT.arena.scene.whenReadyAsync();});
  await sleep(800);
  const info=await page.evaluate(()=>{
   const sc=BT.arena,host=curHost(),scene=sc.scene,engine=sc.engine,actors=Object.values(sc.units);
   if(!host?.isCur(sc)||sc.key!=='canyon'||actors.length!==10)throw Error('wrong real arena');
   const wanted=['leto','paul','jessica','duncan'];
   for(const id of wanted)if(!actors.find(o=>o.def.id===id)?.root._clipRest)throw Error('authored model required: '+id);
   host.stop();const start=host.start,own=Object.prototype.hasOwnProperty.call(host,'start');host.start=()=>{};
   const combat=()=>JSON.stringify(BT.B.units.map(u=>({uid:u.uid,hp:u.hp,shield:u.shield,alive:u.alive,tm:u.tm})));
   const camera=()=>JSON.stringify([sc.camera.position.asArray(),sc.camera.getTarget().asArray(),sc.camera.fov]);
   const counts=()=>({meshes:scene.meshes.length,materials:scene.materials.length,textures:scene.textures.length,skeletons:scene.skeletons.length,rt:scene.customRenderTargets.length});
   const originals=actors.flatMap(o=>o.root.getChildMeshes().map(m=>({m,material:m.material,skeleton:m.skeleton})));
   const inventory=actors.filter(o=>wanted.includes(o.def.id)).map(o=>({id:o.def.id,joints:Object.keys(o.root._clipRest),clips:Object.fromEntries(Object.entries(o.root._clips).map(([k,c])=>[k,{duration:c.duration,tracks:c.tracks.length,channels:c.tracks.reduce((acc,t)=>{const key=t.path||'rotation';acc[key]=(acc[key]||0)+1;return acc;},{})}]))}));
   window.__motionLab={sc,host,start,own,scene,engine,actors,combat,camera,counts,originals,combat0:combat(),camera0:camera(),counts0:counts()};
   return {inventory,counts:counts(),renderer:engine.getGlInfo().renderer,bake:!!sc.ground.material.lightmapTexture};
  });
  const cases=[];
  try{
   for(const id of ['leto','paul','jessica'])for(const speed of [1,4]){
    const variants={};
    for(const variant of ['baseline','heading']){
     const result=await page.evaluate(({id,speed,fps,variant})=>{
      const L=window.__motionLab,{sc,scene,engine,actors}=L,gl=engine._gl;
      if(curHost()!==L.host||L.host.running)throw Error('host not isolated');
      const o=actors.find(x=>x.def.id===id);
      const yawTo=x=>{const d=x.base.subtract(o.base),y=Math.atan2(d.x,d.z)-o.face;return Math.abs(Math.atan2(Math.sin(y),Math.cos(y)));};
      const peer=actors.filter(x=>x.side==='B').sort((a,b)=>yawTo(b)-yawTo(a))[0];
      if(yawTo(peer)<.15)throw Error('fixture needs off-axis opponent '+id);
      const root=o.root,rest=root._clipRest,nodes=Object.values(rest);
      const reset=()=>{
       for(const {node,p,q,s} of nodes){node.position.copyFromFloats(...p);node.scaling.copyFromFloats(...s);if(!node.rotationQuaternion)throw Error('missing quaternion '+node.name);node.rotationQuaternion.copyFromFloats(...q);}
       root._clipBlend=null;root._lastClip=null;root._lastIdleSlot=null;root._paulIdle=null;
       Object.assign(o,{act:null,hitT:0,parryT:0,dodgeT:0,deathT:0,dead:false,rise:0,victoryT:0});
      };
      reset();globalThis.__gfxEngine06HeadingLab=variant;
      // Same travel and hit fractions as Arena3D.sync for these three authored basic strikes.
      // Controlled pose replay, deliberately not a gameplay event.
      if(o.def.basic.dt!=='blade')throw Error('expected blade/palm basic '+id+' '+o.def.basic.dt);
      const dir=peer.base.subtract(o.base);dir.y=0;dir.normalize();
      const to=peer.base.subtract(dir.scale(id==='jessica'?.8:.95));to.y=sc.heightAt(to.x,to.z);
      const base=o.anim.dur('basic')*1.5,D=Math.hypot(...to.subtract(o.base).asArray());
      const tr=Math.min(950,Math.max(350,D/7.5*1000)),aIn=Math.max(.34*base,tr),st=.26*base,aOut=Math.max(.4*base,tr*.9),total=aIn+st+aOut,dur=total/speed;
      const f1=aIn/total,f2=(aIn+st)/total,t0=100000;
      const action={key:'basic',ab:o.def.basic,kind:'melee',t0,dur,dir,to,f1,f2,fx:1};
      const stage={units:sc.units,slashFX(){throw Error('FX replay unexpectedly emitted');},castFX(){},voiceFX(){}};
      const contact=unmapK(o.anim.hit?.('basic')||.52,action)*dur;
      const marks={'before':-1000/fps,'start':0,'turn-in':dur*f1*.25,'strike-entry':dur*f1+1000/fps,'contact':contact,'strike-exit':dur*f2-1,'return-entry':dur*f2+1000/fps,'turn-out':dur*(f2+(1-f2)*.75),'arrival':dur,'settled':dur+400};
      const timeline=new Set([0,dur,dur+400,...Object.values(marks)]);
      for(let x=0;x<dur+400;x+=1000/fps)timeline.add(x);
      const offsets=[...timeline].sort((a,b)=>a-b);
      const p3=n=>{if(!n?.getAbsolutePosition)return null;n.computeWorldMatrix(true);return n.getAbsolutePosition().asArray();};
      const snap=()=>{const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight,pix=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pix);
       const cv=document.createElement('canvas');cv.width=w;cv.height=h;const cx=cv.getContext('2d'),im=cx.createImageData(w,h);
       for(let y=0;y<h;y++)im.data.set(pix.subarray((h-1-y)*w*4,(h-y)*w*4),y*w*4);cx.putImageData(im,0,0);return cv.toDataURL('image/jpeg',.92);};
      const frames=[],images={},times=[];
      try{
       for(let i=12;i>0;i--)poseHuman(stage,o,t0-i*1000/fps,(t0-i*1000/fps)/1000,speed);
       for(const x of offsets){
        if(x===0)o.act=action;
        const t=performance.now();poseHuman(stage,o,t0+x,(t0+x)/1000,speed);times.push(performance.now()-t);
        const q=nodes.map(r=>r.node.rotationQuaternion.asArray()),pos=nodes.map(r=>r.node.position.asArray());
        if(!q.flat().every(Number.isFinite)||!pos.flat().every(Number.isFinite))throw Error('nonfinite pose '+id);
        const label=Object.keys(marks).find(k=>marks[k]===x)||null;
        const row={x,label,clip:root._clip,source:root._lastClip,blend:root._clipBlend?{duration:root._clipBlend.duration,age:t0+x-root._clipBlend.start}:null,q,pos,root:root.position.asArray(),yaw:root.rotation.y,feet:[p3(o.LL?.ank),p3(o.LR?.ank)],weapon:p3(o.wpn)};
        if(label){scene.render();gl.finish();images[label]=snap();}
        frames.push(row);
       }
       if(o.act!==null||root._clip!=='Idle'||root.position.subtract(o.base).length()>.00001)throw Error('action did not settle');
       if(L.combat()!==L.combat0||L.camera()!==L.camera0||JSON.stringify(L.counts())!==JSON.stringify(L.counts0)||L.originals.some(x=>x.m.material!==x.material||x.m.skeleton!==x.skeleton))throw Error('combat/camera/resource drift');
       const ts=times.slice().sort((a,b)=>a-b);
       return {id,speed,fps,variant,dur,f1,f2,contact,enemy:peer.def.id,face:o.face,targetFace:Math.atan2(dir.x,dir.z),frames,images,poseMedianMs:ts[Math.floor(ts.length/2)],poseP95Ms:ts[Math.floor(ts.length*.95)]};
      }finally{delete globalThis.__gfxEngine06HeadingLab;reset();poseHuman(stage,o,t0-1000,(t0-1000)/1000,1);}
     },{id,speed,fps,variant});
     for(const [label,png] of Object.entries(result.images))fs.writeFileSync(path.join(out,[quality,id,speed,variant,label].join('-')+'.jpg'),Buffer.from(png.split(',')[1],'base64'));
     delete result.images;variants[variant]=result;
    }
    const a=variants.baseline,b=variants.heading;
    assert.equal(a.frames.length,b.frames.length);
    assert.equal(a.enemy,b.enemy);
    const summary={};
    for(const v of [a,b]){
     let maxYawStep=0,maxJointJump=0;const marks={};
     v.frames.forEach((f,i)=>{
      const original=a.frames[i];assert.equal(f.x,original.x);assert.equal(f.clip,original.clip);assert.equal(f.source,original.source);
      assert(Math.hypot(...f.root.map((x,j)=>x-original.root[j]))<.00001,'root path changed');
      assert(poseError(f.q,original.q).max<.001,'local joint rotations changed');
      assert.deepEqual(f.pos,original.pos,'local translations changed');
      if(f.x>=v.dur*v.f1&&f.x<=v.dur*v.f2)assert(yawAngle(f.yaw,v.targetFace)<.001,'contact heading changed');
      if(f.x>=v.dur||f.x<0)assert(yawAngle(f.yaw,v.face)<.001,'formation heading changed');
      if(i){const prev=v.frames[i-1];maxYawStep=Math.max(maxYawStep,yawAngle(f.yaw,prev.yaw));maxJointJump=Math.max(maxJointJump,poseError(f.q,prev.q).max);}
      if(f.label)marks[f.label]={yaw:f.yaw,clip:f.clip,feet:f.feet,weapon:f.weapon,root:f.root};
     });
     summary[v.variant]={maxYawStepDeg:maxYawStep,maxJointJumpDeg:maxJointJump,poseMedianMs:v.poseMedianMs,poseP95Ms:v.poseP95Ms,marks};
    }
    assert(summary.heading.maxYawStepDeg<summary.baseline.maxYawStepDeg*.85,'heading did not meaningfully reduce snap '+id+' '+quality+' x'+speed);
    const row={quality,id,speed,fps,enemy:a.enemy,face:a.face,targetFace:a.targetFace,dur:a.dur,f1:a.f1,f2:a.f2,contact:a.contact,summary};
    console.log('MOTION_LAB '+JSON.stringify(row));cases.push(row);
    fs.writeFileSync(path.join(out,[quality,id,speed].join('-')+'-tracks.json'),JSON.stringify(variants));
   }
  }finally{
   await page.evaluate(()=>{const L=window.__motionLab;if(!L)return;delete globalThis.__gfxEngine06HeadingLab;if(L.own)L.host.start=L.start;else delete L.host.start;delete window.__motionLab;L.host.start();clearTimeout(BT.timer);leaveBattle();closeInfo(true);closeOverlay();});
  }
  assert.deepEqual(errors,[],'browser errors');
  all.push({quality,width,height,fps,info,cases});fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(all,null,2));
  await page.close();
 }
 assert.equal(all.length,2);assert(all.every(x=>x.cases.length===6));
 console.log('PASS isolated heading A/B, reduced yaw step, identical local pose and strike heading; visual acceptance pending');
}finally{await browser.close();await srv.close();}
