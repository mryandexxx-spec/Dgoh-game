// JESSICA-3D: native compiled WebGL, approved skin/cloth/weapon and real ability dispatch.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import puppeteer from 'puppeteer-core';
import {serve} from '../lib/serve.mjs';
export async function runJessicaAcceptance(input='dist/pwa/index.html',output='dist/jessica-3d',baseline=false){
 const html=path.resolve(input),out=path.resolve(output);fs.mkdirSync(out,{recursive:true});
 const save=fs.readFileSync('tests/fixtures/saves/03-late.json','utf8');
 const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
 const srv=await serve(path.dirname(html));const all=[];
 try{
  for(const [width,height,quality] of [[844,390,'med'],[667,375,'low']]){
   const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(/arena-loop|arena-pose|model jessica/.test(m.text()))errors.push(m.text());});
   await page.setViewport({width,height,deviceScaleFactor:1,isMobile:true,hasTouch:true,isLandscape:true});
   await page.evaluateOnNewDocument((save,p)=>{localStorage.setItem('dune-goh-v1',save);localStorage.setItem('dune-gfx',JSON.stringify({p,auto:0}));localStorage.setItem('dune-cine-off','true');window.__DGOH_PERF_NO_BAKE__=true;try{Object.defineProperty(navigator,'serviceWorker',{value:undefined});}catch{}},save,quality);
   await page.goto(srv.url(path.basename(html)),{waitUntil:'load'});
   await page.waitForFunction(()=>{try{const p=start.writerLifecycle();return p.armed&&!p.blocked&&p.writer.status==='owned';}catch{return false;}},{timeout:30000});
   await page.evaluate(async()=>{await loadB3();closeInfo(true);closeOverlay();openDetail('jessica');});
   await page.waitForFunction(()=>!!HERO_STAGE?.o?.root&&HERO_STAGE.o.def.id==='jessica',{timeout:30000});
   if(!baseline)await page.waitForFunction(()=>HERO_STAGE.o.root._clipRest&&HERO_STAGE.o.root.getChildMeshes().filter(m=>m.skeleton).every(m=>(m.material.diffuseTexture||m.material.albedoTexture)?.isReady()),{timeout:30000});
   await page.evaluate(async()=>{await HERO_STAGE.scene.whenReadyAsync();heroHold(true);HERO_STAGE.auto=false;HERO_STAGE.intro=0;HERO_STAGE.yaw=0;HERO_STAGE.tick(10000,1.3);HERO_STAGE.scene.render();});
   const snap=await page.evaluate(()=>{const s=HERO_STAGE,o=s.o;return{authored:!!o.root._authored,clip:o.root._clip,joints:Object.keys(o.root._clipRest||{}).length,parts:o.root.getChildMeshes().filter(m=>m.skeleton).map(m=>({name:m.name,vertices:m.getTotalVertices(),tris:m.getTotalIndices()/3})),meshes:s.scene.meshes.length,materials:s.scene.materials.length,skeletons:s.scene.skeletons.length,textures:s.scene.textures.length,draws:s.engine._drawCalls?.current,renderer:s.engine.getGlInfo().renderer};});
   if(!baseline){assert(snap.authored);assert.equal(snap.joints,37);assert.equal(snap.parts.length,3);assert.equal(snap.clip,'Showcase');}
   for(const [label,yaw] of [['front',0],['three-quarter',-.55],['back',Math.PI]]){
    await page.evaluate(y=>{HERO_STAGE.yaw=y;HERO_STAGE.tick(10000,1.3);HERO_STAGE.scene.render();},yaw);
    await page.screenshot({path:path.join(out,`hero-${width}-${quality}-${label}.png`)});
   }
   await page.evaluate(()=>{HERO_STAGE.yaw=0;HERO_STAGE.tick(10000,1.3);HERO_STAGE.scene.render();});
   const perf=await page.evaluate(()=>{const s=HERO_STAGE;for(let i=0;i<60;i++){s.tick(20000+i*16.667,i/60);s.scene.render();}const draw0=s.engine._drawCalls?.current||0;const times=[];for(let i=0;i<180;i++){const t=performance.now();s.tick(22000+i*16.667,i/60);s.scene.render();times.push(performance.now()-t);}times.sort((a,b)=>a-b);return{median:times[90],p95:times[171],drawsPerFrame:((s.engine._drawCalls?.current||0)-draw0)/180,meshes:s.scene.meshes.length,textures:s.scene.textures.length};});
   if(!baseline){
    // Real source motion frames, fixed camera. Includes every delivered clip;
    // sampled through the production poseModelClip, not a substitute renderer.
    const clips=await page.evaluate(()=>Object.fromEntries(Object.entries(HERO_STAGE.o.root._clips).map(([k,c])=>[k,c.duration])));
    for(const name of Object.keys(clips)){
     const frames=await page.evaluate(name=>{const s=HERO_STAGE,o=s.o,old=o.root._clipNames.Showcase,frames=[];o.root._clipNames.Showcase=name;o.root._lastClip=null;o.root._clipBlend=null;
      try{for(const u of [0,.25,.5,.75,.99]){o.act=null;o.dead=false;o.hitT=0;o.victoryT=0;o.dodgeT=0;o.phase=0;s.yaw=-.35;s.tick(30000+u*1000,u*o.root._clips[name].duration);o.root._clipBlend=null;poseHuman(s,o,30000+u*1000,u*o.root._clips[name].duration,1);s.scene.render();const gl=s.engine._gl,w=gl.drawingBufferWidth,h=gl.drawingBufferHeight,p=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,p);const c=document.createElement('canvas');c.width=w;c.height=h;const cx=c.getContext('2d'),im=cx.createImageData(w,h);for(let y=0;y<h;y++)im.data.set(p.subarray((h-1-y)*w*4,(h-y)*w*4),y*w*4);cx.putImageData(im,0,0);frames.push({u,png:c.toDataURL()});}}finally{o.root._clipNames.Showcase=old;}return frames;},name);
     for(const f of frames)fs.writeFileSync(path.join(out,`${width}-${name}-${f.u}.png`),Buffer.from(f.png.split(',')[1],'base64'));
    }
    if (process.env.JESSICA_VIDEO && width === 844) {
     await page.evaluate(() => {
      heroHold(false); const canvas=HERO_STAGE.scene.getEngine().getRenderingCanvas();
      const stream=canvas.captureStream(30); window.__jessicaVideo={stream,chunks:[]};
      const recorder=window.__jessicaVideo.recorder=new MediaRecorder(stream,{mimeType:'video/webm;codecs=vp8'});
      recorder.ondataavailable=e=>{if(e.data.size)window.__jessicaVideo.chunks.push(e.data);};recorder.start();
     });
     await new Promise(r=>setTimeout(r,4200));
     const video=await page.evaluate(()=>new Promise(resolve=>{const v=window.__jessicaVideo;v.recorder.onstop=()=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.readAsDataURL(new Blob(v.chunks,{type:'video/webm'}));v.stream.getTracks().forEach(t=>t.stop());};v.recorder.stop();}));
     fs.writeFileSync(path.join(out,'jessica-idle-runtime.webm'),Buffer.from(video.split(',')[1],'base64'));
    }
    // Source clips are also exercised via actual domain ability entry points.
    await page.evaluate(()=>{heroHold(false);closeOverlay();launch({mode:'camp',dlg:false,scene:'giedi',i:0,title:'Jessica acceptance',desert:false,squad:['leto','paul','jessica','duncan'],enemy:['trooper','feyd','rabban'].map(id=>enemyProg(id,85,false))});clearTimeout(BT.timer);BT.auto=false;for(const u of BT.B.units){u.maxHp=u.hp=1e7;u.maxShield=u.shield=1e6;}renderBattle();});
    await page.evaluate(async()=>{await BT.arena.scene.whenReadyAsync();});
    const actions=await page.evaluate(()=>{const result=[],a=BT.arena,u=BT.B.units.find(x=>x.def.id==='jessica'),o=a.units[u.uid];
     const events=BT.B.events,actor=BT.B.actor;a._actKey=actor?actor+':'+BT.B.log.length:null;
     for(const text of ['Уклон','Предвидение']){BT.B.events=[{uid:u.uid,kind:'miss',text}];o.dodgeT=0;a.sync(BT.B,new Set());if(!o.dodgeT)throw Error('Missing avoidance event '+text);}
     BT.B.events=[{uid:u.uid,kind:'miss',text:'Сопр.'}];o.dodgeT=0;a.sync(BT.B,new Set());if(o.dodgeT)throw Error('Resistance is not a dodge');BT.B.events=events;o.dodgeT=0;

     for(const speed of [1,2,4])for(const key of ['basic','special','ult']){
      BT.speed=speed;BT.auto=false;BT.waiting=u;BT.B.active=u;BT.B.actor=u.uid;u.cd={};ensureCur(BT.B,u);renderBattle();doAct(u,key,BT.cur);clearTimeout(BT.timer);
      const action=o.act;if(!action||action.ab!==o.def[key])throw Error('Real ability did not dispatch '+key);
      const oldVoice=a.voiceFX,oldSlash=a.slashFX;let voices=0,slashes=0,contact=null;a.voiceFX=(...args)=>{voices++;return oldVoice.apply(a,args);};a.slashFX=(...args)=>{slashes++;return oldSlash.apply(a,args);};
      for(const k of [.1,.45,.475,.8,1.01]){o.hitT=0;o.dodgeT=0;poseHuman(a,o,action.t0+k*action.dur,1.3,speed);a.scene.render();if(key==='basic'&&speed===1&&k===.475){const palm=o.R.hand.getAbsolutePosition().subtract(o.root.position),forward=B3.Vector3.Dot(palm,action.dir),side=Math.abs(B3.Vector3.Cross(palm,action.dir).y),reach=B3.Vector3.Distance(action.to,action.tg[0].base);if(forward<.55||forward>.72||side>.09||Math.abs(reach-.8)>.005)throw Error('Palm misses target '+JSON.stringify({forward,side,reach}));contact={forward,side,reach};const gl=a.engine._gl,w=gl.drawingBufferWidth,h=gl.drawingBufferHeight,p=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,p);const c=document.createElement('canvas');c.width=w;c.height=h;const cx=c.getContext('2d'),im=cx.createImageData(w,h);for(let y=0;y<h;y++)im.data.set(p.subarray((h-1-y)*w*4,(h-y)*w*4),y*w*4);cx.putImageData(im,0,0);window.__jessicaPalmContactPng=c.toDataURL();}if(!o.R.hand.rotationQuaternion.asArray().every(Number.isFinite))throw Error('Invalid hand pose');const want=k>1?'Idle':key==='basic'?(k<(action.f1||.34)?'Approach':k>(action.f2||.6)?'Return':'Attack'):key==='special'?'special':'ult';if(o.root._clip!==want)throw Error(key+' '+k+' clip '+o.root._clip+' expected '+want);}
      a.voiceFX=oldVoice;a.slashFX=oldSlash;if(slashes)throw Error('Palm must not emit a sword slash');if(voices!==(key==='basic'?0:1))throw Error('Wrong voice pulse count '+key);
      if(o.act)throw Error('Stuck action');result.push({speed,key,recovered:true,voices,slashes,...(contact?{contact}:{})});
     }
     for(const state of ['Hit','Dodge','Death','Victory']){o.act=null;o.hitT=0;o.dodgeT=0;o.dead=false;o.victoryT=0;const now=performance.now();if(state==='Death'){o.dead=true;o.deathT=now-500;}else if(state==='Victory')o.victoryT=now-500;else{o.hitT=now-100;if(state==='Dodge'){o.dodgeT=o.hitT;o.hitT=0;}}poseHuman(a,o,now,1.3,1);if(o.root._clip!==state)throw Error('Missing '+state);result.push({state,clip:o.root._clip});}
     o.dead=false;o.hitT=0;o.dodgeT=0;o.victoryT=0;poseHuman(a,o,performance.now(),1.3,1);return result;});
    await page.screenshot({path:path.join(out,`battle-${width}-${quality}.png`)});snap.actions=actions;const contact=await page.evaluate(()=>window.__jessicaPalmContactPng);if(contact)fs.writeFileSync(path.join(out,`palm-contact-${width}.png`),Buffer.from(contact.split(',')[1],'base64'));
    await page.evaluate(()=>{clearTimeout(BT.timer);leaveBattle();closeOverlay();view='squad';render();openSquadSel('camp',0);const a=sqArr();if(!a.includes('jessica')){a.splice(4);a.unshift('jessica');renderSquadSel();}});
    await page.waitForFunction(()=>SQUAD_ART_STAGE?.actors?.get('jessica')?.root?._clipRest&&SQUAD_ART_STAGE.scene.isReady(),{timeout:30000});
    assert.equal(await page.evaluate(()=>SQUAD_ART_STAGE.actors.get('jessica').root.getChildMeshes().filter(m=>m.skeleton).length),3);
    await page.screenshot({path:path.join(out,`squad-${width}-${quality}.png`)});
    await page.evaluate(()=>{set_SQ(null);closeOverlay();});
    // The real Baker and its persistent key must regenerate Jessica's roster face.
    const portraits=await page.evaluate(async()=>{const baker=new Baker();try{const p=await baker.bake(CH.jessica);if(!p.full||!p.face)throw Error('Missing actual Jessica portrait');const encode=async b=>Array.from(new Uint8Array(await b.arrayBuffer()));BAKED.jessica={full:URL.createObjectURL(p.full),face:URL.createObjectURL(p.face)};return{full:await encode(p.full),face:await encode(p.face),key:bakeKey('jessica'),url:assetUrl('models/jessica-meshy.dgm')};}finally{baker.dispose();}});
    assert(portraits.key.includes(portraits.url));
    fs.writeFileSync(path.join(out,`portrait-${width}.png`),Buffer.from(portraits.face));fs.writeFileSync(path.join(out,`figure-${width}.png`),Buffer.from(portraits.full));
    await page.evaluate(()=>{view='squad';render();bakeRefresh();});await page.screenshot({path:path.join(out,`roster-${width}-${quality}.png`)});
   }
   assert.deepEqual(errors,[]);all.push({width,height,quality,...snap,perf,errors});await page.close();
  }
  fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(all,null,2));console.log('PASS JESSICA-3D real compiled WebGL '+input);
 }finally{await browser.close();await srv.close();}
 return all;
}
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url)await runJessicaAcceptance(process.argv[2],process.argv[3],process.argv.includes('--baseline'));
