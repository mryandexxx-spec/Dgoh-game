// RESEARCH ONLY — derived from current perf.mjs; do not merge. No game runtime changes.
// Замер цены кадра и VRAM (фаза 6, шаг 1): лагерь, окно героя, бой. SwiftShader — только относительные метрики.
//   node tests/smoke/perf.mjs <game.html> [--phone] [--dpr 3] [--low | --gfx high|med|low] [--out f.json]   (из dev/)
//   draws — draw calls за кадр; passes — проходы (сегменты framebuffer+viewport с отрисовкой); mpx — Σ площадей проходов, Мпикс/кадр;
//   VRAM — внутренние текстуры движка (RT с MSAA-буфером), depth-renderbuffer обёрток RT, backbuffer канваса.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const DEV = process.cwd();
const require = createRequire(path.join(DEV, 'package.json'));
const puppeteer = require('puppeteer-core');
const { serve } = await import(path.join(DEV, 'tests/lib/serve.mjs'));
const args = process.argv.slice(2), has = k => args.includes(k), opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const html = args.find(a => !a.startsWith('--') && a.endsWith('.html')), PHONE = has('--phone'), LOW = has('--low'), GFX = opt('--gfx', '');
const HERO = opt('--hero','paul');
const SHOTS = opt('--shots','');
if (SHOTS) fs.mkdirSync(SHOTS,{recursive:true});
const started = performance.now();
if (!/^[a-z0-9_]+$/.test(HERO)) throw new Error('Invalid hero ID');
const chrome = process.env.CHROME_PATH || ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find(f => fs.existsSync(f));
const LATE = fs.readFileSync(path.join(DEV, 'tests/fixtures/saves/03-late.json'), 'utf8');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: chrome, headless: true, args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--font-render-hinting=none'] });
const page = await browser.newPage(); page.on('console', m => { if (/bake|camp stage/.test(m.text())) console.log('console:', m.text()); }); const errors = []; page.on('pageerror', e => { errors.push(e.message); console.log('pageerror:', e.message); });
await page.setViewport(PHONE ? { width: +opt('--width',844), height: +opt('--height',390), deviceScaleFactor: +opt('--dpr', 1), isMobile: true, hasTouch: true, isLandscape: true } : { width: 960, height: 600, deviceScaleFactor: +opt('--dpr', 1) });
await page.setRequestInterception(true); page.on('request', r => /^(data|blob):|^http:\/\/127\.0\.0\.1:/.test(r.url()) ? r.continue() : r.abort());
await page.evaluateOnNewDocument((save, low, gfx) => {
  // Installed before app boot so the baker never creates transient portrait
  // MSAA targets during the camp baseline/candidate comparison.
  window.__DGOH_PERF_NO_BAKE__ = true;
  try { localStorage.clear(); localStorage.setItem('dune-goh-v1', save); localStorage.setItem('dune-cine-off', 'true'); if (low) localStorage.setItem('dune-gfx-low', 'true'); if (gfx) localStorage.setItem('dune-gfx', JSON.stringify({ p: gfx, auto: 0 })); } catch (e) {}
  try { Object.defineProperty(navigator, 'serviceWorker', { value: undefined }); } catch (e) {}
  // счётчики GL: draw calls, смены framebuffer, «пиксели проходов» = Σ площади вьюпорта по сегментам (fb, viewport) с ≥1 draw
  const G = window.__gl = { draws: 0, tris: 0, fbBinds: 0, passes: 0, px: 0, clears: 0, seg: null };
  for (const P of [window.WebGLRenderingContext, window.WebGL2RenderingContext]) if (P) {
    const pr = P.prototype, vp = pr.viewport, bf = pr.bindFramebuffer, cl = pr.clear;
    pr.viewport = function (x, y, w, h) { this.__vp = w * h; G.seg = null; return vp.call(this, x, y, w, h); };
    pr.bindFramebuffer = function (t, f) { if (t !== 0x8CA8) { G.fbBinds++; G.seg = null; G.fb = f; } return bf.call(this, t, f); };
    pr.clear = function (m) { G.clears++; return cl.call(this, m); };
    for (const n of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) { const f = pr[n]; if (!f) continue;
      pr[n] = function (...a) { G.draws++; if (!G.seg) { G.seg = { fb: G.fb, px: this.__vp || 0, n: 0 }; G.passes++; G.px += this.__vp || 0; if (G.rec) G.rec.push(G.seg); } G.seg.n++; return f.apply(this, a); }; }
  }
}, LATE, LOW, GFX);
const SRV = await serve(path.dirname(path.resolve(html)));
await page.goto(SRV.url(path.basename(html)), { waitUntil: 'load' });
// Benchmark mode is enabled before the game initializes (see injected flag).
// A late overwrite of bakePortraits() could not cancel the async task already
// scheduled by baker.js at startup and caused random +4 MB of portrait RT VRAM.
await page.evaluate(() => {
  if (!window.__DGOH_PERF_NO_BAKE__) throw Error('Portrait baker benchmark opt-out not installed');
  if (typeof bakePortraits !== 'function') throw Error('Portrait baker absent');
});
await page.waitForFunction(()=>{try{const p=start.writerLifecycle();return p.armed&&!p.blocked&&p.writer.status==='owned';}catch{return false;}},{timeout:30000});
await page.evaluate(async () => { await loadB3(); });
const bootMs = performance.now()-started;
const run = c => page.evaluate(c => { (0, eval)(c); }, c);
const LOBBY = `closeInfo(true); closeOverlay(); view = 'lobby'; render();`;
const BATTLE = `{ S.skipDlg = true; launch({ mode: 'camp', dlg: false, scene: 'canyon', i: 0, title: 'Render benchmark', desert: false, squad: ['leto','paul','jessica','duncan','gurney'], enemy: ['baron','feyd','rabban','piter','trooper'].map(id=>enemyProg(id,85,false)) }); clearTimeout(BT.timer); BT.auto=false; const u=BT.B.units.find(x=>x.def.id==='paul'); if(!u)throw Error('Missing Paul'); BT.waiting=u; BT.B.active=u; BT.B.actor=u.uid; ensureCur(BT.B,u); renderBattle(); }`;
const ready = async expr => {
  await page.waitForFunction(expr=>{try{const st=(0,eval)(expr);return !!st?.scene?.activeCamera&&st.scene.getFrameId()>0&&st.scene.getEngine().getRenderingCanvas().isConnected;}catch{return false;}},{timeout:30000},expr);
  await page.evaluate(async expr=>{const sc=(0,eval)(expr).scene;await Promise.race([sc.whenReadyAsync(),new Promise((_,reject)=>setTimeout(()=>reject(Error('Scene not ready: '+expr)),30000))]);},expr);
};
const shot = async name=>{if(SHOTS) await page.screenshot({path:path.join(SHOTS,name+'.jpg'),type:'jpeg',quality:85});};

// VRAM: внутренние текстуры движка с атрибуцией по владельцу; MSAA-renderbuffer'ы и depth — по обёрткам RT
const vram = (stageExpr) => page.evaluate(stageExpr => {
  const B = window.__B3 || window.BABYLON, E = B.EngineStore.Instances.find(e => !e.isDisposed);
  const CH = { 5: 4, 4: 3, 6: 1, 7: 2, 0: 1, 1: 1, 2: 2 };   // RGBA, RGB, RED, RG, ALPHA, LUMINANCE, LUM_ALPHA
  const BPC = { 0: 1, 1: 4, 2: 2, 13: 4, 14: 4 };            // UNSIGNED_BYTE, FLOAT, HALF_FLOAT, ...
  const own = new Map();
  const tag = (it, name) => { if (it && !own.has(it)) own.set(it, name); };
  for (const sc of E.scenes) {
    const sn = sc === (window.CAMP_STAGE && CAMP_STAGE.scene) ? 'camp' : sc === (window.HERO_STAGE && HERO_STAGE.scene) ? 'hero' : sc === (window.BT && BT.arena && BT.arena.scene) ? 'arena' : 'other';
    for (const pp of sc.postProcesses || []) { const d = pp._textures && pp._textures.data || []; for (const t of d) if (t) tag(t.texture || t, sn + '/pp:' + pp.name); }
    for (const c of sc.cameras) for (const pp of c._postProcesses || []) if (pp) { const d = pp._textures && pp._textures.data || []; for (const t of d) if (t) tag(t.texture || t, sn + '/pp:' + pp.name); }
    for (const t of sc.textures) { const it = t.getInternalTexture && t.getInternalTexture(); if (it) tag(it, sn + (t.renderList || t.isRenderTarget ? '/rt:' : '/tex:') + t.name); }
    for (const l of sc.lights) { const g = l.getShadowGenerator && l.getShadowGenerator(); const m = g && g.getShadowMap(); if (m) tag(m.getInternalTexture(), sn + '/shadow:' + l.name); }
    for (const l of sc.effectLayers || []) for (const t of l._textures || []) tag(t.getInternalTexture && t.getInternalTexture(), sn + '/glow:' + t.name);
    try { const gb = sc.geometryBufferRenderer; if (gb) { const mrt = gb.getGBuffer(); for (const t of mrt.textures) tag(t.getInternalTexture(), sn + '/gbuffer'); } } catch (e) {}
  }
  const rows = [];
  for (const t of E.getLoadedTexturesCache()) {
    const ch = CH[t.format] ?? 4, bpc = BPC[t.type] ?? 1, faces = t.isCube ? 6 : 1, mip = t.generateMipMaps ? 4 / 3 : 1;
    let bytes = t.width * t.height * ch * bpc * faces * mip;
    if (t._compression || /ktx2|basis/i.test(t.url || '') || t._isCompressed) bytes = t.width * t.height * (t.format === 0x9274 || /etc|pvrtc|bc1|dxt1/i.test(String(t.format)) ? .5 : 1) * mip;
    const isRT = t.source === 5 || t.source === 12 || t.source === 11 || t.source === 13 || t.isRenderTarget;
    if (t.samples > 1) bytes += t.width * t.height * ch * bpc * t.samples;                 // MSAA renderbuffer цвета
    rows.push({ o: own.get(t) || ('?' + (t.source) + ':' + (t.url ? t.url.slice(-30) : t.label || '')), w: t.width, h: t.height, f: t.format, ty: t.type, s: t.samples || 1, cube: !!t.isCube, rt: !!isRT, mb: bytes / 1048576 });
  }
  // depth/stencil renderbuffer'ы обёрток RT
  let depth = 0; for (const w of E._renderTargetWrapperCache || []) { if (w._depthStencilBuffer || w._generateDepthBuffer) { const s = w.samples || 1; depth += w.width * w.height * 4 * (w.isCube ? 6 : 1) * s; } }
  const cv = E.getRenderingCanvas(); const back = cv.width * cv.height * (4 + 4) * 2;   // back+front RGBA8 + depth24s8 (без MSAA, antialias:false)
  return { rows, depthMB: depth / 1048576, canvas: [cv.width, cv.height, E.getHardwareScalingLevel()], backbufMB: back / 1048576 };
}, stageExpr);

// цена кадра: средние за N отрисованных кадров текущей сцены
const cost = (stageExpr, ms = 4000) => page.evaluate(async (stageExpr, ms) => {
  const st = (0, eval)(stageExpr), sc = st.scene, G = window.__gl;
  const f0 = sc.getFrameId(), g0 = { ...G }, t0=performance.now(), seen=new Map(), modes={};
  while(performance.now()-t0<ms){
    await new Promise(r=>setTimeout(r,100));
    const h=curHost(); if(!h?.ring) throw Error('Missing EngineHost frame ring');
    modes[h.mode]=(modes[h.mode]||0)+1;
    const R=h.ring; for(let j=0;j<R.n;j++){const i=(R.i-1-j+128)%128;if(R.t[i]<t0)break;if(R.iv[i]>0)seen.set(R.t[i],{iv:R.iv[i],cpu:R.ct[i]});}
  }
  const elapsed=performance.now()-t0,n=sc.getFrameId()-f0;if(!n||!seen.size)throw Error('No measured rendered frames: '+stageExpr);
  const d=k=>(G[k]-g0[k])/n, values=[...seen.values()], quant=(key,p)=>{const a=values.map(x=>x[key]).sort((a,b)=>a-b);return a[Math.min(a.length-1,Math.floor(a.length*p))];};
  const timing={elapsedMs:elapsed,samples:values.length,medianIntervalMs:quant('iv',.5),p95IntervalMs:quant('iv',.95),medianCpuWallMs:quant('cpu',.5),p95CpuWallMs:quant('cpu',.95),modePolls:modes};
  const totals={draws:+d('draws').toFixed(0),passes:+d('passes').toFixed(1),fbBinds:+d('fbBinds').toFixed(1),mpx:+(d('px')/1e6).toFixed(2)};
  // один кадр: проходы по framebuffer'ам с именами обёрток RT
  const E = sc.getEngine(), nm = new Map(); for (const w of E._renderTargetWrapperCache || []) { const t = w.texture; nm.set(w._framebuffer, (w.label || (t && t.label) || '') + ' ' + w.width + 'x' + w.height); nm.set(w._MSAAFramebuffer, 'MSAA ' + (w.label || (t && t.label) || '') + ' ' + w.width + 'x' + w.height); }
  for (const pp of sc.postProcesses.concat(sc.activeCamera._postProcesses || [])) if (pp) for (const w of (pp._textures && pp._textures.data) || []) if (w) { nm.set(w._framebuffer, 'pp:' + pp.name); nm.set(w._MSAAFramebuffer, 'MSAA pp:' + pp.name); }
  for (const t of sc.textures) { const w = t.renderTarget || t._renderTarget; if (w) { nm.set(w._framebuffer, 'rt:' + t.name); nm.set(w._MSAAFramebuffer, 'MSAA rt:' + t.name); } }
  G.rec = []; const fA = sc.getFrameId(); await new Promise(r => { const o = sc.onAfterRenderObservable.add(() => { if (sc.getFrameId() > fA) { sc.onAfterRenderObservable.remove(o); r(); } }); setTimeout(r, 8000); });
  G.rec = []; const fB = sc.getFrameId(); await new Promise(r => { const o = sc.onAfterRenderObservable.add(() => { sc.onAfterRenderObservable.remove(o); r(); }); setTimeout(r, 8000); });
  const segs = G.rec.map(s => ({ fb: s.fb ? (nm.get(s.fb) || '?') : 'screen', n: s.n, kpx: Math.round(s.px / 1000) })); G.rec = null;
  return { segs, frames:n,fps:+(n/elapsed*1000).toFixed(1),...totals,...timing,active:sc.getActiveMeshes().length,meshes:sc.meshes.length,materials:sc.materials.length,textures:sc.textures.length,rt:sc.customRenderTargets.length,pp:(sc.activeCamera._postProcesses||[]).filter(Boolean).length,parts:sc.particleSystems.length,renderer:sc.getEngine().getGlInfo().renderer };
}, stageExpr, ms);

const out = {};
await run(LOBBY); await ready('CAMP_STAGE'); await sleep(2500); await shot('camp');
out.camp = { cost: await cost('CAMP_STAGE'), vram: await vram(), bakeMs: await page.evaluate(() => CAMP_STAGE.bakeMs) };
await run(`openDetail(${JSON.stringify(HERO)});`); await ready('HERO_STAGE'); await page.waitForFunction(id=>HERO_STAGE?.o?.def?.id===id&&HERO_STAGE.o.root._authored,{timeout:30000},HERO); await sleep(3000); await page.evaluate(async () => { for (let i = 0; i < 100 && window.HERO_STAGE && HERO_STAGE.pfIdle && !HERO_STAGE.pfIdle(); i++) await new Promise(r => setTimeout(r, 50)); });   // пакет 5: после прогрева соседей
await shot('hero');
out.hero = { cost: await cost('HERO_STAGE'), vram: await vram() };
await run(`closeInfo(true); closeOverlay(); view = 'lobby';`);
await run(BATTLE); await ready('BT.arena'); await sleep(3000);
const units=await page.evaluate(()=>BT.B.units.map(u=>u.def.id)); if(units.length!==10)throw Error('Expected 5v5, got '+JSON.stringify(units));
await shot('battle-idle');
out.battle = { cost: await cost('BT.arena'), vram: await vram(), bakeMs: await page.evaluate(() => BT.arena.bakeMs), units };
const action=await page.evaluate(()=>{const u=BT.B.units.find(x=>x.def.id==='paul');BT.speed=1;BT.auto=false;BT.waiting=u;BT.B.active=u;BT.B.actor=u.uid;u.cd={};ensureCur(BT.B,u);renderBattle();doAct(u,'special',BT.cur);clearTimeout(BT.timer);const o=BT.arena.units[u.uid];if(!o?.act)throw Error('Paul special did not dispatch');return{kind:o.act.kind,duration:o.act.dur};});
out.action={action,cost:await cost('BT.arena',2500),vram:await vram()};
await shot('battle-recovery');
if (errors.length) throw Error('Page errors: '+errors.join('; '));
await browser.close(); await SRV.close();

const sum = (rows, f) => rows.filter(f).reduce((a, r) => a + r.mb, 0);
for (const [k, v] of Object.entries(out)) {
  const R = v.vram.rows, rt = sum(R, r => r.rt), tex = sum(R, r => !r.rt);
  const grp = {}; for (const r of R.filter(r => r.rt)) { const g = r.o.replace(/:(.*)$/, (m, n) => ':' + n.replace(/\d+$/, '')); grp[g] = (grp[g] || 0) + r.mb; }
  console.log(`\n== ${k}${PHONE ? ' phone' : ''}${LOW ? ' LOW' : ''}${GFX ? ' ' + GFX.toUpperCase() : ''}: canvas ${v.vram.canvas.join('×')}  кадр: ${JSON.stringify(v.cost)}${v.bakeMs != null ? '  запекание ' + v.bakeMs + ' мс' : ''}`);
  console.log(`   RT ${rt.toFixed(1)} МБ + depth RB ${v.vram.depthMB.toFixed(1)} + backbuffer ${v.vram.backbufMB.toFixed(1)}; текстуры ${tex.toFixed(1)} МБ`);
  for (const [g, mb] of Object.entries(grp).sort((a, b) => b[1] - a[1])) if (mb > .05) console.log(`     ${mb.toFixed(1).padStart(6)}  ${g}`);
}
if (opt('--out')) fs.writeFileSync(opt('--out'), JSON.stringify({...out,meta:{bootMs,hero:HERO,width:PHONE?+opt('--width',844):960,height:PHONE?+opt('--height',390):600,dpr:+opt('--dpr',1),gfx:GFX,source:'SwiftShader; CPU wall time and frame pacing are diagnostic, not physical GPU timing'}}, null, 1));
