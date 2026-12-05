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
async function staticPropsShots(html, tag, quality) {
  const page = await browser.newPage(), errors = [];
  const srv = await serve(path.dirname(path.resolve(html)));
  page.on('pageerror', e => errors.push(e.message));
  try {
    await page.setViewport({ width: quality === 'low' ? 667 : 844, height: quality === 'low' ? 375 : 390,
      deviceScaleFactor: 3, isMobile: true, hasTouch: true, isLandscape: true });
    await page.setRequestInterception(true);
    page.on('request', r => /^(file|data|blob):|^http:\/\/127\.0\.0\.1:/.test(r.url()) ? r.continue() : r.abort());
    await page.evaluateOnNewDocument((save, gfx) => {
      let a = 12345;
      Math.random = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
      const data = JSON.parse(save), now = new Date();
      const y = now.getFullYear(), m = String(now.getMonth()+1).padStart(2,'0'), d = String(now.getDate()).padStart(2,'0');
      data.login = {m:y+'-'+m,n:1,last:y+'-'+m+'-'+d};
      localStorage.setItem('dune-goh-v1', JSON.stringify(data));
      localStorage.setItem('dune-gfx', JSON.stringify({p:gfx,auto:0}));
      localStorage.setItem('dune-cine-off','true');
      window.__DGOH_PERF_NO_BAKE__ = true;
      try { Object.defineProperty(navigator,'serviceWorker',{value:undefined}); } catch {}
      window.__staticDraws = 0;
      for (const C of [window.WebGLRenderingContext, window.WebGL2RenderingContext]) if(C)
        for (const key of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']) {
          const fn = C.prototype[key]; if(typeof fn === 'function') C.prototype[key] = function(...args) { window.__staticDraws++; return fn.apply(this,args); };
        }
    }, LATE, quality);
    await page.goto(srv.url(path.basename(html)), {waitUntil:'load'});
    await page.waitForFunction(()=>{try{const p=start.writerLifecycle();return p.armed&&!p.blocked&&p.writer.status==='owned';}catch{return false;}},{timeout:30000});
    await page.evaluate(async()=>{await loadB3();});
    await sleep(2500);
    const results = {};
    for (const arena of ['giedi','arrakeen']) {
      await page.evaluate(arena=>{
        closeInfo(true);closeOverlay();S.skipDlg=true;
        launch({mode:'camp',dlg:false,scene:arena,i:0,title:'Static props A/B',desert:false,
          squad:['leto','paul','jessica','duncan','gurney'],enemy:['baron','feyd','rabban','piter','trooper'].map(id=>enemyProg(id,85,false))});
        clearTimeout(BT.timer);BT.auto=false;
        const u=BT.B.units.find(x=>x.def.id==='paul');BT.waiting=u;BT.B.active=u;BT.B.actor=u.uid;ensureCur(BT.B,u);renderBattle();
      },arena);
      await page.waitForFunction(()=>BT?.arena?.scene?.getFrameId()>0&&Object.values(BT.arena.units).filter(o=>['paul','jessica'].includes(o.def.id)).every(o=>o.root._clipRest&&o.root.getChildMeshes().filter(m=>m.skeleton).every(m=>(m.material.diffuseTexture||m.material.albedoTexture)?.isReady())),{timeout:30000});
      await page.evaluate(async()=>{await BT.arena.scene.whenReadyAsync();});
      await sleep(1000);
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
      results[arena]=snap;
      await page.evaluate(()=>{curHost().start();clearTimeout(BT.timer);leaveBattle();closeInfo(true);closeOverlay();});
    }
    assert.deepEqual(errors,[],'Static props browser errors');
    return results;
  } finally { await page.close(); await srv.close(); }
}

async function compareStaticProps() {
  const quality=GFX[0];
  const a=await staticPropsShots(A,'A',quality), b=await staticPropsShots(B,'B',quality), summary={};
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
    const compact=q=>({...q,grouped:Object.fromEntries(Object.entries(q.grouped).map(([k,v])=>[k,{indices:v.indices,vertices:v.vertices,material:v.material}]))});
    summary[arena]={before:compact(x),after:compact(y),drawDeltaPercent:100*(y.draws/x.draws-1)};
  }
  fs.writeFileSync(path.join(OUT,'static-props-'+quality+'.json'),JSON.stringify(summary,null,2));
  console.log('STATIC_PROPS_RESULT '+JSON.stringify(summary));
}

try {
  if(PHONE&&!ONLY_HERO&&GFX[0]===GFX[1]&&['med','low'].includes(GFX[0]))await compareStaticProps();
} finally { await browser.close(); }
