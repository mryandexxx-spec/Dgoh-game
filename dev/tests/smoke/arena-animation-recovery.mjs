// Full real-WebGL Muad Dib combat lifecycle; watch swallowed arena-loop warnings.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer-core';
import {serve} from '../lib/serve.mjs';
const html=path.resolve(process.argv[2]||'dist/pwa/index.html');
const out=path.resolve(process.argv[3]||'dist/arena-animation');fs.mkdirSync(out,{recursive:true});
const save=fs.readFileSync('tests/fixtures/saves/03-late.json','utf8');
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,
 args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const srv=await serve(path.dirname(html));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
try{
 for(const [width,height,p]of [[844,390,'med'],[667,375,'low']]){
  const page=await browser.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(/arena-loop|arena-pose|TypeError/.test(m.text()))errors.push(m.text());});
  await page.setViewport({width,height,deviceScaleFactor:1,isMobile:true,hasTouch:true,isLandscape:true});
  await page.setRequestInterception(true);
  page.on('request',r=>/^(data|blob):|^http:\/\/127\.0\.0\.1:/.test(r.url())?r.continue():r.abort());
  await page.evaluateOnNewDocument((save,p)=>{
   localStorage.setItem('dune-goh-v1',save);localStorage.setItem('dune-gfx',JSON.stringify({p,auto:0}));
   localStorage.setItem('dune-cine-off','true');
   try{Object.defineProperty(navigator,'serviceWorker',{value:undefined});}catch{}
  },save,p);
  await page.goto(srv.url(path.basename(html)),{waitUntil:'load'});
  // Document load and GPU readiness do not imply the async save writer owns
  // its lease. Do not read prog()/S until the mandatory boot gate completes.
  await page.waitForFunction(()=>{try{const p=start.writerLifecycle();return p.armed&&!p.blocked&&p.writer.status==='owned'&&!!S?.roster;}catch{return false;}},{timeout:30000});
  await page.evaluate(async()=>{
   await loadB3();
   for(let i=0;i<300&&!MODEL_DATA.muaddib;i++)await new Promise(r=>setTimeout(r,50));
   if(!MODEL_DATA.muaddib)throw Error('Authored Muad Dib not loaded');
   Object.assign(prog('muaddib'),{stars:7,lvl:85,gear:13});
   launch({mode:'camp',dlg:false,scene:'giedi',i:0,title:'Animation recovery',desert:false,
    squad:['muaddib','leto','paul','jessica','duncan'],enemy:['trooper','feyd','rabban','thufir','baron'].map(id=>enemyProg(id,85,false))});
   clearTimeout(BT.timer);BT.speed=4;
   const u=BT.B.units.find(u=>u.def.id==='muaddib');BT.waiting=u;BT.B.active=u;BT.B.actor=u.uid;ensureCur(BT.B,u);
   for(const u of BT.B.units){u.maxHp=u.hp=1e7;u.maxShield=u.shield=1e6;}
   renderBattle();
   if(!BT.arena.units[u.uid].root._clipRest)throw Error('Need real local-TRS authored model');
  });

  // GFX-ENGINE-07A: execute the compiled production scheduler under a
  // deterministic clock without a second Engine, rAF or fake game state.
  const pacing=await page.evaluate(()=>{
   const real=curHost(),priorGfx=readGfx().p,priorFps=localStorage.getItem('dune-battle-fps');
   const oldNow=Object.getOwnPropertyDescriptor(performance,'now');
   let clock=10000;
   const check=(ok,msg)=>{if(!ok)throw Error('adaptive pacing: '+msg);};
   const rows=[];
   function make(hz,target,mode='active'){
    clock=10000;setGfx('auto');setBattleFps(target);
    let rendered=0;const dom={isConnected:true},owner={isArena:true,mode:()=>mode,frame:()=>{rendered++;}};
    const h=Object.create(Object.getPrototypeOf(real));
    Object.assign(h,{cur:{owner,host:dom},cv:{parentNode:dom},modeN:{},lastR:0,frames:0,drawN:0,draws:0,ring:{t:new Float64Array(128),iv:new Float32Array(128),ct:new Float32Array(128),n:0,i:0}});
    h.resetPacing();h.perfBegin(owner);
    return {h,owner,hz,tick(ms=1000/hz){clock+=ms;const before=rendered;h.frame();check(rendered-before<=1,'multiple renders per tick');return rendered-before;},count:()=>rendered,setMode:x=>{mode=x;}};
   }
   function run(t,seconds){for(let i=0;i<seconds*t.hz;i++)t.tick();}
   try{
    Object.defineProperty(performance,'now',{configurable:true,value:()=>clock});
    for(const hz of [30,60,90,120])for(const target of [30,60]){
     const t=make(hz,target,'idle');run(t,5);t.setMode('active');
     const n=t.count();run(t,20);
     const fps=(t.count()-n)/20,report=t.h.perfEnd(t.owner);
     check(Math.abs(fps-Math.min(hz,target))<.2,'target cadence '+hz+'/'+target+' actual '+fps);
     check(report&&report.sec>=15,'missing active report');
     if(hz===30&&target===60)check(report.capped||report.uncertain,'30Hz cap mistaken for overload');
     else check(!report.capped&&!report.uncertain,'false cap '+hz+'/'+target);
     rows.push({hz,target,fps,report});
    }
    const overloaded=make(60,60);
    for(let i=0;i<600;i++)overloaded.tick(i%2?40:60);
    const bad=overloaded.h.perfEnd(overloaded.owner);
    check(bad&&bad.late>.15&&!bad.capped&&!bad.uncertain,'irregular slow frames not recognized');
    check(gfxReport(bad,true)===null&&gfxReport(bad,true)==='down','two-bad hysteresis');
    check(gfxStep(true)==='low','wrong effective low');
    check(gfxReport(bad,true)===null&&gfxReport(bad,true)===null&&gfxStep(true)==='low','explicit FPS phantom low30');
    const good={sec:20,late:0,p95:1.1};
    for(let i=0;i<5;i++)check(gfxReport(good,true)===null,'premature upgrade');
    check(gfxReport(good,true)==='up'&&gfxStep(true)==='med','six-good hysteresis');
    gfxReport(bad,true);check(readGfx().bad===1,'missing bad streak');
    setBattleFps(30);check(readGfx().bad===0&&readGfx().good===0,'FPS change did not reset streak');
    check(gfxReport({...bad,uncertain:true},true)===null&&readGfx().bad===0,'ambiguous report counted');
    setGfx('high');check(gfxReport(bad,true)===null&&gfxStep(true)==='high','manual profile overridden');
    setGfx('auto');gfxMemFallback(true);for(let i=0;i<7;i++)check(gfxReport(good,true)===null,'memory lock bypassed');
    check(readGfx().noUp&&gfxStep(true)==='low','memory fallback changed');
    const mix=make(60,60);run(mix,18);setBattleFps(30);run(mix,18);
    check(mix.h.perfEnd(mix.owner)===null,'mixed FPS contaminated report');
    const pref=make(60,60);run(pref,18);setGfx('med');setGfx('auto');run(pref,18);
    check(pref.h.perfEnd(pref.owner)===null,'changed profile contaminated report');
    const gap=make(120,60);run(gap,5);gap.tick(500);check(gap.tick(8.333)===0,'catch-up burst after long gap');
    const oldHidden=Object.getOwnPropertyDescriptor(document,'hidden');
    const hidden=make(60,60);run(hidden,5);const before=hidden.h.pa.n;
    try{Object.defineProperty(document,'hidden',{configurable:true,value:true});run(hidden,5);check(hidden.h.pa.n===before,'hidden frames counted');}
    finally{if(oldHidden)Object.defineProperty(document,'hidden',oldHidden);else delete document.hidden;}
    hidden.h.resetPacing();const n=hidden.h.pa.n;run(hidden,.5);check(hidden.h.pa.n===n,'wake warmup counted');
    return {rows,overload:bad,mixed:true,manual:true,hysteresis:true,memoryLock:true,wake:true};
   }finally{
    if(oldNow)Object.defineProperty(performance,'now',oldNow);else delete performance.now;
    if(priorFps===null)localStorage.removeItem('dune-battle-fps');else localStorage.setItem('dune-battle-fps',priorFps);
    setGfx(priorGfx);
   }
  });
  assert.equal(pacing.rows.length,8);
  fs.writeFileSync(path.join(out,'pacing-'+width+'.json'),JSON.stringify(pacing,null,2));
  console.log('PASS adaptive pacing '+width+' '+JSON.stringify(pacing));
  const samples=[];
  const check=async label=>{
   await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
   // Capture readiness and projection in one browser task. Auto combat can
   // change the label's line count between two separate protocol calls.
   const sample=await page.waitForFunction(()=>{
    const A=BT.arena;
    if(![...A.worldHud.rows.values()].every(r=>{const b=r.label.getBoundingClientRect();return Math.abs(Math.ceil(b.width)-r.w)<=1&&Math.abs(Math.ceil(b.height)-r.h)<=1;}))return false;
    const faults=[...ERR_T.keys()].filter(x=>x.startsWith('arena-loop|')||x.startsWith('arena-pose:'));
    const rects=[...document.querySelectorAll('.unit:not(.dead) .world-label')].map(el=>{const b=el.getBoundingClientRect();return{id:el.parentElement.dataset.uid,x:b.x,y:b.y,w:b.width,h:b.height};});
    const rows=[...A.worldHud.rows.values()].filter(r=>!r.dead).map(r=>({id:r.id,x:r.x,y:r.y,w:r.w,h:r.h}));
    return {frames:A.scene.getFrameId(),faults,rects,rows,flash:A.glLight?.intensity||0,
     authored:Object.values(A.units).find(o=>o.def.id==='muaddib').root._clip,
     sun:A.sun.intensity,ambient:A.scene.lights.find(l=>l.name==='hemi')?.intensity};
   },{timeout:15000,polling:'raf'});
   const d=await sample.jsonValue();await sample.dispose();
   assert.deepEqual(d.faults,[],label+' swallowed arena exception');
   for(const a of d.rects){
    const r=d.rows.find(r=>r.id===a.id);if(!r)continue;
    if(!(Math.abs(a.x-r.x)<1&&Math.abs(a.y-r.y)<1)){
     const detail=await page.evaluate(id=>{
      const A=BT.arena,row=A.worldHud.rows.get(id),el=row?.label,unit=el?.parentElement,field=document.getElementById('field');
      const cr=A.cv.getBoundingClientRect(),fr=field?.getBoundingClientRect(),ur=unit?.getBoundingClientRect(),lr=el?.getBoundingClientRect();
      return {id,bodyScroll:[scrollX,scrollY],cr:{x:cr.x,y:cr.y,w:cr.width,h:cr.height},fr:fr&&{x:fr.x,y:fr.y,w:fr.width,h:fr.height},
       ur:ur&&{x:ur.x,y:ur.y,w:ur.width,h:ur.height},lr:lr&&{x:lr.x,y:lr.y,w:lr.width,h:lr.height},
       fieldInset:A._hudInsets,origin:[A._hdx,A._hdy],dimensions:[A.w,A.h],
       unitInline:unit?.getAttribute('style'),labelInline:el?.getAttribute('style'),
       transform:el&&getComputedStyle(el).transform,row:row&&{x:row.x,y:row.y,w:row.w,h:row.h,ax:row.ax,ay:row.ay,dx:row.dx,dy:row.dy,seen:row.seen,dead:row.dead}};
     },a.id);
     console.error('ARENA_HUD_DRIFT_DIAG '+label+' '+JSON.stringify(detail));
    }
    assert.ok(Math.abs(a.x-r.x)<1&&Math.abs(a.y-r.y)<1,label+' HUD projection drift '+a.id);
   }
   samples.push({label,...d});return d;
  };
  await sleep(500);const initial=await check('initial');
  // Regression for issue #63: a 3D battle must never translate the DOM HUD
  // independently of its WebGL canvas when the legacy quake class fires.
  // The camera already implements the 3D shake. Keep the <1px HUD assertion.
  await page.evaluate(()=>document.querySelector('.battle.pkg9')?.classList.add('quake'));
  await sleep(130);
  const quakeName=await page.evaluate(()=>getComputedStyle(document.querySelector('.battle.pkg9 .bwrap')).animationName);
  assert.equal(quakeName,'none','3D quake cannot animate the HUD wrapper independently of the canvas');
  await check('3d-quake-isolation');
  await page.evaluate(()=>document.querySelector('.battle.pkg9')?.classList.remove('quake'));
  for(const speed of [1,4])for(let cycle=0;cycle<3;cycle++){
   await page.evaluate(speed=>{
    const u=BT.B.units.find(u=>u.def.id==='muaddib');BT.speed=speed;BT.auto=false;BT.waiting=u;BT.B.active=u;BT.B.actor=u.uid;
    ensureCur(BT.B,u);renderBattle();doAct(u,'basic',BT.cur);clearTimeout(BT.timer);
   },speed);
   await page.waitForFunction(()=>{const o=Object.values(BT.arena.units).find(o=>o.def.id==='muaddib');return !o.act&&o.root._clip==='Idle';},{timeout:25000});
   const d=await check('basic-idle-x'+speed+'-'+cycle);
   assert.ok(d.frames>initial.frames,'scene stopped rendering');
   await page.evaluate(()=>{const o=Object.values(BT.arena.units).find(o=>o.def.id==='muaddib');o.hitT=performance.now();});
   await sleep(450);await check('hit-idle');
  }
  // Flash cleanup and actual automated combat at x4 after repeated transitions.
  await page.evaluate(()=>{BT.arena.glT=performance.now();BT.auto=true;BT.speed=4;step();});
  const start=await check('auto-start');await sleep(8000);
  const auto=await check('auto-x4');assert.ok(auto.frames>start.frames+5,'auto froze');
  assert.equal(auto.sun,initial.sun);assert.equal(auto.ambient,initial.ambient);
  await page.evaluate(()=>{clearTimeout(BT.timer);BT.auto=false;});
  await sleep(1800);const end=await check('flash-expired');assert.equal(end.flash,0,'flash lighting stuck');
  await page.screenshot({path:path.join(out,`arena-${width}-${p}.png`)});
  assert.deepEqual(errors,[]);
  fs.writeFileSync(path.join(out,`result-${width}-${p}.json`),JSON.stringify({samples,errors},null,2));
  console.log('PASS real authored combat + auto x4 + animation/HUD/light recovery '+width+' '+p);

  // GFX-ENGINE-06A: actual resolver -> Arena.sync -> existing authored pose
  // path. Freeze only presentation for exact frame sampling, no fake action.
  await page.evaluate(()=>{
   clearTimeout(BT.timer);leaveBattle();closeInfo(true);closeOverlay();S.skipDlg=true;
   launch({mode:'camp',dlg:false,scene:'canyon',i:0,title:'Heading continuity',desert:false,
    squad:['leto','paul','jessica','duncan','gurney'],enemy:['baron','feyd','rabban','piter','trooper'].map(id=>enemyProg(id,85,false))});
   clearTimeout(BT.timer);BT.auto=false;
   for(const u of BT.B.units){u.maxHp=u.hp=1e7;u.maxShield=u.shield=0;}
   renderBattle();
  });
  await page.waitForFunction(()=>BT?.arena?.scene?.getFrameId()>0&&['leto','paul','jessica'].every(id=>Object.values(BT.arena.units).find(o=>o.def.id===id)?.root._clipRest),{timeout:30000});
  await page.evaluate(async()=>{await BT.arena.scene.whenReadyAsync();});
  const headings=await page.evaluate(()=>{
   const a=BT.arena,host=curHost();if(!host?.isCur(a))throw Error('wrong arena host');
   host.stop();const start=host.start,own=Object.prototype.hasOwnProperty.call(host,'start');host.start=()=>{};
   const yawDist=(x,y)=>Math.abs(Math.atan2(Math.sin(x-y),Math.cos(x-y)));
   const req=(ok,msg)=>{if(!ok)throw Error(msg);};
   const state=()=>JSON.stringify(BT.B.units.map(u=>({uid:u.uid,hp:u.hp,shield:u.shield,alive:u.alive,tm:u.tm})));
   const capture=()=>{const gl=a.engine._gl,w=gl.drawingBufferWidth,h=gl.drawingBufferHeight,pix=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pix);
    const c=document.createElement('canvas');c.width=w;c.height=h;const cx=c.getContext('2d'),im=cx.createImageData(w,h);
    for(let y=0;y<h;y++)im.data.set(pix.subarray((h-1-y)*w*4,(h-y)*w*4),y*w*4);cx.putImageData(im,0,0);return c.toDataURL('image/jpeg',.9);};
   const rows=[];
   try{
    for(const id of ['leto','paul','jessica'])for(const speed of [1,4]){
     const u=BT.B.units.find(x=>x.def.id===id),o=a.units[u.uid];
     req(o.root._clipRest,'missing actual rig '+id);
     BT.speed=speed;BT.auto=false;BT.waiting=u;BT.B.active=u;BT.B.actor=u.uid;u.cd={};
     const targets=ensureCur(BT.B,u).filter(x=>a.units[x.uid]);
     const angle=x=>{const d=a.units[x.uid].base.subtract(o.base);return yawDist(Math.atan2(d.x,d.z),o.face);};
     targets.sort((x,y)=>angle(y)-angle(x));req(targets.length&&angle(targets[0])>.15,'no off-axis legal target '+id);
     BT.cur=targets[0].uid;renderBattle();doAct(u,'basic',BT.cur);clearTimeout(BT.timer);
     const action=o.act;req(action&&action.ab===o.def.basic&&action.kind==='melee','real basic missing '+id);
     const {t0,dur}=action,f1=action.f1||.34,f2=action.f2||.6,face=Math.atan2(action.dir.x,action.dir.z),delta=yawDist(face,o.face);
     req(delta>.15,'resolved target not off-axis '+id);
     o.hitT=o.dodgeT=o.parryT=o.victoryT=0;
     const before=state(),oldSlash=a.slashFX;let slashes=0;
     a.slashFX=function(pos,yaw,aoe){req(yawDist(yaw,face)<1e-6,'slash direction changed');slashes++;return oldSlash.call(this,pos,yaw,aoe);};
     let prev=o.face,maxStep=0;const images={},marks={start:0,turnIn:f1*.25,contact:(f1+f2)*.5,turnOut:f2+(1-f2)*.75,arrival:1.00001};
     const times=new Set(Object.values(marks));const dt=1000/(innerWidth<700?30:60)/dur;
     for(let k=0;k<1;k+=dt)times.add(k);
     try{
      for(const k of [...times].sort((x,y)=>x-y)){
       poseHuman(a,o,t0+k*dur,(t0+k*dur)/1000,speed);
       const yaw=o.root.rotation.y,travel=k<f1?ease(k/f1):k>f2?1-ease((k-f2)/(1-f2)):1;
       const pos=B3.Vector3.Lerp(o.base,action.to,travel);
       req(B3.Vector3.Distance(pos,o.root.position)<1e-5,'root travel changed '+id);
       req(Number.isFinite(yaw)&&o.R.hand.rotationQuaternion.asArray().every(Number.isFinite),'invalid pose '+id);
       if(k>=f1&&k<=f2)req(yawDist(yaw,face)<1e-6,'strike heading changed '+id);
       if(k===0||k>=1)req(yawDist(yaw,o.face)<1e-6,'formation heading changed '+id);
       maxStep=Math.max(maxStep,yawDist(yaw,prev));prev=yaw;
       for(const [label,v] of Object.entries(marks))if(k===v){a.scene.render();a.engine._gl.finish();images[label]=capture();}
      }
      req(maxStep<delta*.85,'heading snap not reduced '+id+' x'+speed);
      req(!o.act&&o.root._clip==='Idle','action did not settle '+id);
      req(slashes===(id==='jessica'?0:1),'wrong slash count '+id);
      req(state()===before,'presentation modified battle state '+id);
      rows.push({id,speed,deltaDeg:delta*180/Math.PI,maxStepDeg:maxStep*180/Math.PI,slashes,images});
     }finally{a.slashFX=oldSlash;}
    }
    return rows;
   }finally{if(own)host.start=start;else delete host.start;host.start();clearTimeout(BT.timer);}
  });
  for(const row of headings){for(const [label,img] of Object.entries(row.images))fs.writeFileSync(path.join(out,'heading-'+width+'-'+row.id+'-x'+row.speed+'-'+label+'.jpg'),Buffer.from(img.split(',')[1],'base64'));delete row.images;}
  assert.equal(headings.length,6);
  fs.writeFileSync(path.join(out,'heading-'+width+'.json'),JSON.stringify(headings,null,2));
  console.log('PASS actual authored heading continuity '+width+' '+JSON.stringify(headings));
  await page.close();
 }
}finally{await browser.close();await srv.close();}

// The same registered animation gate owns the new Leto package.
await (await import('./arena-animation-leto.mjs')).runLetoAcceptance(html, path.join(out, 'leto'));

// Jessica uses this existing animation gate, without a new CI job.
await (await import('./arena-animation-jessica.mjs')).runJessicaAcceptance(html,path.join(out,'jessica'));

await (await import('./arena-animation-paul.mjs')).runPaulAcceptance(html,path.join(out,'paul'));
