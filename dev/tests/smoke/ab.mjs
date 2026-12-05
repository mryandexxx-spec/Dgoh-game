// A/B рендера (фаза 3b): одинаковые кадры двух сборок при виртуальных часах и попиксельное сравнение.
//   node tests/smoke/ab.mjs <A.html> <B.html> [--out dir] [--phone] [--gfx high,med] [--babylon path — только для старых сборок] [--chrome path]
// --gfx a,b — принудительный уровень графики (localStorage 'dune-gfx') для A и B; пусто — авто
// Часы: performance.now/Date.now идут только по команде tick(n) — по 1/60 с на реальный кадр, поэтому сцена в момент
// снимка определяется числом кадров, а не скоростью машины. Снимки: лагерь, окно героя, арена (бой заморожен
// до первого хода), портрет Baker. Печатает долю отличающихся пикселей (|Δ| > 8 в любом канале) и макс. Δ.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { serve } from '../lib/serve.mjs';

const require = createRequire(import.meta.url);
const puppeteer = require('puppeteer-core');
const HERE = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2), opt = (k, d = null) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const VAL = new Set(['--out', '--babylon', '--chrome', '--gfx', '--hero', '--width', '--height']);
const HERO = opt('--hero', 'paul'), ONLY_HERO = args.includes('--only-hero');
if (!/^[a-z0-9_]+$/.test(HERO)) throw new Error('Invalid hero ID');
const GFX = (opt('--gfx') || '').split(',');
const [A, B] = args.filter((a, i) => !a.startsWith('--') && !VAL.has(args[i - 1]));
const OUT = opt('--out', path.join(HERE, 'ab-out')), PHONE = args.includes('--phone');
const chrome = opt('--chrome') || process.env.CHROME_PATH || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(f => fs.existsSync(f));
const LATE = fs.readFileSync(path.join(HERE, '../fixtures/saves/03-late.json'), 'utf8');
const sleep = ms => new Promise(r => setTimeout(r, ms));
fs.mkdirSync(OUT, { recursive: true });

const browser = await puppeteer.launch({ executablePath: chrome, headless: true, args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--font-render-hinting=none'] });

async function shots(html, tag) {
  // --babylon нужен только старым сборкам (до фазы 4), где в HTML есть тег babylon.min.js; новые грузят чанк babylon3d.js сами
  const old = /babylon\.min\.js/.test(fs.readFileSync(html, 'utf8').slice(0, 300000)), babylon = old && (opt('--babylon') || [path.join(path.dirname(path.resolve(html)), 'babylon.min.js'), path.join(HERE, '../../../babylon.min.js')].find(f => fs.existsSync(f)));
  if (old && !babylon) throw new Error(`${html}: старая сборка — нужен --babylon <babylon.min.js>`);
  const page = await browser.newPage();
  await page.setViewport(PHONE ? { width: +opt('--width',844), height: +opt('--height',390), deviceScaleFactor: 1, isMobile: true, hasTouch: true, isLandscape: true } : { width: 960, height: 600, deviceScaleFactor: 1 });
  await page.setRequestInterception(true);
  page.on('request', r => { const u = r.url(); if (babylon && /babylon\.min\.js$/.test(u)) return r.respond({ status: 200, contentType: 'text/javascript', body: fs.readFileSync(babylon) }); if (/^(file|data|blob):|^http:\/\/127\.0\.0\.1:/.test(u)) return r.continue(); return r.abort(); });
  await page.evaluateOnNewDocument((save, gfx) => {
    let a = 12345; Math.random = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    try { localStorage.clear(); localStorage.setItem('dune-goh-v1', save); localStorage.setItem('dune-cine-off', 'true'); if (gfx) localStorage.setItem('dune-gfx', JSON.stringify({ p: gfx, auto: 0 })); } catch (e) {}
    try { navigator.serviceWorker && Object.defineProperty(navigator, 'serviceWorker', { value: undefined }); } catch (e) {}
    const C = window.__clock = { vt: 5000, pending: 0, last: -1 };
    performance.now = () => C.vt; const D0 = 1762074000000; Date.now = () => D0 + C.vt;
    const raf = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = cb => raf(t => { if (t !== C.last) { C.last = t; if (C.pending > 0) { C.pending--; C.vt += 1000 / 60; } } cb(C.vt); });
  }, LATE, GFX[tag === 'A' ? 0 : 1] || '');
  const srv = await serve(path.dirname(path.resolve(html)));   // фаза 5: HTTP вместо file:// — ассеты грузятся через fetch
  await page.goto(srv.url(path.basename(html)), { waitUntil: 'load' });
  await page.evaluate(async () => typeof loadB3 === 'function' && await loadB3()); await sleep(400);   // фаза 4: дождаться чанка и проявления 3D
  const run = c => page.evaluate(x => { (0, eval)(x); }, c);
  const tick = async n => { await page.evaluate(n => { window.__clock.pending += n; }, n); for (let k = 0; k < 600 && await page.evaluate(() => window.__clock.pending > 0); k++) await sleep(25); await sleep(1500); };
  const out = {};
  await sleep(2500); await run(`window.bakePortraits = () => {};`);
  await run(`closeInfo(true); closeOverlay(); view = 'lobby'; render();`); await tick(90);
  if (!ONLY_HERO) out.camp = await page.screenshot();
  await run(`openDetail(${JSON.stringify(HERO)});`); await tick(90);
  out.hero = await page.screenshot();
  if (ONLY_HERO) {
    fs.writeFileSync(path.join(OUT, `hero-${tag}${PHONE ? '-phone' : ''}.png`), out.hero);
    await page.close(); await srv.close(); return out;
  }
  await run(`closeInfo(true); closeOverlay(); view = 'lobby'; render();`); await tick(10);
  await run(`{ const i = 0, n = NODES[i]; S.skipDlg = true; launch({ mode: 'camp', dlg: false, scene: NODE_SCENES[i], i, title: nodeTitle(i), desert: n.desert, squad: campSquad(i).filter(id => sideOk(n.camp, id) && prog(id).stars), enemy: n.enemy.map(id => enemyProg(id, n.lvl, n.m === 9)) }); clearTimeout(BT.timer); }`);
  await tick(90);
  out.arena = await page.screenshot();
  await run(`leaveBattle(); closeInfo(true); closeOverlay(); view = 'lobby'; render();`); await tick(5);
  out.bake = await page.evaluate(async () => { const bk = new Baker(); const r = await bk.bake(CH.paul); bk.dispose(); const rd = b => new Promise(res => { const f = new FileReader(); f.onload = () => res(f.result); f.readAsDataURL(b); }); return r.full ? rd(r.full) : null; });
  out.bake = out.bake ? Buffer.from(out.bake.split(',')[1], 'base64') : null;
  for (const [k, v] of Object.entries(out)) if (v) fs.writeFileSync(path.join(OUT, `${k}-${tag}${PHONE ? '-phone' : ''}.png`), v);
  await page.close(); await srv.close();
  return out;
}
const a = await shots(A, 'A'), b = await shots(B, 'B');
// сравнение в странице: обе картинки → canvas → пиксели
const cmp = await browser.newPage();
for (const k of Object.keys(a)) {
  if (!a[k] || !b[k]) { console.log(k, 'нет снимка', !!a[k], !!b[k]); continue; }
  const r = await cmp.evaluate(async (x, y) => {
    const load = u => new Promise(res => { const i = new Image(); i.onload = () => res(i); i.src = u; });
    const [ia, ib] = await Promise.all([load(x), load(y)]); const w = ia.width, h = ia.height;
    if (w !== ib.width || h !== ib.height) return { size: [w, h, ib.width, ib.height] };
    const px = im => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.drawImage(im, 0, 0); return g.getImageData(0, 0, w, h); };
    const pa = px(ia).data, pb = px(ib).data, c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), d = g.createImageData(w, h);
    let n = 0, mx = 0; for (let i = 0; i < pa.length; i += 4) { const m = Math.max(Math.abs(pa[i] - pb[i]), Math.abs(pa[i + 1] - pb[i + 1]), Math.abs(pa[i + 2] - pb[i + 2]), Math.abs(pa[i + 3] - pb[i + 3])); if (m > mx) mx = m; if (m > 8) n++; d.data[i] = d.data[i + 1] = d.data[i + 2] = m > 8 ? 255 : m * 8; d.data[i + 3] = 255; }
    g.putImageData(d, 0, 0); return { frac: n / (w * h), max: mx, diff: c.toDataURL() };
  }, 'data:image/png;base64,' + a[k].toString('base64'), 'data:image/png;base64,' + b[k].toString('base64'));
  if (r.diff) fs.writeFileSync(path.join(OUT, `${k}-diff${PHONE ? '-phone' : ''}.png`), Buffer.from(r.diff.split(',')[1], 'base64'));
  console.log(`${k}: ${r.size ? 'размеры ' + r.size : `отличается ${(r.frac * 100).toFixed(3)}% пикселей, макс Δ ${r.max}`}`);
}
// GFX-ENGINE-04A: real static-prop A/B on the two affected arenas.
// Run only the existing same-profile phone arena A/B job, not general 3D CI.
// Keep the original camp, hero, arena and Baker comparisons above intact.
// 05B: use the actual mounted arena, pose hook, mesh buffers and fade scheduler.
// The stress burst is a controlled presentation test, not a balance simulation.
async function slashShots(page, tag, quality) {
  // A queued hostKick or renderBattle() can restart the real EngineHost
  // between CDP calls. Own the manual rendering window explicitly and
  // restore the instance method in finally; never modify production host code.
  await page.evaluate(()=>{
    const host=curHost();
    if(!host||!host.isCur(BT.arena))throw Error('Wrong host for controlled slash A/B');
    host.stop();
    window.__slashHostPause={host,start:host.start,own:Object.prototype.hasOwnProperty.call(host,'start')};
    host.start=()=>{};
  });
  try {
  const attack = await page.evaluate(async () => {
    const a=BT.arena, host=curHost();
    if(host!==window.__slashHostPause.host||host.running)throw Error('Expected stopped host for controlled slash A/B');
    const u=BT.B.units.find(x=>x.def.id==='paul'), o=a.units[u.uid];
    if(!o.root._clipRest)throw Error('Expected actual Paul model');
    BT.speed=1; BT.auto=false; BT.waiting=u; BT.B.active=u; BT.B.actor=u.uid;
    for(const v of BT.B.units){v.hp=v.maxHp=1e7;v.shield=v.maxShield=1e6;}
    ensureCur(BT.B,u); renderBattle(); doAct(u,'basic',BT.cur); clearTimeout(BT.timer);
    if(!o.act||o.act.kind!=='melee')throw Error('Paul basic did not enter the real melee pose');
    o.act.t0=performance.now()-unmapK(.54,o.act)*o.act.dur;
    a._loop();
    // A cold slash material may compile asynchronously. Draw its actual
    // pose once ready, without advancing the presentation fade scheduler.
    await a.scene.whenReadyAsync();
    if(host.running)throw Error('Host restarted during controlled attack');
    a.scene.render(); a.engine._gl.finish();
    const slash=(a.tr||[]).filter(t=>t.mesh.name==='sl');
    if(!o.act?.fx||!slash.length||slash.some(t=>t.mesh.isDisposed()||!t.mesh.isEnabled()))throw Error('Real pose did not emit slash');
    window.__slashSlots=slash.map(t=>t.mesh);
    return {emitted:slash.length,clip:o.root._clip,actor:o.def.id};
  });
  await page.screenshot({path:path.join(OUT,'slash-attack-'+tag+'-'+quality+'.jpg'),type:'jpeg',quality:90});
  const result=await page.evaluate(()=>{
    const a=BT.arena, s=a.scene, refs=window.__slashSlots;
    if(curHost()!==window.__slashHostPause.host||curHost().running)throw Error('Host restarted during controlled slash probe');
    const active=()=> (a.tr||[]).filter(t=>t.mesh.name==='sl');
    const expire=()=>{
      for(const t of active())t.t0=performance.now()-t.life-1;
      a._loop();
      if(active().length)throw Error('Slash fade failed to finish');
    };
    // Finish the controlled pose before exercising the primitive itself.
    const o=Object.values(a.units).find(o=>o.def.id==='paul');o.act=null;
    expire();
    const oldCounts={meshes:s.meshes.length,materials:s.materials.length};
    const p=V3(0,0,0), yaw=.71;
    function emit(aoe, y=yaw) {
      a.slashFX(p,y,aoe);
      const t=active().at(-1), m=t?.mesh;
      if(!m||m.isDisposed()||!m.isEnabled()||t.life!==230||m.material.alpha!==.9||m.isPickable||m.receiveShadows||m.rotationQuaternion||m.scaling.asArray().some(v=>v!==1))throw Error('Slash slot did not reset');
      if(Math.abs(m.rotation.y-y)>1e-8||Math.abs(m.position.x-(aoe?0:-Math.sin(y)*.8))>1e-8||Math.abs(m.position.z-(aoe?0:-Math.cos(y)*.8))>1e-8||m.position.y!==0)throw Error('Slash transform changed');
      refs.push(m);return t;
    }
    function geometry(t) {
      const m=t.mesh, mat=m.material;
      return {positions:Array.from(m.getVerticesData(B3.VertexBuffer.PositionKind)),indices:Array.from(m.getIndices()),
        normals:Array.from(m.getVerticesData(B3.VertexBuffer.NormalKind)),emissive:mat.emissiveColor.asArray(),
        alphaMode:mat.alphaMode,alpha:mat.alpha,receiveShadows:m.receiveShadows,backFaceCulling:mat.backFaceCulling};
    }
    const probe=[];
    for(let i=0;i<3;i++){
      const x=emit(false),y=emit(false,-yaw),z=emit(true);
      const live=[x.mesh,y.mesh,z.mesh];
      if(new Set(live).size!==3||new Set(live.map(m=>m.material)).size!==3)throw Error('Overlapping slashes shared active state');
      if(i===0){probe.push(geometry(x),geometry(z));}
      x.upd(x.mesh,.5);
      if(Math.abs(x.mesh.material.alpha-.45)>1e-8||x.mesh.scaling.asArray().some(v=>Math.abs(v-1.125)>1e-8)||y.mesh.material.alpha!==.9||z.mesh.material.alpha!==.9)throw Error('Independent fade changed');
      expire();
      if(live.some(m=>!m.isDisposed()&&m.isEnabled()))throw Error('Expired slash still draws');
    }
    const repeatDistinct=new Set(refs).size, pooled=refs.some(m=>m._fxk==='slashSingle');
    // Simulate a delayed frame with more overlapping hits than the idle cap:
    // no strike may be dropped, and the surplus must be disposed on expiry.
    const burst=[];
    for(let i=0;i<10;i++)burst.push(emit(false,i*.3).mesh);
    for(let i=0;i<3;i++)burst.push(emit(true,i*.3).mesh);
    if(new Set(burst).size!==13||new Set(burst.map(m=>m.material)).size!==13)throw Error('Burst lost or aliased an active slash');
    expire();
    const idleSingle=(a.fxp?.slashSingle||[]),idleArea=(a.fxp?.slashArea||[]);
    const alive=Array.from(new Set(refs)).filter(m=>!m.isDisposed());
    if(pooled){
      if(idleSingle.length!==8||idleArea.length!==2||alive.length!==10||alive.some(m=>m.isEnabled())||repeatDistinct>3)throw Error('Slash pool reuse or cap failed');
    }else if(alive.length!==0)throw Error('Baseline slash was not disposed');
    const counts={meshes:s.meshes.length,materials:s.materials.length};
    if(counts.meshes>oldCounts.meshes+10||counts.materials>oldCounts.materials+10)throw Error('Unexpected retained slash resources');
    return {pooled,repeatDistinct,idleSingle:idleSingle.length,idleArea:idleArea.length,retained:alive.length,probe,oldCounts,counts};
  });
  return {attack,...result};
  } finally {
    await page.evaluate(()=>{
      const pause=window.__slashHostPause;
      if(pause){
        if(pause.own)pause.host.start=pause.start;else delete pause.host.start;
        delete window.__slashHostPause;
      }
    });
  }
}

// ARENA-RENDER-FIX: retain grade checks and capture the actual shield
// representation on both the deployed baseline and the candidate.
async function captureArenaGrade(page,tag,quality,arena) {
  const name='grade-'+arena+'-'+tag+'-'+quality;
  await page.evaluate(arena=>{
    const a=BT.arena,host=curHost();
    if(!a||a.key!==arena||!host?.isCur(a)||BT.B.units.length!==10||document.querySelector('.ui03-calendar-overlay'))throw Error('Incorrect grade fixture');
    const actors=Object.values(a.units).filter(o=>!o.boss);
    const fields=actors.filter(o=>o.shieldField).map(o=>({o,s:o.shieldField.state,k:o.shieldK,params:[...o.shieldField.state.params],art:[...o.shieldField.state.art]}));
    const bubbles=actors.filter(o=>o.bubble).map(o=>({o,b:o.bubble,enabled:o.bubble.isEnabled(),alpha:o.bubble.material.alpha,k:o.shieldK,visible:o.bubble._shieldVisible}));
    const style=fields.length?'film':'bubble';
    if(style==='film'&&(fields.length!==actors.length||bubbles.length))throw Error('Missing actor field or legacy sphere');
    const shieldCount=()=>style==='film'?fields.filter(x=>x.s.ratio>0&&x.s.params[0]>0&&!x.o.dead).length:bubbles.filter(x=>x.b.isEnabled()&&x.b.material.alpha>0).length;
    if(shieldCount()<5)throw Error('Expected normal active shields');
    const state=()=>JSON.stringify(BT.B.units.map(u=>({uid:u.uid,hp:u.hp,shield:u.shield,dead:u.dead})));
    const camera=()=>JSON.stringify({p:a.camera.position.asArray(),r:a.camera.rotation.asArray(),fov:a.camera.fov,target:a.camera.getTarget().asArray()});
    const oldStart=host.start,own=Object.prototype.hasOwnProperty.call(host,'start');
    host.stop();host.start=()=>{};
    const restore=()=>{for(const x of bubbles)x.b.setEnabled(x.enabled);for(const x of fields){x.s.params.splice(0,4,...x.params);x.s.art.splice(0,4,...x.art);}};
    window.__arenaGrade={a,host,oldStart,own,bubbles,fields,style,shieldCount,restore,state,camera,combat:state(),view:camera()};
  },arena);
  try{
    const snap=await page.evaluate(async()=>{
      const L=window.__arenaGrade,{a,host}=L,s=a.scene,ip=s.imageProcessingConfiguration,hemi=s.lights.find(l=>l.name==='hemi');
      if(curHost()!==host||host.running||!ip||!hemi)throw Error('Lost controlled grade scene');
      await s.whenReadyAsync();
      s.resetCachedMaterial();s.render();a.engine._gl.finish();
      return {standard:ip.toneMappingType===B3.ImageProcessingConfiguration.TONEMAPPING_STANDARD,tone:ip.toneMappingEnabled,exposure:ip.exposure,contrast:ip.contrast,vignette:ip.vignetteEnabled,post:s.postProcessesEnabled,applyByPost:ip.applyByPostProcess,hemi:hemi.diffuse.asArray(),ground:hemi.groundColor.asArray(),intensity:hemi.intensity,baked:!!a.ground.material.lightmapTexture,shields:L.shieldCount(),shieldStyle:L.style,camera:JSON.parse(L.view)};
    });
    await page.screenshot({path:path.join(OUT,name+'.jpg'),type:'jpeg',quality:90});
    if(arena==='giedi'){
      await page.evaluate(()=>{
        const L=window.__arenaGrade;for(const x of L.bubbles)x.b.setEnabled(false);
        for(const x of L.fields){x.s.params[0]=x.s.params[1]=x.s.art[1]=0;}
        L.a.scene.resetCachedMaterial();L.a.scene.render();L.a.engine._gl.finish();
      });
      await page.screenshot({path:path.join(OUT,name+'-no-shield-diagnostic.jpg'),type:'jpeg',quality:90});
    }
    await page.evaluate(()=>{
      const L=window.__arenaGrade;L.restore();
      if(L.state()!==L.combat||L.camera()!==L.view||L.bubbles.some(x=>x.o.shieldK!==x.k||x.b._shieldVisible!==x.visible||x.b.material.alpha!==x.alpha)||L.fields.some(x=>x.o.shieldK!==x.k||x.s.params.some((v,i)=>v!==x.params[i])||x.s.art.some((v,i)=>v!==x.art[i])))throw Error('Grade capture changed battle state');
    });
    return snap;
  }finally{
    await page.evaluate(()=>{
      const L=window.__arenaGrade;if(!L)return;
      try{L.restore();}
      finally{if(L.own)L.host.start=L.oldStart;else delete L.host.start;delete window.__arenaGrade;L.host.start();}
    });
  }
}

// Real production bindings, real battle hit() event and observed state changes.
// Controlled test state is confined to this battle, immediately left afterward.
async function shieldLiveShots(page,quality) {
  const report=[];
  await page.evaluate(()=>{
    const a=BT.arena,B=BT.B,host=curHost(),att=B.units.find(u=>u.def.id==='paul'),target=B.units.find(u=>u.side==='B'&&u.def.id==='baron');
    if(!host?.isCur(a)||!att||!target||!a.units[target.uid]?.shieldField)throw Error('Missing actual film fixture');
    const o=a.units[target.uid],other=Object.values(a.units).find(v=>v!==o&&v.shieldField&&v.shieldK>0);
    if(!other)throw Error('Missing second shielded actor');
    host.stop();
    const start=host.start,own=Object.prototype.hasOwnProperty.call(host,'start');
    const origNow=performance.now,ownNow=Object.prototype.hasOwnProperty.call(performance,'now');
    let clock=origNow.call(performance);
    host.start=()=>{};performance.now=()=>clock;
    for(const v of Object.values(a.units))v.act=null;
    B.actor=null;B.events=[];B.shots=[];
    target.hp=target.maxHp=1e7;target.maxShield=1e6;target.eva=0;att.dmg=10000;
    delete target.fx.evaUp;delete target.fx.foresight;
    const sync=()=>{a.sync(B,new Set());B.events=[];};
    const advance=ms=>{clock+=ms;};
    sync();
    window.__shieldLive={a,B,host,start,own,origNow,ownNow,att,target,o,other,sync,advance};
  });
  async function capture(label,action){
    const row=await page.evaluate(async({label,action})=>{
      const L=window.__shieldLive,{a,B,target,o,other,att,sync,advance}=L;
      const s=o.shieldField.state,otherState=other.shieldField.state;
      const beforeOther=otherState.ratio;
      if(action==='acquire'){
        target.shield=0;sync();a._loop();
        if(s.params[0]||s.params[1]||s.art[1])throw Error('Phantom field after zero');
        target.shield=target.maxShield;sync();advance(80);
      }else if(action==='steady'){advance(400);}
      else if(action==='hit'){
        const old=target.shield;
        B.events=[];B.shots=[];hit(B,att,target,'fast',1);
        if(!B.events.some(e=>e.uid===target.uid&&e.kind==='shield')||!(target.shield>0&&target.shield<old))throw Error('Actual shield hit not observed');
        sync();advance(75);
      }else if(action==='wave'){advance(140);}
      else if(action==='weak'){advance(500);target.shield=target.maxShield*.15;sync();}
      else if(action==='break'){
        target.shield=1;sync();B.events=[];B.shots=[];hit(B,att,target,'fast',100);
        if(target.shield!==0||!B.events.some(e=>e.uid===target.uid&&e.kind==='shield'))throw Error('Actual shield depletion not observed');
        sync();advance(65);
      }else if(action==='restore'){target.shield=target.maxShield;sync();advance(80);}
      else if(action==='death'){target.alive=false;target.hp=0;sync();}
      else if(action==='revive'){target.alive=true;target.hp=target.maxHp;target.revivedNow=true;sync();advance(1700);}
      else if(action==='zero'){advance(500);target.shield=0;sync();}
      const hp=target.hp,shield=target.shield,cooldowns=JSON.stringify(target.cd);
      a._loop();await a.scene.whenReadyAsync();a.scene.resetCachedMaterial();a.scene.render();a.engine._gl.finish();
      if(target.hp!==hp||target.shield!==shield||JSON.stringify(target.cd)!==cooldowns||otherState.ratio!==beforeOther)throw Error('Shield rendering mutated gameplay or another actor');
      if(o.bubble||Object.values(a.units).some(v=>v.bubble))throw Error('Legacy bubble remains');
      if((a.tr||[]).some(t=>t.mesh._fxk==='shieldRipple'||t.mesh._fxk==='dome1.4'))throw Error('Legacy shield-only FX remains');
      if((action==='acquire'||action==='restore')&&!(s.params[0]>0&&s.art[1]>0&&s.params[3]===0&&s.hitAt===-Infinity))throw Error('Missing acquisition or stale contact');
      if((action==='hit'||action==='wave')&&!(s.params[1]>0&&s.params[0]>0))throw Error('Missing actual contact pulse');
      if(action==='break'&&!(s.params[0]===0&&s.params[3]===1&&s.art[1]>0))throw Error('Missing depletion pulse');
      if((action==='zero'||action==='death')&&(s.params[0]||s.params[1]||s.art[1]))throw Error('Field not cleared');
      if((action==='steady'||action==='weak'||action==='revive')&&!(s.params[0]>0))throw Error('Missing living field');
      for(const mesh of o.shieldField.meshes)if(mesh.isEnabled()&&mesh.subMeshes.some(sm=>!mesh.material.isReadyForSubMesh(mesh,sm)))throw Error('Actual film shader not ready');
      return {label,ratio:s.ratio,params:[...s.params],art:[...s.art],shield,hp,materials:new Set(o.shieldField.meshes.map(m=>m.material)).size};
    },{label,action});
    await page.screenshot({path:path.join(OUT,'shield-live-'+quality+'-'+label+'.jpg'),type:'jpeg',quality:90});report.push(row);
  }
  try{
    for(const state of ['acquire','steady','hit','wave','weak','break','restore','death','revive','zero'])await capture(state,state);
    await page.evaluate(()=>{
      const L=window.__shieldLive,{a,target,o}=L,field=o.shieldField,meshes=[...field.meshes];
      a.switchWave([target],[]);
      if(o.shieldField!==null||field.state.params[0]||field.state.params[1]||field.state.art[1]||meshes.some(m=>!m.isDisposed())||a.units[target.uid])throw Error('Old shield survived wave removal');
    });
    fs.writeFileSync(path.join(OUT,'shield-live-'+quality+'.json'),JSON.stringify(report,null,2));
    console.log('SHIELD_LIVE_RESULT '+JSON.stringify(report));
  }finally{
    await page.evaluate(()=>{
      const L=window.__shieldLive;if(!L)return;
      if(L.ownNow)performance.now=L.origNow;else delete performance.now;
      if(L.own)L.host.start=L.start;else delete L.host.start;
      delete window.__shieldLive;L.host.start();
    });
  }
}
function compareGrade(x,y,arena){
  assert(y.standard&&y.tone&&y.post&&y.applyByPost,'Arena must use active standard tone mapping '+arena);
  assert.equal(y.exposure,1.12,'Arena exposure changed '+arena);
  assert.equal(y.contrast,arena==='giedi'?1:1.12,'Arena contrast '+arena);
  assert.equal(y.vignette,arena!=='giedi','Arena vignette '+arena);
  assert.equal(y.intensity,x.intensity,'Changed fill intensity '+arena);
  assert.equal(y.baked,x.baked,'Changed bake path '+arena);
  assert.equal(y.shields,x.shields,'Changed active shield count '+arena);
  if(arena==='giedi'){
    for(let i=0;i<3;i++){assert(Math.abs(y.hemi[i]-[.8,.72,.68][i])<1e-6,'Giedi fill color');assert(Math.abs(y.ground[i]-[.32,.27,.25][i])<1e-6,'Giedi ground fill');}
  }else{
    assert.deepEqual(y.hemi,x.hemi,'Changed unrelated scene fill '+arena);
    assert.deepEqual(y.ground,x.ground,'Changed unrelated ground fill '+arena);
  }
  return {before:x,after:y};
}

async function staticPropsShots(html, tag, quality, gradeOnly=false) {
  const page = await browser.newPage(), errors = [];
  const srv = await serve(path.dirname(path.resolve(html)));
  page.on('pageerror', e => errors.push(e.message));
  try {
    await page.setViewport({ width: quality === 'low' ? 667 : 844, height: quality === 'low' ? 375 : 390,
      deviceScaleFactor: 3, isMobile: true, hasTouch: true, isLandscape: true });
    await page.setRequestInterception(true);
    page.on('request', r => /^(file|data|blob):|^http:\/\/127\.0\.0\.1:/.test(r.url()) ? r.continue() : r.abort());
    await page.evaluateOnNewDocument((save, gfx, gradeOnly) => {
      let a = 12345;
      Math.random = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
      const data = JSON.parse(save), now = new Date();
      const y = now.getFullYear(), m = String(now.getMonth()+1).padStart(2,'0'), d = String(now.getDate()).padStart(2,'0');
      data.login = {m:y+'-'+m,n:1,last:y+'-'+m+'-'+d};
      localStorage.setItem('dune-goh-v1', JSON.stringify(data));
      localStorage.setItem('dune-gfx', JSON.stringify({p:gfx,auto:0}));
      localStorage.setItem('dune-cine-off','true');
      if(!gradeOnly)window.__DGOH_PERF_NO_BAKE__ = true;
      try { Object.defineProperty(navigator,'serviceWorker',{value:undefined}); } catch {}
      window.__staticDraws = 0;
      for (const C of [window.WebGLRenderingContext, window.WebGL2RenderingContext]) if(C)
        for (const key of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']) {
          const fn = C.prototype[key]; if(typeof fn === 'function') C.prototype[key] = function(...args) { window.__staticDraws++; return fn.apply(this,args); };
        }
    }, LATE, quality, gradeOnly);
    await page.goto(srv.url(path.basename(html)), {waitUntil:'load'});
    await page.waitForFunction(()=>{try{const p=start.writerLifecycle();return p.armed&&!p.blocked&&p.writer.status==='owned';}catch{return false;}},{timeout:30000});
    await page.evaluate(async()=>{await loadB3();});
    await sleep(2500);
    const results = {};
    for (const arena of (gradeOnly?['giedi','canyon']:['giedi','arrakeen','canyon'])) {
      await page.evaluate(arena=>{
        if(arena==='canyon')delete window.__DGOH_PERF_NO_BAKE__;
        closeInfo(true);closeOverlay();S.skipDlg=true;
        launch({mode:'camp',dlg:false,scene:arena,i:0,title:'Static props A/B',desert:false,
          squad:['leto','paul','jessica','duncan','gurney'],enemy:['baron','feyd','rabban','piter','trooper'].map(id=>enemyProg(id,85,false))});
        clearTimeout(BT.timer);BT.auto=false;
        const u=BT.B.units.find(x=>x.def.id==='paul');BT.waiting=u;BT.B.active=u;BT.B.actor=u.uid;ensureCur(BT.B,u);renderBattle();
      },arena);
      await page.waitForFunction(()=>BT?.arena?.scene?.getFrameId()>0&&Object.values(BT.arena.units).filter(o=>['paul','jessica'].includes(o.def.id)).every(o=>o.root._clipRest&&o.root.getChildMeshes().filter(m=>m.skeleton).every(m=>(m.material.diffuseTexture||m.material.albedoTexture)?.isReady())),{timeout:30000});
      await page.evaluate(async()=>{await BT.arena.scene.whenReadyAsync();});
      await sleep(1000);
      const grade=await captureArenaGrade(page,tag,quality,arena);
      if(gradeOnly||arena==='canyon'){
        if(tag==='B'&&arena==='giedi'&&grade.shieldStyle==='film')await shieldLiveShots(page,quality);
        results[arena]={grade};
        await page.evaluate(()=>{clearTimeout(BT.timer);leaveBattle();closeInfo(true);closeOverlay();});
        continue;
      }
      const snap = await page.evaluate(arena=>{
        if(document.querySelector('.ui03-calendar-overlay'))throw Error('Calendar obscures static props A/B');
        const a=BT.arena, s=a.scene, host=curHost(), gl=s.getEngine()._gl;
        if(!host?.running || BT.B.units.length!==10 || a.key!==arena)throw Error('Wrong static props scene');
        host.stop();
        // Measure the exact same real materials and vertex streams. Original
        // boxes are non-parented bx behind z=-25; merged boxes have explicit provenance.
        const props=s.meshes.filter(m=>m.metadata?.staticPropBatch || (m.name==='bx'&&!m.parent&&m.position.z < -25&&m.getTotalIndices()===36));
        const grouped={}, casters=new Set(a.shadows?.getShadowMap()?.renderList||[]);
        let sourceBoxes=0,batches=0;
        for(const m of props){
          if(m.parent||m.skeleton||m.isPickable||!m.receiveShadows||casters.has(m))throw Error('Invalid static prop ownership');
          const mat=m.material, kind=mat.disableLighting?'window':'building';
          const batch=m.metadata?.staticPropBatch;
          if(batch&&(batch.kind!==(arena==='giedi'?'towers':'city')||batch.count<2||m.getTotalIndices()!==batch.count*36))throw Error('Invalid batch provenance');
          sourceBoxes+=batch?.count||1;if(batch)batches++;
          const g=grouped[kind] ||= {indices:0,vertices:0,material:JSON.stringify({class:mat.getClassName(),color:(mat.diffuseColor||mat.albedoColor)?.asArray(),emissive:mat.emissiveColor?.asArray(),alpha:mat.alpha,disableLighting:mat.disableLighting}),positions:[]};
          g.indices+=m.getTotalIndices();g.vertices+=m.getTotalVertices();
          const p=m.getVerticesData(B3.VertexBuffer.PositionKind), world=m.computeWorldMatrix(true);
          for(let i=0;i<p.length;i+=3){const v=B3.Vector3.TransformCoordinates(new B3.Vector3(p[i],p[i+1],p[i+2]),world);g.positions.push([Math.fround(v.x),Math.fround(v.y),Math.fround(v.z)]);}
        }
        for(const g of Object.values(grouped))g.positions.sort((a,b)=>a[0]-b[0]||a[1]-b[1]||a[2]-b[2]);
        for(let i=0;i<8;i++){s.render();gl.finish();}
        const draws=[];
        for(let i=0;i<12;i++){const before=window.__staticDraws;s.render();gl.finish();draws.push(window.__staticDraws-before);}
        draws.sort((a,b)=>a-b);
        return {sourceBoxes,batches,propMeshes:props.length,grouped,draws:draws[6],meshes:s.meshes.length,
          textures:s.textures.length,materials:s.materials.length,renderTargets:s.customRenderTargets.length,shadowCasters:casters.size,renderer:s.getEngine().getGlInfo().renderer};
      },arena);
      await page.screenshot({path:path.join(OUT,'static-'+arena+'-'+tag+'-'+quality+'.jpg'),type:'jpeg',quality:88});
      if(arena==='giedi')snap.slash=await slashShots(page,tag,quality);
      results[arena]={...snap,grade};
      if(tag==='B'&&arena==='giedi'&&grade.shieldStyle==='film')await shieldLiveShots(page,quality);
      await page.evaluate(()=>{
        curHost().start();clearTimeout(BT.timer);leaveBattle();closeInfo(true);closeOverlay();
        if(window.__slashSlots){
          if(window.__slashSlots.some(m=>!m.isDisposed()))throw Error('Slash mesh survived arena disposal');
          delete window.__slashSlots;
        }
      });
    }
    assert.deepEqual(errors,[],'Static props browser errors');
    return results;
  } finally { await page.close(); await srv.close(); }
}

async function compareStaticProps() {
  const quality=GFX[0];
  const a=await staticPropsShots(A,'A',quality), b=await staticPropsShots(B,'B',quality), summary={};
  const grades={};
  for(const arena of ['giedi','arrakeen','canyon'])grades[arena]=compareGrade(a[arena].grade,b[arena].grade,arena);
  if(Object.values(grades).some(({before})=>before.shieldStyle==='bubble'))assert(Object.values(grades).every(({after})=>after.shieldStyle==='film'),'Candidate shield film not installed');
  for(const arena of ['giedi','arrakeen']){
    const x=a[arena], y=b[arena];
    assert.equal(x.sourceBoxes,y.sourceBoxes,'Lost source box: '+arena);
    if(arena==='giedi')assert.equal(x.sourceBoxes,170,'Expected original Giedi towers/windows');
    assert(x.sourceBoxes>=46,'Expected real city geometry');
    for(const k of ['window','building']){
      const u=x.grouped[k],v=y.grouped[k];
      assert(u&&v,'Missing material group '+arena+' '+k);
      assert.equal(v.indices,u.indices);assert.equal(v.vertices,u.vertices);assert.equal(v.material,u.material);
      assert.equal(v.positions.length,u.positions.length);
      for(let i=0;i<u.positions.length;i++)for(let j=0;j<3;j++)
        assert(Math.abs(u.positions[i][j]-v.positions[i][j])<.0002,'World vertex changed '+arena+' '+k);
    }
    assert(y.batches>0,'Expected actual static batches: '+arena);
    // Initial migration must materially reduce scene cost. Future A/B runs
    // with an already batched baseline retain no-growth and geometry checks.
    if(!x.batches){assert(y.propMeshes<x.propMeshes*.65,'Insufficient box batching '+arena);
      if(arena==='giedi')assert(y.draws<=x.draws*.95,'Giedi draw reduction below 5%');}
    assert(y.draws<=x.draws*1.02,'Draw growth '+arena);
    for(const k of ['textures','materials','renderTargets','shadowCasters'])assert(y[k]<=x[k],'Resource growth '+arena+' '+k);
    if(arena==='giedi'){
      assert(x.slash&&y.slash,'Missing real melee A/B');
      assert.deepEqual(y.slash.probe,x.slash.probe,'Slash geometry/material changed');
      assert(y.slash.pooled,'Candidate did not use pooled slash');
      assert.equal(y.slash.attack.emitted,x.slash.attack.emitted,'Real attack slash count changed');
      if(!x.slash.pooled)assert(y.slash.repeatDistinct<x.slash.repeatDistinct*.5,'Insufficient repeated slash allocation reduction');
      const report=q=>{const {probe,...rest}=q;return rest;};
      const slash={before:report(x.slash),after:report(y.slash)};
      fs.writeFileSync(path.join(OUT,'slash-'+quality+'.json'),JSON.stringify(slash,null,2));
      console.log('SLASH_POOL_RESULT '+JSON.stringify(slash));
      delete x.slash;delete y.slash;
    }
    const compact=q=>({...q,grouped:Object.fromEntries(Object.entries(q.grouped).map(([k,v])=>[k,{indices:v.indices,vertices:v.vertices,material:v.material}]))});
    summary[arena]={before:compact(x),after:compact(y),drawDeltaPercent:100*(y.draws/x.draws-1)};
  }
  fs.writeFileSync(path.join(OUT,'static-props-'+quality+'.json'),JSON.stringify(summary,null,2));
  console.log('STATIC_PROPS_RESULT '+JSON.stringify(summary));
  fs.writeFileSync(path.join(OUT,'arena-grade-'+quality+'.json'),JSON.stringify(grades,null,2));
  console.log('ARENA_GRADE_RESULT '+JSON.stringify(grades));
  // Shared tone curve also affects HIGH. One existing MED job owns the
  // HIGH comparison only when the actual deployed grade changes.
  if(quality==='med'&&Object.values(grades).some(({before,after})=>before.shieldStyle!==after.shieldStyle||before.standard!==after.standard||before.contrast!==after.contrast||before.vignette!==after.vignette||JSON.stringify(before.hemi)!==JSON.stringify(after.hemi))){
    const ha=await staticPropsShots(A,'A','high',true),hb=await staticPropsShots(B,'B','high',true);
    const high=Object.fromEntries(['giedi','canyon'].map(key=>[key,compareGrade(ha[key].grade,hb[key].grade,key)]));
    fs.writeFileSync(path.join(OUT,'arena-grade-high.json'),JSON.stringify(high,null,2));
    console.log('ARENA_GRADE_HIGH_RESULT '+JSON.stringify(high));
  }
}

try {
  if(PHONE&&!ONLY_HERO&&GFX[0]===GFX[1]&&['med','low'].includes(GFX[0]))await compareStaticProps();
} finally { await browser.close(); }
