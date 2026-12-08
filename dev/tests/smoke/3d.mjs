// 3D-смоук (фаза 3b, шаг 1): реальный WebGL (SwiftShader), цикл лагерь → окно героя → бой → выход ×N.
//   node tests/smoke/3d.mjs <game.html> [--cycles 5] [--phone] [--shots dir] [--out file.json] [--chrome path] [--strict] [--resource-strict] [--gfx high|med|low] [--scene canyon|court|ruins…]
//   node tests/smoke/3d.mjs <game.html> --tti 5 [--phone] [--net wifi|4g|none] [--cpu 3] — время до интерактивного лобби (фаза 4, шаг 5):
//     папка страницы отдаётся по HTTP с gzip, каждый прогон — новый контекст без кэша; медиана: lobby (появилось лобби), tti (setTimeout(0) после него),
//     b3 (готов Babylon), camp3d (смонтирован 3D-лагерь), load; плюс размер страницы и чанка
// Метрики: живые WebGL-контексты (после gc), сумма scene.meshes/textures/materials по всем движкам, gpuTex — внутренние текстуры движка (без сцены Baker — камера 'bc'),
// линковки шейдеров в бою после «пробуждения» арены, время входа в бой / возврата в лагерь (до первого кадра),
// ошибки консоли. Критерии фазы 3b печатаются как PASS/FAIL; --strict → код выхода 1 при FAIL.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { serve } from '../lib/serve.mjs';
import { resourceGrowth } from '../lib/resource-growth.mjs';

const require = createRequire(import.meta.url);
const puppeteer = require('puppeteer-core');
const HERE = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const html = args.find(a => !a.startsWith('--') && !/^\d+$/.test(a)) || path.join(HERE, '../../dist/pwa/index.html');
const opt = (k, d = null) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const has = k => args.includes(k);
const CYCLES = +opt('--cycles', 5), PHONE = has('--phone'), SHOTS = opt('--shots'), OUT = opt('--out');
const chrome = opt('--chrome') || process.env.CHROME_PATH || ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(f => fs.existsSync(f));
if (!chrome) { console.error('нужен Chrome: --chrome <путь> или CHROME_PATH'); process.exit(2); }
const LATE = fs.readFileSync(path.join(HERE, '../fixtures/saves/03-late.json'), 'utf8');
const sleep = ms => new Promise(r => setTimeout(r, ms));

if (has('--tti')) { await tti(+opt('--tti', 5)); process.exit(0); }
async function tti(N) {
  const dir = path.dirname(path.resolve(html)), page0 = path.basename(html), srv = await serve(dir, { gzip: true });   // фаза 5: общий сервер tests/lib/serve.mjs
  const NET = { wifi: { d: 30e6, u: 10e6, l: 20 }, '4g': { d: 9e6, u: 4e6, l: 80 }, none: null }[opt('--net', 'wifi')], CPU = +opt('--cpu', 1);
  const browser = await puppeteer.launch({ executablePath: chrome, headless: true, args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--font-render-hinting=none'] });
  const runs = [];
  for (let i = 0; i < N; i++) {
    const ctx = await browser.createBrowserContext(), page = await ctx.newPage();
    await page.setViewport(PHONE ? { width: 844, height: 390, deviceScaleFactor: 1, isMobile: true, hasTouch: true, isLandscape: true } : { width: 960, height: 600, deviceScaleFactor: 1 });
    const cdp = await page.createCDPSession(); await cdp.send('Network.enable'); await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
    if (NET) await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: NET.l, downloadThroughput: NET.d / 8, uploadThroughput: NET.u / 8 });
    if (CPU > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU });
    await page.setRequestInterception(true); page.on('request', r => /^http:\/\/127\.0\.0\.1/.test(r.url()) ? r.continue() : r.abort());
    await page.evaluateOnNewDocument(save => {
      try { localStorage.clear(); localStorage.setItem('dune-goh-v1', save); localStorage.setItem('dune-cine-off', 'true'); } catch (e) {}
      try { Object.defineProperty(navigator, 'serviceWorker', { value: undefined }); } catch (e) {}
      const M = window.__tti = {}, now = () => performance.now();
      let v; Object.defineProperty(globalThis, '__B3', { configurable: true, get: () => v, set: x => { v = x; M.b3 = M.b3 || now(); } });
      new MutationObserver(() => { if (!M.lobby && document.getElementById('lobbybg')) { M.lobby = now(); setTimeout(() => { M.tti = now(); }, 0); } if (!M.camp3d && document.querySelector('.camp3d')) M.camp3d = now(); }).observe(document, { childList: true, subtree: true });
    }, LATE);
    await page.goto(srv.url(page0), { waitUntil: 'load', timeout: 180000 });
    const t0 = Date.now(); let M = {};
    while (Date.now() - t0 < 60000) { M = await page.evaluate(() => ({ ...window.__tti, b3: window.__tti.b3 || (typeof BABYLON !== 'undefined' ? -1 : undefined) })); if (M.tti && M.camp3d) break; await sleep(50); }
    M.load = await page.evaluate(() => performance.getEntriesByType('navigation')[0].loadEventEnd);
    runs.push(M); await ctx.close();
  }
  await browser.close(); srv.close();
  const med = k => { const a = runs.map(r => r[k]).filter(x => x > 0).sort((a, b) => a - b); return a.length ? Math.round(a[(a.length - 1) >> 1]) : null; };
  const size = f => fs.existsSync(path.join(dir, f)) ? +(fs.statSync(path.join(dir, f)).size / 1048576).toFixed(2) : null;
  const res = { mode: 'tti', html: path.resolve(html), phone: PHONE, net: opt('--net', 'wifi'), cpu: CPU, runs: N, mb: { page: size(page0), app: size('app.js'), chunk: size('babylon3d.js'), babylonMin: size('babylon.min.js') },
    median: { lobby: med('lobby'), tti: med('tti'), b3: med('b3'), camp3d: med('camp3d'), load: med('load') }, tti: runs.map(r => Math.round(r.tti || -1)) };
  console.log(JSON.stringify(res));
  if (OUT) { fs.mkdirSync(path.dirname(OUT), { recursive: true }); fs.writeFileSync(OUT, JSON.stringify(res, null, 1)); }
}

const browser = await puppeteer.launch({
  executablePath: chrome, headless: true,
  args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--js-flags=--expose-gc', '--font-render-hinting=none'],
});
const page = await browser.newPage();
await page.setViewport(PHONE ? { width: 844, height: 390, deviceScaleFactor: 1, isMobile: true, hasTouch: true, isLandscape: true } : { width: 960, height: 600, deviceScaleFactor: 1 });
await page.emulateTimezone('Europe/Moscow');
await page.setRequestInterception(true);
page.on('request', r => {
  const u = r.url();
  if (/^(file|data|blob):|^http:\/\/127\.0\.0\.1:/.test(u)) return r.continue();   // фаза 5: страница и ассеты — с локального сервера
  return r.abort();
});
const errors = [];
page.on('pageerror', e => errors.push('pageerror: ' + String(e.message).slice(0, 200)));
page.on('console', m => { if (m.type() === 'error' && !/manifest/.test(m.text() + (m.location() && m.location().url || ''))) errors.push('console: ' + m.text().slice(0, 200)); });
await page.evaluateOnNewDocument((save, gfx) => {
  let a = 12345; Math.random = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  try { localStorage.clear(); localStorage.setItem('dune-goh-v1', save); localStorage.setItem('dune-cine-off', 'true'); if (gfx) localStorage.setItem('dune-gfx', JSON.stringify({ p: gfx, auto: 0 })); } catch (e) {}
  try { navigator.serviceWorker && Object.defineProperty(navigator, 'serviceWorker', { value: undefined }); } catch (e) {}
  const SM = window.__sm = { ctx: [], link: 0 };
  const g = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (t, o) { const c = g.call(this, t, o); if (c && /webgl/.test(t) && !SM.ctx.some(w => w.deref() === c)) SM.ctx.push(new WeakRef(c)); return c; };
  for (const P of [window.WebGLRenderingContext, window.WebGL2RenderingContext]) if (P) { const l = P.prototype.linkProgram; P.prototype.linkProgram = function (p) { SM.link++; return l.call(this, p); }; }
}, LATE, opt('--gfx', ''));

// в странице: состояние 3D
const probe = () => page.evaluate(() => {
  try { window.gc && window.gc(); } catch (e) {}
  const SM = window.__sm; SM.ctx = SM.ctx.filter(w => w.deref());
  const live = SM.ctx.map(w => w.deref()).filter(c => !c.isContextLost());
  const r = { contexts: live.length, contextsInDom: live.filter(c => c.canvas && c.canvas.isConnected).length, engines: 0, scenes: 0, meshes: 0, textures: 0, materials: 0, link: SM.link, canv: live.map(c => (c.canvas.className || c.canvas.id || '?') + (c.canvas.isConnected ? '' : '(off)')).join(',') };
  const E = ((B => B && B.EngineStore && B.EngineStore.Instances)(window.__B3 || window.BABYLON)) || [];
  for (const e of E) { if (e.isDisposed) continue; r.engines++; r.gpuTex = (r.gpuTex || 0) + (e.getLoadedTexturesCache ? e.getLoadedTexturesCache().length : 0); if (e.getLoadedTexturesCache) { const K = r.gpuKinds = r.gpuKinds || {}; for (const t of e.getLoadedTexturesCache()) { const k = t.source + ':' + (t.url ? t.url.slice(0, 24) : '') + ':' + t.width + 'x' + t.height + (t.isCube ? 'c' : ''); K[k] = (K[k] || 0) + 1; } } for (const s of e.scenes) { if (s.cameras.some(c => c.name === 'bc')) { r.baker = (r.baker || 0) + 1; continue; } r.scenes++; r.meshes += s.meshes.length; r.textures += s.textures.length; r.materials += s.materials.length; } }
  return r;
});
const run = code => page.evaluate(c => { (0, eval)(c); }, code);
// ждать, пока выражение станет истинным; вернуть мс
const until = async (expr, max = 15000) => { const t0 = Date.now(); while (Date.now() - t0 < max) { if (await page.evaluate(c => { try { return !!(0, eval)(c); } catch (e) { return false; } }, expr)) return Date.now() - t0; await sleep(20); } return -1; };
const frameOf = v => `(${v} && ${v}.scene && ${v}.scene.getFrameId && ${v}.scene.getFrameId()) || 0`;

// ключи кэша эффектов движка; с аргументом — только новые относительно снимка
const effKeys = (prev = null) => page.evaluate(prev => {
  const E = (((B => B && B.EngineStore && B.EngineStore.Instances)(window.__B3 || window.BABYLON)) || []).find(e => !e.isDisposed), C = E ? E._compiledEffects || {} : {}, k = Object.keys(C);
  if (!prev) return k;
  // новые эффекты: имя шейдера, материалы и меши, которые им рисуются, и defines, отличные от ближайшего уже бывшего эффекта того же шейдера
  return k.filter(x => !prev.includes(x)).map(x => {
    const ef = C[x], nm = x.split('@')[0], df = new Set((x.split('@')[1] || '').split('\n').map(t => t.trim()).filter(Boolean));
    const mats = [], meshes = [];
    for (const sc of E.scenes || []) { for (const m of sc.materials) { try { if (m.getEffect && m.getEffect() === ef) mats.push(m.name); } catch (e) {} }
      for (const me of sc.meshes) for (const sm of me.subMeshes || []) if (sm.effect === ef) meshes.push(me.name); }
    let best = null; for (const y of prev) { if (y.split('@')[0] !== nm) continue; const d2 = new Set((y.split('@')[1] || '').split('\n').map(t => t.trim()).filter(Boolean)); const a = [...df].filter(t => !d2.has(t)), b = [...d2].filter(t => !df.has(t)); if (!best || a.length + b.length < best.n) best = { n: a.length + b.length, add: a, del: b }; }
    return { shader: nm, mats: [...new Set(mats)].slice(0, 6), meshes: [...new Set(meshes)].slice(0, 6), defs: best ? { add: best.add.slice(0, 12), del: best.del.slice(0, 12) } : null };
  });
}, prev);
const has3d = async () => page.evaluate(async () => typeof loadB3 === 'function' ? await loadB3() : typeof HAS3D !== 'undefined' && HAS3D);   // фаза 4: чанк Babylon ленивый
const SRV = await serve(path.dirname(path.resolve(html)));   // фаза 5: HTTP вместо file:// — ассеты грузятся через fetch
await page.goto(SRV.url(path.basename(html)), { waitUntil: 'load' });
await sleep(3000);
if (!await has3d()) { console.error('HAS3D = false — WebGL недоступен в Chrome'); await browser.close(); process.exit(2); }
// Dependency changes belong to this existing phone/desktop owner. Verify the
// running bundle, not just package.json, and exercise the production tex3 path.
const coreVersion = require('@babylonjs/core/package.json').version;
const decoderVersion = require('@babylonjs/ktx2decoder/package.json').version;
const packages = JSON.parse(fs.readFileSync(path.join(HERE, '../../package.json'), 'utf8'));
const lock = JSON.parse(fs.readFileSync(path.join(HERE, '../../package-lock.json'), 'utf8'));
for (const name of ['@babylonjs/core', '@babylonjs/ktx2decoder']) {
  assert.equal(packages.devDependencies[name], coreVersion, name + ' must be pinned exactly');
  assert.equal(lock.packages['node_modules/' + name].version, coreVersion, name + ' lock version');
}
assert.equal(decoderVersion, coreVersion, 'Core/decoder versions must match');
assert.equal(await page.evaluate(() => __B3.Engine.Version), coreVersion, 'Actual Engine version');

async function texturePipeline(target) {
  return target.evaluate(async () => {
    await loadB3(); await loadAssets3();
    const engine = __B3.EngineStore.Instances.find(e => !e.isDisposed);
    if (!engine) throw Error('Missing shared Engine');
    const scene = new __B3.Scene(engine), url = assetUrl('tex/duncan-cloth-alb.jpg');
    const retained = ktx2For(url), bytesBefore = retained?.byteLength || 0;
    const decoded = [];
    try {
      const camera = new __B3.UniversalCamera('decoder-proof', new __B3.Vector3(0, 0, -2), scene);
      camera.setTarget(__B3.Vector3.Zero()); scene.activeCamera = camera;
      const plane = __B3.MeshBuilder.CreatePlane('decoder-proof', { size: 2 }, scene);
      const material = new __B3.StandardMaterial('decoder-proof', scene);
      material.disableLighting = true; material.backFaceCulling = false; plane.material = material;
      const target = new __B3.RenderTargetTexture('decoder-proof', 8, scene, false);
      target.renderList = [plane]; target.activeCamera = camera;
      // Re-create after disposal to catch detached retained KTX2 buffers/cache
      // regressions introduced by upstream worker-transfer optimizations.
      for (let pass = 0; pass < 2; pass++) {
        let texture;
        tex3(url, scene, value => { texture = value; });
        const deadline = performance.now() + 35000;
        while (!texture?.isReady() && performance.now() < deadline)
          await new Promise(resolve => setTimeout(resolve, 25));
        if (!texture?.isReady()) throw Error('Production texture not ready');
        // Compressed textures are not framebuffer-renderable. Sample through
        // the material into an RGBA target, rather than readPixels on KTX2.
        material.emissiveTexture = texture;
        await material.forceCompilationAsync(plane); target.render();
        const size = texture.getSize(), pixels = await target.readPixels();
        if (!size.width || !size.height || !pixels?.some((v, i) => i % 4 !== 3 && v !== 0)) throw Error('Empty decoded texture');
        decoded.push({ name: texture.name, width: size.width, height: size.height, bytes: pixels.byteLength });
        texture.dispose();
      }
      const gl = engine._gl, ext = gl.getExtension('WEBGL_debug_renderer_info');
      return { version: __B3.Engine.Version, decoded, bytesBefore, bytesAfter: retained?.byteLength || 0,
        decoder: __B3.KhronosTextureContainer2.URLConfig.jsDecoderModule,
        wasm: __B3.KhronosTextureContainer2.URLConfig.wasmMSCTranscoder,
        renderer: gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER) };
    } finally { scene.dispose(); }
  });
}
const textureProof = { normal: await texturePipeline(page) };
assert.ok(textureProof.normal.bytesBefore > 0, 'Actual KTX2 input loaded');
assert.equal(textureProof.normal.bytesAfter, textureProof.normal.bytesBefore, 'Retained KTX2 buffer survives re-entry');
assert.ok(textureProof.normal.decoded.every(t => t.name.endsWith('#ktx2')), 'Actual KTX2 decode, no silent JPEG fallback');
for (const key of ['decoder', 'wasm'])
  assert.match(textureProof.normal[key], /^assets\/ktx2\//, 'Local offline decoder pipeline');
// A fresh realm has no decoder/cache from the success case. Fail only the
// decoder preload; the existing production fallback must still decode JPEG.
const fallbackContext = await browser.createBrowserContext();
// The primary desktop HIGH scene can saturate software WebGL while a second
// tab boots. Pause its host for this isolated failure injection, then restore
// it before the unchanged lifecycle/resource measurements.
await page.evaluate(() => {
  const host = curHost(); host.stop();
  window.__textureProofHost = { host, start: host.start }; host.start = () => {};
});
try {
  const fallback = await fallbackContext.newPage();
  await fallback.setViewport({ width: 667, height: 375, deviceScaleFactor: 1 });
  await fallback.setRequestInterception(true);
  fallback.on('request', r => {
    if (/\/ktx2\/decoder\.[^/]+\.js$/.test(r.url()))
      return r.respond({ status: 503, body: 'decoder unavailable' });
    return /^(data|blob):|^http:\/\/127\.0\.0\.1:/.test(r.url()) ? r.continue() : r.abort();
  });
  await fallback.evaluateOnNewDocument(save => {
    localStorage.setItem('dune-goh-v1', save); localStorage.setItem('dune-cine-off', 'true');
    localStorage.setItem('dune-gfx', JSON.stringify({ p: 'low', auto: 0 }));
    window.__DGOH_PERF_NO_BAKE__ = true;
    Object.defineProperty(navigator, 'serviceWorker', { value: undefined });
  }, LATE);
  await fallback.goto(SRV.url(path.basename(html)), { waitUntil: 'load', timeout: 60000 });
  await fallback.waitForFunction(() => window.__B3?.EngineStore.Instances.some(e => !e.isDisposed), { timeout: 30000 });
  textureProof.jpegFallback = await texturePipeline(fallback);
  assert.equal(textureProof.jpegFallback.bytesBefore, 0, 'Failed decoder disables KTX2 input');
  assert.ok(textureProof.jpegFallback.decoded.every(t => /\.jpg$/.test(t.name)), 'JPEG fallback is actually decoded');
} finally {
  await fallbackContext.close();
  await page.evaluate(() => {
    const { host, start } = window.__textureProofHost; host.start = start; host.start();
    delete window.__textureProofHost;
  });
}
console.log('Engine/KTX2/JPEG pipeline:', JSON.stringify(textureProof));
const LOBBY = `closeInfo(true); closeOverlay(); view = 'lobby'; render();`;
const BATTLE = `{ const i = 0, n = NODES[i]; S.skipDlg = true; launch({ mode: 'camp', dlg: false, scene: ${JSON.stringify(opt('--scene', '') || null)} || NODE_SCENES[i], i, title: nodeTitle(i), desert: n.desert, squad: campSquad(i).filter(id => sideOk(n.camp, id) && prog(id).stars), enemy: n.enemy.map(id => enemyProg(id, n.lvl, n.m === 9)) }); BT.auto = true; BT.speed = 4; }`;

const cycles = [];
await run(LOBBY); await sleep(1500);
const start = await probe();
if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: path.join(SHOTS, `camp${PHONE ? '-phone' : ''}.png`) }); }
for (let c = 0; c < CYCLES; c++) {
  const C = { n: c + 1 };
  await run(LOBBY); await sleep(800); C.camp = await probe();
  await run(`openDetail('paul');`); await sleep(1200); C.hero = await probe();
  // пакет 5: листание карточки по всему ростеру ‹ › — смена модели без компиляций (сцена и холст те же)
  // смена: компиляции в момент листания (0,3 с) — критерий; прогрев соседей в покое — отдельно, для сведения
  { const h0 = (await probe()).link, hfx = await effKeys(), n = await page.evaluate(() => { try { return (0, eval)('heroNavList(detailCid).length'); } catch (e) { return 0; } }); let sw = 0;
    for (let k = 0; k < n; k++) { const a = (await probe()).link; await run(`detailNav(1);`); await sleep(300); sw += (await probe()).link - a; await until('HERO_STAGE.pfIdle()', 6000); }
    C.heroNav = await probe(); C.heroNavN = n; C.heroNavCompiles = sw; C.heroWarm = C.heroNav.link - h0 - sw; if (sw) C.heroNavEffects = await effKeys(hfx); }
  // UI-10: real WebGL theme, art and DOM must switch together; verify
  // all six factions and multi-faction/legend overrides once per run.
  if (c === 0) {
    const examples = [['stilgar','frem'],['baron','hark'],['duncan','atr'],['shaddam','cor'],['mohiam','bg'],['erasmus','mach'],['muaddib','frem'],['jessica','atr'],['leto','atr'],['feyd','hark'],['duncan','atr'],['paul','atr']];
    const worlds = {frem:[0,.90,'sand',false],hark:[.55,.48,'tile',true],atr:[0,.78,'tile',true],cor:[0,.42,'tile',true],bg:[0,.82,'rock',false],mach:[.60,.55,'tile',true]};
    const legendTheme = await page.evaluate(() => (0,eval)("heroThemeKey({id:'baron_legend',f:['cor']})"));
    if (legendTheme !== 'hark') errors.push('GFX-03: staged legendary Baron override');
    let owned = null, previous = null;
    for (const [id,key] of examples) {
      await run(`openDetail('${id}');`);
      const ok = await until(`HERO_STAGE && HERO_STAGE.def?.id === '${id}' && HERO_STAGE.themeKey === '${key}' && HERO_STAGE.backdrop.isEnabled() && HERO_STAGE.backdropTexture?.isReady() && document.querySelector('.hc')?.dataset.heroTheme === '${key}'`, 12000);
      if (ok < 0) errors.push('GFX-03: faction backdrop not ready: '+id+'/'+key);
      if (ok >= 0) {
        const p = await page.evaluate(() => (0,eval)(`(() => {
          const hc = document.querySelector('.hc'), h = HERO_STAGE, [floor,edge] = h.terrace;
          return { ui:hc.classList.contains('gfx02-pilot'), stage:h.pilot,
            floor:floor.isEnabled(), edge:edge.isEnabled(), podium:h.podiumMeshes.some(m=>m.isEnabled()),
            world:h.worldKey, metallic:floor.material.metallic, roughness:floor.material.roughness,
            atlas:h.floorAtlasKind, shadow:floor.receiveShadows, motes:h.motes.emitRate,
            ownsAtlas:floor.material.albedoTexture===h.floorAtlas && h.scene.textures.includes(h.floorAtlas),
            ownership:[floor.uniqueId,edge.uniqueId,floor.material.uniqueId,edge.material.uniqueId,h.floorAtlas.uniqueId],
            plate:h.backdropTexture.uniqueId, cpuCanvases:h.floorCanvases.size,
            skills:hc.querySelectorAll('.hcsks [data-hcsk]').length,
            expectedSkills:skKeys(h.def).length - (h.def.gl ? 1 : 0),
            signature:hc.querySelectorAll('.hcleft > .hcsk.gl').length, expectedSignature:h.def.gl ? 1 : 0,
            palette:getComputedStyle(hc.querySelector('.hcpilot-controls')).backgroundColor,
            motion:h.motionHero,
            gearInControls:!!hc.querySelector('.hcpilot-controls .hcgear'),
            canvases:hc.querySelectorAll('.hcfig canvas').length,
            dpr:1/h.engine.getHardwareScalingLevel(),
            expectedDpr:Math.min(window.devicePixelRatio||1,gfx(h.small).dpr.hero)*(h.pilot?(['duncan','baron'].includes(h.def.id)?gfx(h.small).heroPilotScale:gfx(h.small).heroShowcaseScale):1),
            lighting:{exposure:h.pipe.imageProcessing.exposure,contrast:h.pipe.imageProcessing.contrast,vig:h.pipe.imageProcessing.vignetteWeight,hemi:h.hemi.intensity,fillZ:h.rim2.position.z,fill:h.rim2.intensity},
            dof:h.pipe.depthOfFieldEnabled, ssao:!!h.ssao,
            expectedDof:false };
        })()`));
        const expected = true;
        const [metal,rough,atlas,edge] = worlds[key];
        if (p.ui !== expected || p.stage !== expected || p.gearInControls !== expected ||
            !p.floor || p.edge !== edge || p.podium || p.world !== key || !p.shadow || p.motes !== 0 ||
            Math.abs(p.metallic-metal)>.001 || Math.abs(p.roughness-rough)>.001 || p.atlas !== atlas ||
            !p.ownsAtlas || p.cpuCanvases > 3 || p.canvases !== 1 ||
            Math.abs(p.dpr-p.expectedDpr)>.015 || p.dof !== p.expectedDof || p.ssao || p.skills !== p.expectedSkills || p.signature !== p.expectedSignature ||
            (id !== 'duncan' && id !== 'muaddib' && p.motion !== null))
          errors.push('GFX-03: world/layout switch '+id+' '+JSON.stringify(p));
        const light = p.lighting;
        if (Math.abs(light.exposure-1.18)>.001 || Math.abs(light.contrast-1.06)>.001 ||
            Math.abs(light.vig-.75)>.001 || Math.abs(light.hemi-.55)>.001 ||
            (key==='hark' ? light.fillZ>=0 || light.fill!==.85 :
              light.fillZ<=0 || light.fill<1.65))
          errors.push('ROSTER-LIGHT-01: light profile '+id+' '+JSON.stringify(light));
        if (owned && JSON.stringify(owned)!==JSON.stringify(p.ownership)) errors.push('GFX-03: floor resources replaced '+id);
        if (previous?.key===key && previous.plate!==p.plate) errors.push('GFX-03: same-world plate replaced '+id);
        owned = p.ownership; previous = {key,plate:p.plate};
      }
      // Keep real candidate frames in the existing diagnostics upload, not a new job.
      if (ok >= 0 && OUT && ['leto','jessica','muaddib'].includes(id)) {
        const ready = await until("HERO_STAGE.o.root._authored && HERO_STAGE.o.root._clipRest && HERO_STAGE.scene.isReady() && HERO_STAGE.pfIdle()", 20000);
        if (ready < 0) errors.push('ROSTER-LIGHT-01: authored frame not ready '+id);
        else {
          await page.screenshot({path:path.join(path.dirname(OUT),'smoke-card-'+id+(PHONE?'-phone':'-desktop')+'.png')});
        }
      }
      if (ok >= 0 && SHOTS && !['muaddib','jessica','feyd','paul'].includes(id)) await page.screenshot({path:path.join(SHOTS,`gfx03-${key}${PHONE ? '-phone' : ''}.png`)});
    }
    // Rapid transitions must not restore a stale world or plate.
    await run("openDetail('baron'); openDetail('mohiam'); openDetail('paul');");
    const last = await until("HERO_STAGE?.themeKey === 'atr' && HERO_STAGE.worldKey === 'atr' && HERO_STAGE.floorAtlasKind === 'tile' && HERO_STAGE.backdrop.isEnabled() && HERO_STAGE.backdropTexture?.isReady() && document.querySelector('.hc')?.dataset.heroTheme === 'atr'",12000);
    if (last < 0) errors.push('GFX-03: stale theme after rapid navigation');
  }
  // GFX-05/C: exercise the existing authored scene, without changing the save.
  if (c === 0) {
    for (const id of ['duncan','muaddib','stilgar','mohiam']) {
      await run("closeInfo(true); openDetail('" + id + "');");
      const ready = await until("HERO_STAGE?.def?.id === '" + id + "' && HERO_STAGE.pilot && HERO_STAGE.awake && HERO_STAGE.isCur()", 12000);
      if (ready < 0) { errors.push('GFX-05/C: authored motion unavailable '+id); continue; }
      const result = await page.evaluate(id => (0,eval)(`(() => {
        const h = HERO_STAGE, id = '${id}', enabled = gfx(h.small).heroCharacterMotion && !h.motionPreference?.matches;
        const started = heroFeedback(id, 'up');
        const last = h.cinematic?.last;
        const pulse = started ? h.cinematicPulse(last + 100) : 0;
        const wrong = heroFeedback('paul', 'star');
        heroHold(true); const cancelled = !h.cinematic && !heroFeedback(id, 'relic');
        heroHold(false); const notReplayed = !h.cinematic;
        const repeated = heroFeedback(id, 'star');
        const replaced = heroFeedback(id, 'relic');
        const single = enabled ? h.cinematic?.kind === 'relic' : !h.cinematic;
        if (replaced) h.cinematicPulse(h.cinematic.last + 251);
        const suspended = !h.cinematic;
        heroFeedback(id,'up'); h.drag = { x: 0, y0: h.yaw };
        if (h.cinematic) h.cinematicPulse(h.cinematic.last + 1);
        const dragCancelled = !h.cinematic; h.drag = null;
        // Rendering a synthetic older presentation snapshot must not emit a reward.
        set_HERO_SNAP({id, stars: -1, gear: -1, eq: -1, lvl: -1, sk: ''});
        openDetail(id); const noSnapshotReplay = !h.cinematic;
        return { enabled, started, pulse, wrong, cancelled, notReplayed, repeated, replaced, single, suspended, dragCancelled, noSnapshotReplay };
      })()`), id);
      if (result.started !== result.enabled || result.repeated !== result.enabled || result.replaced !== result.enabled ||
          (result.enabled && !(result.pulse > 0)) || result.wrong || !result.cancelled || !result.notReplayed ||
          !result.single || !result.suspended || !result.dragCancelled || !result.noSnapshotReplay)
        errors.push('GFX-05/C: feedback lifecycle '+id+' '+JSON.stringify(result));
      await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);
      const reduced = await page.evaluate(id => (0,eval)("!heroFeedback('"+id+"','up') && !HERO_STAGE.cinematic"),id);
      if (!reduced) errors.push('GFX-05/C: reduced motion '+id);
      await page.emulateMediaFeatures([]);
      await run("heroFeedback('"+id+"','star'); openDetail('paul');");
      if (!await page.evaluate(() => (0,eval)('!HERO_STAGE.cinematic'))) errors.push('GFX-05/C: navigation replay '+id);
      if (SHOTS) { await run("openDetail('"+id+"');"); await sleep(500); await page.screenshot({path:path.join(SHOTS,'gfx05c-'+id+(PHONE?'-phone':'')+'.png')}); }
    }
  }
  // BH4: exercise the real authored Baron in Babylon, not merely the 2D
  // fallback. Run once so this assertion does not distort lifecycle budgets.
  if (c === 0) {
    await run("closeInfo(true); closeOverlay(); view = 'squad'; render(); openDetail('baron');");
    const loaded = await until("HERO_STAGE && HERO_STAGE.o && HERO_STAGE.o.def.id === 'baron' && !!HERO_STAGE.o.root._authored", 20000);
    if (loaded < 0) errors.push('BH4: Молодой Барон не загрузил authored DGM');
    else {
      const b4 = await page.evaluate(() => (0, eval)(`(() => {
        const o = HERO_STAGE.o, meshes = o.root.getChildMeshes(false);
        return { skinned: meshes.filter(m => !!m.skeleton).length,
          joints: o.root._capeB ? o.root._capeB.length : 0,
          material: meshes.filter(m => !!m.material).length,
          name: o.def.id };
      })()`));
      if (b4.skinned < 13 || b4.joints !== 3 || b4.material < 13) errors.push('BH4: неполный rigged DGM: ' + JSON.stringify(b4));
      C.youngBaron = b4;
      if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `young-baron-hero${PHONE ? '-phone' : ''}.png`) });
    }
  }
  await run(`closeInfo(true); closeOverlay(); view = 'lobby';`);
  // вход в бой: от вызова до первого кадра арены
  await page.evaluate(() => { window.__t0 = performance.now(); });
  await run(BATTLE);
  C.enterSyncMs = await page.evaluate(() => Math.round(performance.now() - window.__t0));
  C.enterMs = await until(frameOf('BT.arena') + ' > 0') + C.enterSyncMs;
  C.bakeMs = await page.evaluate(() => (BT.arena && BT.arena.bakeMs) ?? null);
  await sleep(500); // «wake» + первый кадр с эффектами
  const l0 = (await probe()).link, fx0 = await effKeys();
  // снимок посреди боя при реальных часах (тени персонажей на арене): через 2,5 с после wake
  const BMS = +opt('--battle-ms', 6000), MID = SHOTS && c === 0 ? Math.min(2500, BMS) : 0;
  if (MID) { await sleep(MID); await page.screenshot({ path: path.join(SHOTS, `arena-mid${PHONE ? '-phone' : ''}.png`) }); }
  await sleep(BMS - MID);
  C.battle = await probe(); C.compilesAfterWake = C.battle.link - l0;
  if (C.compilesAfterWake) C.newEffects = await effKeys(fx0); // какие эффекты скомпилированы после wake (имя@defines, усечено)
  C.log = await page.evaluate(() => (BT && BT.B && BT.B.log && BT.B.log.length) || 0);
  if (SHOTS && c === 0) await page.screenshot({ path: path.join(SHOTS, `arena${PHONE ? '-phone' : ''}.png`) });
  // выход: от leaveBattle до кадра лагеря
  const fxX = await effKeys();
  const f0 = await page.evaluate(c => { try { return (0, eval)(c); } catch (e) { return 0; } }, frameOf('CAMP_STAGE'));
  await page.evaluate(() => { window.__t0 = performance.now(); });
  await run(`leaveBattle(); ${LOBBY}`);
  const syncX = await page.evaluate(() => Math.round(performance.now() - window.__t0));
  const w = await until(`(${frameOf('CAMP_STAGE')}) > ${f0}`);
  C.exitMs = w < 0 ? -1 : w + syncX; C.exitSyncMs = syncX;
  await sleep(600); C.after = await probe(); C.exitLinks = C.after.link - C.battle.link; if (C.exitLinks) C.exitEffects = await effKeys(fxX);
  cycles.push(C);
  process.stdout.write(`цикл ${C.n}: листание ${C.heroNavN} героев — компиляций при смене ${C.heroNavCompiles}, прогрев в покое ${C.heroWarm}; контекстов ${C.after.contexts} [${C.after.canv}] (в бою ${C.battle.contexts} [${C.battle.canv}]), meshes ${C.after.meshes}, tex ${C.after.textures} (gpu ${C.after.gpuTex}, в бою ${C.battle.gpuTex}), mat ${C.after.materials}, вход ${C.enterMs} мс, выход ${C.exitMs} мс (синхронно ${C.exitSyncMs}), компиляций после wake ${C.compilesAfterWake}, при выходе ${C.exitLinks} (журнал боя ${C.log})\n`);
}
// ROSTER-LIGHT-01: bounded one-release A/B in the already selected 3D jobs.
// The published root is the actual baseline, not a reconstruction of its lighting.
// Future releases keep the light/lifecycle assertions above; manual A/B remains
// available with --hero-light-ab. No extra CI job or global performance gate.
async function heroLightEvidence() {
  const baseline = await serve(path.resolve(HERE,'../../..'));
  const rows = [];
  const profiles = PHONE ? [['med',844,390],['low',667,375]] : [['high',960,600]];
  const median = a => a.slice().sort((x,y)=>x-y)[Math.floor(a.length/2)];
  try {
    for (const [quality,width,height] of profiles) {
      for (const [label,url] of [['baseline',baseline.url('index.html')],['candidate',SRV.url(path.basename(html))]]) {
        const ctx = await browser.createBrowserContext(), p = await ctx.newPage(), pageErrors=[];
        try {
          await p.setViewport({width,height,deviceScaleFactor:1,isMobile:PHONE,hasTouch:PHONE,isLandscape:true});
          await p.emulateTimezone('Europe/Moscow');
          await p.setRequestInterception(true);
          p.on('request',r=>/^(file|data|blob):|^http:\/\/127\.0\.0\.1:/.test(r.url())?r.continue():r.abort());
          p.on('pageerror',e=>pageErrors.push(e.message));
          await p.evaluateOnNewDocument((save,quality)=>{
            let a=12345; Math.random=()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};
            localStorage.clear();localStorage.setItem('dune-goh-v1',save);
            localStorage.setItem('dune-gfx',JSON.stringify({p:quality,auto:0}));
            localStorage.setItem('dune-cine-off','true');window.__DGOH_PERF_NO_BAKE__=true;
            try{Object.defineProperty(navigator,'serviceWorker',{value:undefined});}catch(e){}
            window.__lightStats={draws:0,passes:0,pixels:0,seg:false};
            for(const C of [window.WebGLRenderingContext,window.WebGL2RenderingContext])if(C){
              const pr=C.prototype,vp=pr.viewport,bf=pr.bindFramebuffer;
              pr.viewport=function(x,y,w,h){this.__lightArea=w*h;window.__lightStats.seg=false;return vp.call(this,x,y,w,h);};
              pr.bindFramebuffer=function(t,f){if(t!==0x8CA8)window.__lightStats.seg=false;return bf.call(this,t,f);};
              for(const n of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']){
                const f=pr[n];if(!f)continue;
                pr[n]=function(...args){const s=window.__lightStats;s.draws++;if(!s.seg){s.seg=true;s.passes++;s.pixels+=this.__lightArea||0;}return f.apply(this,args);};
              }
            }
          },LATE,quality);
          await p.goto(url,{waitUntil:'load',timeout:60000});
          await p.waitForFunction(()=>{try{const s=start.writerLifecycle();return s.armed&&!s.blocked&&s.writer.status==='owned';}catch{return false;}},{timeout:30000});
          await p.waitForFunction(()=>!document.getElementById('splash'),{timeout:30000});
          if(!await p.evaluate(async()=>await loadB3()))throw Error('WebGL unavailable');
          await p.evaluate(()=>{closeInfo(true);closeOverlay();view='lobby';render();});
          for(const id of ['leto','jessica','muaddib']){
            await p.evaluate(id=>{heroHold(false);openDetail(id);},id);
            await p.waitForFunction(id=>HERO_STAGE?.o?.def?.id===id&&HERO_STAGE.o.root._authored&&HERO_STAGE.o.root._clipRest&&HERO_STAGE.backdropTexture?.isReady()&&HERO_STAGE.pfIdle(),{timeout:45000},id);
            const frame=await p.evaluate(async()=>{
              const h=HERO_STAGE,gl=h.engine._gl;await h.scene.whenReadyAsync();
              heroHold(true);h.auto=false;h.intro=0;h.yaw=0;h.yawV=0;h.drag=null;h.motionLast=null;h.motionElapsed=0;
              h.tick(10000,1.3);h.scene.render();gl.finish();
              const samples=[];
              for(let i=0;i<5;i++){
                window.__lightStats={draws:0,passes:0,pixels:0,seg:false};
                const t=performance.now();h.scene.render();gl.finish();
                samples.push({...window.__lightStats,ms:performance.now()-t});
              }
              return {profile:gfxLevel(h.small),lights:h.scene.lights.length,
                renderer:gl.getParameter(gl.RENDERER),meshes:h.scene.meshes.length,
                textures:h.scene.textures.length,dof:!!h.pipe.depthOfFieldEnabled,ssao:!!h.ssao,
                samples};
            });
            if(frame.profile!==quality)throw Error('Wrong profile '+frame.profile+' / '+quality);
            if(label==='candidate'&&(frame.dof||frame.ssao))throw Error('Showcase post-processing not isolated');
            const row={label,id,quality,width,height,...frame};
            for(const k of ['draws','passes','pixels','ms'])row[k]=median(frame.samples.map(s=>s[k]));
            if(!row.draws||!row.passes||!row.pixels)throw Error('Empty frame metrics');
            rows.push(row);
            await p.screenshot({path:path.join(path.dirname(OUT),'smoke-hero-light-'+label+'-'+quality+'-'+id+'.png')});
            await p.evaluate(()=>heroHold(false));
          }
          if(pageErrors.length)throw Error('Browser errors '+pageErrors.join('; '));
        } finally {await ctx.close();}
      }
    }
    for(const row of rows.filter(r=>r.label==='candidate')){
      const old=rows.find(r=>r.label==='baseline'&&r.quality===row.quality&&r.id===row.id);
      if(!old)throw Error('Missing matching baseline '+row.id+'/'+row.quality);
      for(const k of ['draws','passes','pixels','lights'])if(row[k]>old[k]*1.10)
        throw Error('Showcase budget >10% '+row.id+'/'+row.quality+'/'+k+': '+old[k]+' -> '+row[k]);
    }
  } finally {
    fs.writeFileSync(path.join(path.dirname(OUT),'smoke-hero-light-ab-'+(PHONE?'phone':'desktop')+'.json'),JSON.stringify(rows,null,2));
    await baseline.close();
  }
}
const lightRelease = JSON.parse(fs.readFileSync(path.resolve(HERE,'../../version.json'),'utf8')).v===175;
if(OUT&&(has('--hero-light-ab')||(lightRelease&&process.env.GITHUB_EVENT_NAME==='pull_request'&&has('--resource-strict')))){
  // Isolate this evidence from the lifecycle samples and release their page first.
  await page.close();
  try{await heroLightEvidence();}catch(e){errors.push('ROSTER-LIGHT-01 A/B: '+String(e.message));}
}
// MAT-03: the accepted subset in the existing phone/desktop resource jobs.
// Counts without owned maps are explicitly derived; Giedi MED also has a
// separate actual all-missing witness. No request is held during art warmup.
async function arenaMaterialEvidence() {
  const rows = [], failures = [], output = path.dirname(OUT);
  const profiles = PHONE ? [['med',844,390],['low',667,375]] : [['high',960,600]];
  const fullKeys = PHONE ? ['cave','caladan','sietch','arrakeen','giedi','canyon'] : ['giedi','canyon'];
  const quickKeys = PHONE ? [] : ['cave','sietch','caladan','arrakeen'];
  const plans = {
    canyon: [{id:'canyonRock',target:'rocks',stem:'arena-rock-2',count:12,repeat:3,normalLevel:.40}],
    cave: [{id:'rockyGround',target:'ground',stem:'arena-rocky-ground',count:1,repeat:22,normalLevel:.30}],
    caladan: [{id:'rockyGround',target:'ground',stem:'arena-rocky-ground',count:1,repeat:22,normalLevel:.28}],
    sietch: [{id:'layeredRock',target:'mesas',stem:'arena-layered-rock',count:14,repeat:3,normalLevel:.38}],
    arrakeen: [{id:'layeredRock',target:'mesas',stem:'arena-layered-rock',count:14,repeat:3,normalLevel:.38}],
    giedi: [{id:'industrialConcrete',target:'ground',stem:'arena-industrial-concrete',count:1,repeat:12,normalLevel:.32},
      {id:'industrialPanel',target:'towers',stem:'arena-industrial-panel',count:34,repeat:1,normalLevel:.35,tint:'#64564E'}],
  };
  const mean = values => values.reduce((n,x)=>n+x,0)/values.length;
  const same = (a,b) => JSON.stringify(a) === JSON.stringify(b);
  const insist = (condition,message) => { if (!condition) throw Error(message); };
  // Historical common cycles: desktop 175.7 s, phone 138.8 s. Keep the
  // existing 16-minute jobs; reserve at most 10 minutes for this evidence.
  const started = Date.now(), limit = 10*60000;
  let cleanupUnresolved=false;
  fs.mkdirSync(output,{recursive:true});
  const save = () => fs.writeFileSync(path.join(output,'smoke-arena-mat-'+(PHONE?'phone':'desktop')+'.json'),JSON.stringify(rows,null,2));
  const bounded = async (label,work,ms=60000) => {
    let timer;
    try { return await Promise.race([work(),new Promise((_,reject)=>{timer=setTimeout(()=>{
      const error=Error(label+' timed out');error.mat03Timeout=true;reject(error);
    },ms);})]); }
    finally { clearTimeout(timer); }
  };
  try {
    for (const [quality,width,height] of profiles) {
      const ctx = await browser.createBrowserContext(), p = await ctx.newPage(), pageErrors=[];
      let mode='normal', requests=[], held=[], witness=null, canyonWitness=null, profileFailed=false, activeCase=null;
      const mapRequest = url => url.includes('/arena-') && /\.(?:ktx2|jpg)(?:\.txt)?$/.test(url);
      const route = request => {
        const url=request.url();
        if (mapRequest(url)) {
          if (mode==='hold'||(mode==='hold-panel'&&url.includes('/arena-industrial-panel-'))) { held.push(request); return; }
          if (mode==='missing' || (mode==='jpeg' && /\.ktx2(?:\.txt)?$/.test(url)) ||
              (mode==='partial' && url.includes('/arena-industrial-panel-alb.')))
            return request.abort().catch(()=>{});
        }
        return (/^(file|data|blob):|^http:\/\/127\.0\.0\.1:/.test(url)?request.continue():request.abort()).catch(()=>{});
      };
      p.on('request',request=>{
        if(mapRequest(request.url()))requests.push({url:request.url(),mode});
        return route(request);
      });
      p.on('pageerror',error=>pageErrors.push(error.message));
      p.on('console',message=>{
        if(message.type()==='log'&&message.text().startsWith('MAT-03 cleanup ')){console.log(quality+' '+message.text());return;}
        if(message.type()!=='error')return;
        const url=message.location()?.url||'';
        if(mapRequest(url)&&['missing','jpeg','partial','hold','hold-panel'].includes(mode))return;
        if(/manifest/.test(message.text()+' '+url))return;
        pageErrors.push('console: '+message.text().slice(0,200));
      });
      const phase = async (row,name,work) => {
        const state=activeCase;
        insist(state?.row===row&&!state.stopped,'MAT-03 case is no longer active');
        const step={name,startedAt:new Date().toISOString()};
        (row.phases||(row.phases=[])).push(step);row.phase=name;save();
        console.log('STEP MAT-03 '+quality+'/'+row.key+'/'+name);
        try {
          const result=await work();
          insist(!state.stopped,'MAT-03 case stopped during '+name);
          step.status='done';return result;
        }catch(error){step.status='failed';step.error=String(error?.message||error);throw error;}
        finally{step.elapsedMs=Date.now()-Date.parse(step.startedAt);save();}
      };
      const exitBattle = () => {
        const state=activeCase;
        insist(state,'Cleanup outside an active case');
        // The pending-cancel cases also call exit inside work(). Reuse the same
        // terminal promise in finally, including rejection; never overlap exits.
        if(state.cleanupPromise)return state.cleanupPromise;
        const queued=Date.now(),remaining=limit-(queued-started);
        const deadline=Math.max(1,Math.min(quality==='high'?60000:10000,remaining));
        state.row.cleanupRequestedAt=new Date(queued).toISOString();state.row.cleanupLimitMs=deadline;save();
        state.cleanupPromise=bounded('Arena disposal',()=>p.evaluate(async()=>{
          const lab=window.__mat03,a=BT?.arena,t0=performance.now();
          const receipt={key:a?.key||null,startedAt:new Date().toISOString(),status:'running',phases:[]};
          if(lab)lab.cleanup=receipt;
          const mark=name=>{
            const atMs=performance.now()-t0,last=receipt.phases.at(-1);
            if(last)last.elapsedMs=atMs-last.atMs;
            receipt.phase=name;receipt.phases.push({name,atMs});
            console.log('MAT-03 cleanup '+(receipt.key||'none')+' '+name+' '+Math.round(atMs)+'ms');
          };
          const finish=()=>{
            receipt.elapsedMs=performance.now()-t0;
            const last=receipt.phases.at(-1);if(last)last.elapsedMs=receipt.elapsedMs-last.atMs;
          };
          try {
            mark('restore-engine');lab?.restoreEngine();
            if(!a){receipt.status='no-arena';finish();return null;}
            mark('capture-owned');
            const engine=a.engine,bindings=a._arenaMaterialBindings||[];
            const maps=[...a.scene.textures.filter(t=>String(t.name||'').includes('/arena-')),
              ...bindings.flatMap(b=>[b.albedo,b.normal]).filter(Boolean)];
            const owned=[...new Set(maps.map(t=>t.getInternalTexture()).filter(Boolean))];
            receipt.owned=owned.length;
            receipt.wasBound=bindings.some(b=>b.albedo&&b.material.diffuseTexture===b.albedo);
            mark('prepare-lobby');closeInfo(true);view='lobby';
            mark('resume-host');curHost()?.start();
            // Real exit already disposes the arena, closes the overlay and
            // renders the destination. Do not mount/resize the camp twice.
            mark('leave-battle');leaveBattle();
            mark('material-task');
            receipt.settled=await Promise.race([a._arenaMaterialTask||Promise.resolve('not-scoped'),new Promise((_,reject)=>setTimeout(()=>reject(Error('Cancellation timeout')),5000))]);
            mark('cache-ownership');
            const cache=engine.getLoadedTexturesCache();
            receipt.remaining=cache.filter(t=>owned.includes(t)||String(t.url||'').includes('/arena-')).length;
            receipt.disposed=!a.alive&&a.scene.isDisposed;
            if(!receipt.disposed||receipt.remaining)throw Error('Arena ownership '+JSON.stringify({disposed:receipt.disposed,owned:receipt.owned,remaining:receipt.remaining}));
            if(lab)lab.current=null;
            mark('verified');receipt.status='done';finish();return receipt;
          }catch(error){receipt.status='failed';receipt.error=String(error?.message||error);finish();throw error;}
        }),deadline).then(receipt=>{
          if(receipt){receipt.nodeElapsedMs=Date.now()-queued;receipt.limitMs=deadline;}
          return receipt;
        });
        return state.cleanupPromise;
      };
      const launchArena = async (key,settle=true) => {
        await bounded('Launch '+key,()=>p.evaluate(key=>{
          closeInfo(true);closeOverlay();S.skipDlg=true;
          launch({mode:'camp',dlg:false,scene:key,i:0,title:'Material integration',desert:false,
            squad:['leto','paul','jessica','duncan','gurney'],
            enemy:['baron','feyd','rabban','piter','trooper'].map(id=>enemyProg(id,85,false))});
          clearTimeout(BT.timer);BT.auto=false;
          const unit=BT.B.units.find(x=>x.def.id==='paul');
          BT.waiting=unit;BT.B.active=unit;BT.B.actor=unit.uid;ensureCur(BT.B,unit);renderBattle();
        },key),45000);
        if(!settle)return;
        await p.waitForFunction(key=>BT?.arena?.key===key&&BT.arena.scene.getFrameId()>0&&Object.keys(BT.arena.units).length===10,{timeout:45000},key);
        const state=await bounded('Optional maps '+key,()=>p.evaluate(async()=>{
          const a=BT.arena;
          return await Promise.race([a._arenaMaterialTask||Promise.resolve('not-scoped'),new Promise((_,reject)=>setTimeout(()=>reject(Error('Optional material deadline')),55000))]);
        }));
        await p.waitForFunction(()=>Object.values(BT.arena.units).filter(o=>['paul','jessica'].includes(o.def.id))
          .every(o=>o.root._clipRest&&o.root.getChildMeshes().filter(m=>m.skeleton)
            .every(m=>(m.material.diffuseTexture||m.material.albedoTexture)?.isReady())),{timeout:45000});
        await bounded('Ready '+key,()=>p.evaluate(async()=>{
          const a=BT.arena, host=curHost();
          if(!host?.running||document.getElementById('splash')||document.querySelector('.ui03-calendar-overlay'))throw Error('Obscured arena');
          await a.scene.whenReadyAsync();window.__mat03.freezeEngine(host);
          const bindings=a._arenaMaterialBindings||[];
          const fields=material=>({diffuseTexture:material.diffuseTexture,bumpTexture:material.bumpTexture,
            diffuseColor:material.diffuseColor.clone(),invertNormalMapX:material.invertNormalMapX,invertNormalMapY:material.invertNormalMapY});
          window.__mat03.current={a,host,bindings,frameId:a.scene.getFrameId(),bound:bindings.map(b=>fields(b.material)),
            lightmaps:bindings.map(b=>b.material.lightmapTexture),groundLightmap:a.ground.material.lightmapTexture,
            groundOriginal:a.ground.material.diffuseTexture};
        }));
        return state;
      };
      const variant = label => bounded('Variant '+label,()=>p.evaluate(async label=>{
        const x=window.__mat03.assertFrozen();
        for(let i=0;i<x.bindings.length;i++){
          const b=x.bindings[i], fields=label==='original'?b.original:x.bound[i], m=b.material;
          if(!fields)throw Error('Missing material snapshot');
          m.diffuseTexture=fields.diffuseTexture;m.bumpTexture=fields.bumpTexture;
          m.diffuseColor.copyFrom(fields.diffuseColor);
          m.invertNormalMapX=fields.invertNormalMapX;m.invertNormalMapY=fields.invertNormalMapY;
        }
        await x.a.scene.whenReadyAsync();window.__mat03.assertFrozen();
      },label),45000);
      const sample = (count,warm=2) => bounded('Resource sample',()=>p.evaluate(({count,warm})=>window.__mat03.sample(count,warm),{count,warm}),quality==='high'?90000:45000);
      const cacheSignature = cache => JSON.stringify(cache);
      const stable = async row => {
        row.prewarm=[];
        let last=null;
        for(let i=0;i<4;i++){
          const current=await sample(0,2); // One complete shadow-refresh period per cache witness.
          row.prewarm.push({textures:current.textures,texturePixels:current.texturePixels,cache:current.cache,frameProof:current.frameProof});
          if(last&&cacheSignature(last.cache)===cacheSignature(current.cache))return current;
          last=current;
        }
        throw Error('Untouched material baseline cache did not stabilize');
      };
      const capture = async (row,label) => {
        const name='smoke-arena-mat-'+quality+'-'+row.key+'-'+label;
        const frame=await bounded('Canvas capture',()=>p.evaluate(()=>{
          const lab=window.__mat03;lab.renderFrame();
          const a=lab.current.a,gl=a.engine._gl;
          const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight,pixels=new Uint8Array(w*h*4);
          gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
          const c=document.createElement('canvas');c.width=w;c.height=h;
          const g=c.getContext('2d'),im=g.createImageData(w,h);
          for(let y=0;y<h;y++)im.data.set(pixels.subarray((h-y-1)*w*4,(h-y)*w*4),y*w*4);
          g.putImageData(im,0,0);
          return c.toDataURL('image/jpeg',.90).split(',')[1];
        }),30000);
        insist(!activeCase?.stopped,'MAT-03 case stopped before screen capture');
        fs.writeFileSync(path.join(output,name+'-canvas.jpg'),Buffer.from(frame,'base64'));
        await bounded('Screen capture',()=>p.screenshot({path:path.join(output,name+'.jpg'),type:'jpeg',quality:90}),30000);
        (row.shots||(row.shots=[])).push(name+'-canvas.jpg',name+'.jpg');
      };
      const inspect = async (key,state,format='ktx2',partial=false) => {
        const data=await bounded('Binding proof',()=>p.evaluate(()=>{
          const x=window.__mat03.current,a=x.a,s=a.scene,engine=a.engine;
          const texture=t=>t?{name:t.name,ready:t.isReady(),width:t.getSize().width,height:t.getSize().height,
            repeat:[t.uScale,t.vScale],level:t.level,gamma:t.gammaSpace,
            inScene:s.textures.includes(t),cached:engine.getLoadedTexturesCache().includes(t.getInternalTexture())}:null;
          const original=t=>!t||!!(t.isReady()&&s.textures.includes(t)&&engine.getLoadedTexturesCache().includes(t.getInternalTexture()));
          return {key:a.key,profile:gfx(a.small).level,isArena:a.isArena,raid:a.raid,
            bindings:x.bindings.map((b,i)=>({id:b.id,target:b.target,status:b.status,
              stem:b.spec.stem,repeat:b.spec.repeat,normalLevel:b.spec.normalLevel,
              count:s.meshes.filter(m=>m.material===b.material).reduce((n,m)=>n+(m.metadata?.staticPropBatch?.count||1),0),
              hasUV:s.meshes.filter(m=>m.material===b.material).every(m=>m.getVerticesData('uv')?.length>0),
              hasLightmapUV:!b.material.lightmapTexture||s.meshes.filter(m=>m.material===b.material).every(m=>m.getVerticesData('uv2')?.length>0),
              originalReady:original(b.original?.diffuseTexture)&&original(b.original?.bumpTexture),
              originalColor:b.original?.diffuseColor.toHexString(),color:b.material.diffuseColor.toHexString(),
              originalBound:b.material.diffuseTexture===b.original?.diffuseTexture&&b.material.bumpTexture===b.original?.bumpTexture,
              originalNormalFlags:[b.original?.invertNormalMapX,b.original?.invertNormalMapY],
              albedoBound:b.material.diffuseTexture===b.albedo,normalBound:b.material.bumpTexture===b.normal,
              albedo:texture(b.albedo),normal:texture(b.normal),diffuse:texture(b.material.diffuseTexture),
              bump:texture(b.material.bumpTexture),normalFlags:[b.material.invertNormalMapX,b.material.invertNormalMapY],
              lightmapUnchanged:b.material.lightmapTexture===x.lightmaps[i]})),
            groundLightmapUnchanged:a.ground.material.lightmapTexture===x.groundLightmap,
            groundLightmap:!!a.ground.material.lightmapTexture,
            groundHasUV:a.ground.getVerticesData('uv')?.length>0,
            groundHasLightmapUV:!a.ground.material.lightmapTexture||a.ground.getVerticesData('uv2')?.length>0,
            attempts:a._arenaMaterialAttempts||[]};
        }));
        insist(data.key===key&&data.profile===quality&&data.isArena&&!data.raid,'Wrong arena/profile');
        insist(data.groundLightmapUnchanged,'Ground lightmap changed');
        insist(data.groundHasUV&&data.groundHasLightmapUV,'Ground UV contract');
        if(key==='canyon'&&quality!=='high')insist(data.groundLightmap,'Canyon baked lightmap lost');
        const expected=plans[key]||[];
        insist(data.bindings.length===expected.length,'Wrong binding count '+key);
        for(const spec of expected){
          const b=data.bindings.find(v=>v.id===spec.id&&v.target===spec.target);
          insist(b&&b.stem===spec.stem&&b.count===spec.count&&b.hasUV&&b.hasLightmapUV&&b.repeat===spec.repeat&&
            Math.abs(b.normalLevel-spec.normalLevel)<.001,'Binding/mesh contract '+key+'/'+spec.id);
          insist(b.originalReady&&b.lightmapUnchanged,'Fallback or lightmap lost '+spec.id);
          const failed=state==='fallback'||(partial&&spec.target==='towers');
          if(failed){
            insist(b.status==='fallback'&&!b.albedo&&!b.normal&&b.originalBound&&b.color===b.originalColor&&
              same(b.normalFlags,b.originalNormalFlags),'Fallback appearance '+spec.id);
            continue;
          }
          insist(b.status==='textured','Unexpected binding status '+spec.id+'/'+b.status);
          const roles=quality==='low'?['albedo']:['albedo','normal'];
          for(const role of roles){
            const t=b[role],suffix=role==='albedo'?'alb':'nrm';
            insist(t?.ready&&t.inScene&&t.cached&&t.width===512&&t.height===512&&
              t.name.includes('/'+spec.stem+'-'+suffix+'.')&&t.name.endsWith('.'+format)&&
              t.repeat.every(v=>v===spec.repeat)&&t.gamma===(role==='albedo'),'Map contract '+spec.id+'/'+role);
          }
          insist(b.albedoBound,'Albedo not bound '+spec.id);
          if(quality==='low')insist(!b.normal&&!b.bump,'LOW must remain albedo only');
          else insist(b.normalBound&&Math.abs(b.normal.level-spec.normalLevel)<.001&&
            same(b.normalFlags,[false,true]),'Normal contract '+spec.id);
          insist(b.color===(spec.tint||b.originalColor),'Material tint changed '+spec.id);
        }
        insist(!data.attempts.some(x=>x.result==='binding-error'),'Unexpected binding error');
        if(quality==='low')insist(!data.attempts.some(x=>x.role==='nrm'),'LOW requested normal maps');
        return data;
      };
      const budget = (row,baseline,candidate,control,drawProof=true) => {
        const owned=new Set(candidate.ownedIds);
        insist(candidate.ownedTextures===owned.size&&owned.size===plans[row.key].length*(quality==='low'?1:2),'Owned map count');
        const remaining=candidate.cache.filter(t=>!owned.has(t.id));
        insist(same(remaining,baseline.cache.filter(t=>!owned.has(t.id))),'Original cache identities changed');
        insist(same(candidate.cache,control.cache),'Control cache identities changed');
        for(const k of ['meshes','vertices','indices','materials','rt','geometry','materialOwners','lighting'])
          insist(same(baseline[k],candidate[k])&&same(baseline[k],control[k]),'Scene contract changed '+k);
        if(drawProof)for(const k of ['draws','passes','pixels']){
          insist(baseline[k]>0&&candidate[k]<=baseline[k]*1.10&&control[k]<=baseline[k]*1.10&&
            candidate.peak[k]<=baseline.peak[k]*1.10&&control.peak[k]<=baseline.peak[k]*1.10,'Render budget '+k);
        }
        const base={textures:baseline.textures-baseline.ownedTextures,
          cachedTextures:baseline.cache.length-baseline.ownedIds.length,
          texturePixels:baseline.texturePixels-baseline.ownedPixels};
        insist(base.textures>0&&base.cachedTextures>0&&base.texturePixels>0,'Invalid derived baseline');
        row.resourceBaseline={kind:'derived-excluding-exact-ready-owned-maps',...base};
        const countException=row.key==='giedi'&&quality==='med';
        if(countException){
          insist(base.textures===37&&candidate.textures===41&&candidate.ownedTextures===4,'Giedi count outside approved 37 -> 41');
          insist(witness&&witness.textures===37&&witness.texturePixels===base.texturePixels,'Missing actual Giedi cold-missing witness');
          row.countApproval={baseline:37,candidate:41,percent:100*4/37,scope:'Giedi MED only'};
        }else insist(candidate.textures<=base.textures*1.10,'Scene texture count budget');
        insist(candidate.cache.length<=base.cachedTextures*1.10,'Cached texture count budget');
        insist(candidate.texturePixels<=base.texturePixels*1.10,'Texture pixel budget');
        insist(baseline.ownedTextures===candidate.ownedTextures&&control.ownedTextures===candidate.ownedTextures&&
          baseline.textures===candidate.textures&&control.textures===candidate.textures,'Unexpected retained textures');
      };
      const one = async (key,kind,work) => {
        insist(Date.now()-started<limit,'MAT-03 evidence deadline; remaining cases are incomplete');
        const row={key,kind,quality,width,height,dpr:3,startedAt:new Date().toISOString()};
        const errorStart=pageErrors.length;let fatal=null;activeCase={row,stopped:false,cleanupPromise:null};rows.push(row);save();
        try {
          const remaining=limit-(Date.now()-started);
          await bounded(quality+'/'+key+'/'+kind,()=>work(row),Math.min(quality==='high'?240000:120000,remaining));
          insist(pageErrors.length===errorStart,'Browser errors '+pageErrors.slice(errorStart).join('; '));
        }catch(error){row.error=String(error?.message||error);failures.push(quality+'/'+key+'/'+kind+': '+row.error);
          if(error?.mat03Timeout||error?.name==='TimeoutError')fatal=error;}
        finally{
          activeCase.stopped=true;
          try{const disposed=await exitBattle();if(disposed)row.lifecycle=disposed;}
          catch(error){
            cleanupUnresolved=true;fatal=error;
            row.disposeError=String(error?.message||error);failures.push('disposal '+quality+'/'+key+': '+row.disposeError);
            row.cleanup=await bounded('Cleanup trace',()=>p.evaluate(()=>window.__mat03?.cleanup||null),Math.max(1,Math.min(2000,limit-(Date.now()-started))))
              .catch(traceError=>({unavailable:String(traceError?.message||traceError)}));
          }
          for(const request of held.splice(0))await request.abort().catch(()=>{});
          row.elapsedMs=Date.now()-Date.parse(row.startedAt);save();
          console.log((row.error||row.disposeError?'FAIL':'PASS')+' MAT-03 '+quality+'/'+key+'/'+kind+' '+row.elapsedMs+'ms');
        }
        if(fatal)throw fatal;
        return row;
      };
      const requestProof = (list,key) => {
        for(const spec of plans[key])for(const role of quality==='low'?['alb']:['alb','nrm'])for(const ext of ['ktx2','jpg'])
          insist(list.some(x=>x.url.includes('/'+spec.stem+'-'+role+'.')&&x.url.endsWith('.'+ext)),'Missing observed request '+spec.stem+'/'+role+'/'+ext);
      };
      try {
        await p.setViewport({width,height,deviceScaleFactor:3,isMobile:PHONE,hasTouch:PHONE,isLandscape:true});
        await p.emulateTimezone('Europe/Moscow');await p.setCacheEnabled(false);await p.setRequestInterception(true);
        await p.evaluateOnNewDocument((save,quality)=>{
          const s=JSON.parse(save),now=new Date(),y=now.getFullYear(),m=String(now.getMonth()+1).padStart(2,'0'),d=String(now.getDate()).padStart(2,'0');
          s.login={m:y+'-'+m,n:1,last:y+'-'+m+'-'+d};
          localStorage.setItem('dune-goh-v1',JSON.stringify(s));localStorage.setItem('dune-gfx',JSON.stringify({p:quality,auto:0}));localStorage.setItem('dune-cine-off','true');
          try{Object.defineProperty(navigator,'serviceWorker',{value:undefined});}catch{}
          let seed=12345;Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return(seed>>>0)/4294967296;};
          window.__arenaMatStats={draws:0,passes:0,pixels:0,seg:false};
          for(const C of [window.WebGLRenderingContext,window.WebGL2RenderingContext])if(C){
            const pr=C.prototype,vp=pr.viewport,bf=pr.bindFramebuffer;
            pr.viewport=function(x,y,w,h){this.__matArea=w*h;window.__arenaMatStats.seg=false;return vp.call(this,x,y,w,h);};
            pr.bindFramebuffer=function(t,f){if(t!==0x8CA8)window.__arenaMatStats.seg=false;return bf.call(this,t,f);};
            for(const name of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']){
              const draw=pr[name];if(!draw)continue;
              pr[name]=function(...args){const s=window.__arenaMatStats;s.draws++;if(!s.seg){s.seg=true;s.passes++;s.pixels+=this.__matArea||0;}return draw.apply(this,args);};
            }
          }
        },LATE,quality);
        await p.goto(SRV.url(path.basename(html)),{waitUntil:'load',timeout:60000});
        await p.waitForFunction(()=>{try{const s=start.writerLifecycle();return s.armed&&!s.blocked&&s.writer.status==='owned'&&
          !document.getElementById('splash')&&!document.querySelector('.ui03-calendar-overlay');}catch{return false;}},{timeout:30000});
        insist(await p.evaluate(async()=>await loadB3()),'WebGL unavailable');
        insist(requests.length===0,'Arena maps entered 3D bootstrap');
        insist(pageErrors.length===0,'Startup browser errors '+pageErrors.join('; '));
        await p.evaluate(()=>{
          const lab=window.__mat03={ids:new WeakMap(),serial:0,current:null,frozen:null};
          // Runtime hostKick runs every 400 ms. Keep this instance stopped until
          // exitBattle restores its exact start property; do not alter runtime.
          lab.freezeEngine=host=>{
            if(lab.frozen)throw Error('Engine already frozen');
            const f={host,descriptor:Object.getOwnPropertyDescriptor(host,'start'),blockedStarts:0};
            f.start=()=>{f.blockedStarts++;};
            host.stop();lab.frozen=f;
            Object.defineProperty(host,'start',{value:f.start,writable:true,configurable:true});
          };
          lab.restoreEngine=()=>{
            const f=lab.frozen;if(!f)return;
            if(f.descriptor)Object.defineProperty(f.host,'start',f.descriptor);else delete f.host.start;
            lab.frozen=null;
          };
          lab.assertFrozen=()=>{
            const x=lab.current,f=lab.frozen;
            if(!x||!f||f.host!==x.host||x.host.running||x.host.start!==f.start)throw Error('Arena host freeze lost');
            if(x.a.scene.getFrameId()!==x.frameId)throw Error('Unowned arena frame between manual renders');
            return x;
          };
          lab.renderFrame=()=>{
            const x=lab.assertFrozen(),before=x.frameId;
            x.a.scene.render();x.a.engine._gl.finish();
            const after=x.a.scene.getFrameId();
            if(after!==before+1)throw Error('Manual scene frame did not advance exactly once');
            x.frameId=after;return {frameBefore:before,frameAfter:after};
          };
          lab.id=object=>{if(!object)return null;if(!lab.ids.has(object))lab.ids.set(object,++lab.serial);return lab.ids.get(object);};
          lab.hash=data=>{
            if(!data)return null;
            const typed=ArrayBuffer.isView(data)?data:new Float64Array(data), bytes=new Uint8Array(typed.buffer,typed.byteOffset,typed.byteLength);
            let h=2166136261;for(const byte of bytes)h=Math.imul(h^byte,16777619);
            return bytes.length+':'+(h>>>0).toString(16);
          };
          lab.cache=engine=>{
            const owners=new Map();
            for(const scene of engine.scenes)for(const texture of scene.textures){
              const internal=texture.getInternalTexture?.();if(!internal)continue;
              const list=owners.get(internal)||[];list.push({scene:scene.uniqueId,texture:texture.uniqueId,name:texture.name,ready:texture.isReady()});owners.set(internal,list);
            }
            return engine.getLoadedTexturesCache().map(t=>({id:lab.id(t),url:t.url||'',source:t.source,width:t.width,height:t.height,
              ready:t.isReady,refs:t._references,owners:(owners.get(t)||[]).sort((a,b)=>a.scene-b.scene||a.texture-b.texture)})).sort((a,b)=>a.id-b.id);
          };
          lab.sample=(count,warm=2)=>{
            const x=lab.assertFrozen(),a=x.a,s=a.scene,gl=a.engine._gl,frameStart=x.frameId;
            for(let i=0;i<warm;i++)lab.renderFrame();
            const samples=[];
            for(let i=0;i<count;i++){
              window.__arenaMatStats={draws:0,passes:0,pixels:0,seg:false};
              const start=performance.now(),frame=lab.renderFrame();
              samples.push({...window.__arenaMatStats,ms:performance.now()-start,...frame});
            }
            const own=[...new Set(x.bindings.flatMap(b=>[b.albedo,b.normal]).filter(Boolean))];
            if(own.some(t=>!t.isReady()||!s.textures.includes(t)))throw Error('Owned map not ready/registered');
            const internals=[...new Set(own.map(t=>t.getInternalTexture()).filter(Boolean))];
            const targets=new Set(x.bindings.map(b=>b.material));
            const meshes=[...new Set([a.ground,...s.meshes.filter(m=>targets.has(m.material))])];
            const geometry=meshes.map(m=>({id:m.uniqueId,material:m.material.uniqueId,
              buffers:['position','normal','uv','uv2','color'].map(k=>[k,lab.hash(m.getVerticesData(k))]),indices:lab.hash(m.getIndices())})).sort((a,b)=>a.id-b.id);
            const vector=v=>v?.asArray?.()||null, color=c=>c?.asArray?.()||null;
            const lighting={lights:s.lights.map(l=>({id:l.uniqueId,intensity:l.intensity,diffuse:color(l.diffuse),specular:color(l.specular),
              position:vector(l.position),direction:vector(l.direction),ground:color(l.groundColor)})),
              camera:{position:vector(a.camera.position),target:vector(a.camera.getTarget()),fov:a.camera.fov},
              image:{exposure:s.imageProcessingConfiguration.exposure,contrast:s.imageProcessingConfiguration.contrast,
                tone:s.imageProcessingConfiguration.toneMappingType,enabled:s.imageProcessingConfiguration.toneMappingEnabled}};
            return {samples,frameProof:{start:frameStart,end:x.frameId,warm,measured:count,hostRunning:x.host.running,blockedStarts:lab.frozen.blockedStarts},
              meshes:s.meshes.length,vertices:s.meshes.reduce((n,m)=>n+m.getTotalVertices(),0),
              indices:s.meshes.reduce((n,m)=>n+m.getTotalIndices(),0),materials:s.materials.length,rt:s.customRenderTargets.length,
              textures:s.textures.length,texturePixels:s.textures.reduce((n,t)=>n+t.getSize().width*t.getSize().height,0),
              ownedTextures:own.length,ownedIds:internals.map(lab.id).sort((a,b)=>a-b),
              ownedPixels:own.reduce((n,t)=>n+t.getSize().width*t.getSize().height,0),cache:lab.cache(a.engine),
              geometry,materialOwners:s.meshes.map(m=>[m.uniqueId,m.material?.uniqueId||null]).sort((a,b)=>a[0]-b[0]),lighting,
              renderer:gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL||gl.RENDERER)};
          };
        });
        const measured = async count => {
          const result=await sample(count,0); // Readiness and stable baseline already cover warmup; keep all 12 measured frames.
          insist(result.samples.length===count,'Incomplete measured frames');
          result.peak={};
          if(count)for(const k of ['draws','passes','pixels']){const values=result.samples.map(s=>s[k]);result[k]=mean(values);result.peak[k]=Math.max(...values);}
          if(count)result.syncMedianMs=result.samples.map(s=>s.ms).sort((a,b)=>a-b)[Math.floor(count/2)];
          return result;
        };
        // A genuine missing-asset scene supplies the actual Giedi MED count
        // before any successful JPEG decode in this context.
        if(quality==='med')await one('giedi','cold-missing',async row=>{
          mode='missing';const start=requests.length;
          row.state=await launchArena('giedi');insist(row.state==='fallback','Cold missing state');
          row.bindings=await inspect('giedi',row.state);row.requests=requests.slice(start);requestProof(row.requests,'giedi');
          row.baseline=await stable(row);witness=row.baseline;
          insist(witness.textures===37&&witness.ownedTextures===0,'Giedi actual original count must be 37');
        });
        mode='normal';
        for(const key of fullKeys)await one(key,'paired-12-frame',async row=>{
          row.state=await phase(row,'launch',()=>launchArena(key));insist(row.state==='textured','Candidate state '+row.state);
          row.bindings=await phase(row,'bindings',()=>inspect(key,row.state));
          await phase(row,'original-ready',()=>variant('original'));
          const prewarm=await phase(row,'baseline-stable',()=>stable(row));
          row.baseline=await phase(row,'baseline-12-frames',()=>measured(12));
          insist(same(prewarm.cache,row.baseline.cache),'Measured baseline changed stabilized cache identities');
          await phase(row,'baseline-capture',()=>capture(row,'baseline'));
          const afterCapture=await phase(row,'baseline-cache',()=>sample(0,0));
          insist(same(afterCapture.cache,row.baseline.cache),'Baseline capture changed cache identities');
          await phase(row,'candidate-ready',()=>variant('candidate'));
          row.candidate=await phase(row,'candidate-12-frames',()=>measured(12));
          await phase(row,'candidate-capture',()=>capture(row,'candidate'));
          await phase(row,'control-ready',()=>variant('original'));
          row.control=await phase(row,'control-12-frames',()=>measured(12));
          budget(row,row.baseline,row.candidate,row.control);
          await phase(row,'candidate-rebound',async()=>{await variant('candidate');await inspect(key,'textured');});
          row.boundDisposalRequired=true;
        });
        for(const key of quickKeys)await one(key,'high-binding-frame',async row=>{
          row.state=await launchArena(key);insist(row.state==='textured','HIGH quick candidate state');
          row.bindings=await inspect(key,row.state);row.candidate=await sample(0);
          await variant('original');row.original=await sample(0);
          for(const k of ['geometry','materialOwners','lighting','textures','texturePixels'])
            insist(same(row.candidate[k],row.original[k]),'HIGH quick contract changed '+k);
          insist(same(row.candidate.cache,row.original.cache),'HIGH quick cache changed');
          await variant('candidate');await inspect(key,'textured');row.control=await sample(0);
          budget(row,row.original,row.candidate,row.control,false);await capture(row,'candidate');
          row.boundDisposalRequired=true;row.coverage='bindings/profile/UV/lightmap/count/cache/frame; no repeated 12-frame A/B';
        });
        if(quality==='med'){
          for(const key of ['desert','court'])await one(key,'negative-scope',async row=>{
            mode='normal';const start=requests.length;
            row.state=await launchArena(key);insist(row.state==='not-scoped','Unexpected material scope');
            row.bindings=await inspect(key,row.state);insist(requests.length===start,'Maps requested outside approved scope');
          });
          // Retain the accepted Canyon fallback contract as well as exercising
          // the new two-binding Giedi path. No screenshots or 12-frame repeats.
          for(const [kind,fault,state] of [['cold-missing','missing','fallback'],['jpeg','jpeg','textured'],['warm-missing','missing','fallback']]){
            await one('canyon',kind,async row=>{
              mode=fault;const start=requests.length;
              row.state=await launchArena('canyon');insist(row.state===state,'Canyon fallback state '+kind);
              row.bindings=await inspect('canyon',state,kind==='jpeg'?'jpg':'ktx2');
              row.requests=requests.slice(start);requestProof(row.requests,'canyon');
              row.resources=await p.evaluate(()=>{
                const x=window.__mat03.current,s=x.a.scene;
                const own=[...new Set(x.bindings.flatMap(b=>[b.albedo,b.normal]).filter(Boolean))];
                return {textures:s.textures.length,texturePixels:s.textures.reduce((n,t)=>n+t.getSize().width*t.getSize().height,0),ownedTextures:own.length};
              });
              const b=row.bindings.bindings[0];
              if(state==='fallback')insist(!b.diffuse&&!b.bump,'Canyon fallback must be original null/null');
              if(kind==='cold-missing')canyonWitness=row.resources;
              const expected=kind==='jpeg'?2:0;
              insist(canyonWitness&&row.resources.ownedTextures===expected&&
                row.resources.textures===canyonWitness.textures+expected&&
                row.resources.texturePixels===canyonWitness.texturePixels+expected*512*512,'Canyon fallback resources');
              if(state==='textured')row.boundDisposalRequired=true;
            });
          }
          for(const [kind,fault,state] of [['jpeg','jpeg','textured'],['warm-missing','missing','fallback'],['partial-albedo','partial','partial']]){
            await one('giedi',kind,async row=>{
              mode=fault;const start=requests.length;
              row.state=await launchArena('giedi');insist(row.state===state,'Fallback state '+kind);
              row.bindings=await inspect('giedi',state,kind==='jpeg'?'jpg':'ktx2',kind==='partial-albedo');
              row.requests=requests.slice(start);
              if(kind!=='partial-albedo')requestProof(row.requests,'giedi');
              row.resources=await sample(0);
              const expected=kind==='jpeg'?4:kind==='partial-albedo'?2:0;
              insist(row.resources.ownedTextures===expected&&row.resources.textures===37+expected,'Fallback retained texture count');
              insist(witness&&row.resources.texturePixels===witness.texturePixels+expected*512*512,'Fallback texture pixel count');
              if(kind==='partial-albedo'){
                insist(row.bindings.attempts.some(a=>a.id==='industrialPanel'&&a.role==='nrm'&&a.result==='ready'),'Unused normal was not actually decoded');
                insist(row.requests.some(x=>x.url.includes('/arena-industrial-panel-alb.')&&x.url.endsWith('.jpg')),'Partial JPEG failure not observed');
                row.unusedNormalDisposed=true;
              }
              if(state!=='fallback')row.boundDisposalRequired=true;
            });
          }
          for(const key of ['cave','caladan','cave'])await one(key,'re-entry',async row=>{
            mode='normal';row.state=await launchArena(key);insist(row.state==='textured','Re-entry failed');
            row.bindings=await inspect(key,row.state);row.resources=await sample(0);
            insist(row.resources.ownedTextures===2,'Re-entry ownership count');
            row.boundDisposalRequired=true;
          });
          await one('giedi','pending-cancel',async row=>{
            mode='hold';const start=requests.length;
            await launchArena('giedi',false);
            for(let i=0;i<100&&held.length<4;i++)await sleep(20);
            row.requests=requests.slice(start);
            insist(held.length===4,'Expected four pending Giedi maps');
            row.lifecycle=await exitBattle();
            insist(row.lifecycle?.settled==='cancelled','Pending task did not cancel');
          });
          await one('giedi','mixed-bound-pending-cancel',async row=>{
            mode='hold-panel';const start=requests.length;
            await launchArena('giedi',false);
            await p.waitForFunction(()=>BT?.arena?._arenaMaterialBindings?.some(b=>b.target==='ground'&&b.status==='textured'),{timeout:20000});
            for(let i=0;i<100&&held.length<2;i++)await sleep(20);
            row.requests=requests.slice(start);
            insist(held.length===2,'Expected two pending panel maps');
            row.states=await p.evaluate(()=>BT.arena._arenaMaterialBindings.map(b=>({target:b.target,status:b.status})));
            insist(row.states.some(b=>b.target==='towers'&&b.status==='pending'),'Panel binding must remain pending');
            row.lifecycle=await exitBattle();
            insist(row.lifecycle?.settled==='cancelled'&&row.lifecycle.wasBound&&row.lifecycle.owned===2,'Mixed bound/pending cancellation failed');
            row.boundDisposalRequired=true;
          });
        }
        for(const row of rows.filter(r=>r.quality===quality&&r.boundDisposalRequired))
          if(!row.lifecycle?.wasBound){row.error=row.error||'Bound-map disposal not exercised';failures.push(quality+'/'+row.key+': bound disposal missing');}
        insist(pageErrors.length===0,'Profile browser errors '+pageErrors.join('; '));
      }catch(error){
        profileFailed=true;
        const message=String(error?.message||error);failures.push(quality+': '+message);
        rows.push({quality,kind:'profile-failure',error:message});save();
      }finally{
        for(const request of held.splice(0))await request.abort().catch(()=>{});
        await bounded('Profile context close',()=>ctx.close(),10000).catch(error=>{cleanupUnresolved=true;failures.push(quality+': '+error.message);});
        save();
      }
      if(cleanupUnresolved||(profileFailed&&Date.now()-started>=limit))break;
    }
    const expected=PHONE?12:2, completed=rows.filter(r=>r.kind==='paired-12-frame'&&!r.error&&!r.disposeError).length;
    const firstFailure=failures.length?'; first failure: '+failures[0]:'';
    insist(completed===expected,'Incomplete paired evidence '+completed+'/'+expected+firstFailure);
    if(!PHONE)insist(rows.filter(r=>r.kind==='high-binding-frame'&&!r.error&&!r.disposeError).length===4,'Incomplete HIGH quick frames'+firstFailure);
    if(failures.length)throw Error(failures.join('; '));
  }finally{save();}
}
const matRelease=JSON.parse(fs.readFileSync(path.resolve(HERE,'../../version.json'),'utf8')).v===190;
if(OUT&&(has('--arena-material-ab')||(matRelease&&process.env.GITHUB_EVENT_NAME==='pull_request'&&has('--resource-strict')))){
  if(!page.isClosed())await page.close();
  try{await arenaMaterialEvidence();}catch(e){errors.push('MAT-03 A/B: '+String(e.message));}
}

await browser.close();

const last = cycles[cycles.length - 1], first = cycles[0];
const growth = resourceGrowth(cycles);
const maxCtx = Math.max(...cycles.flatMap(c => [c.camp.contexts, c.hero.contexts, c.battle.contexts, c.after.contexts]));
const crit = {
  'один WebGL-контекст': maxCtx === 1,
  'нет компиляций после wake': cycles.every(c => c.compilesAfterWake === 0),
  'листание героев без компиляций': cycles.every(c => !c.heroNavCompiles),
  'лагерь ↔ бой ≤ 400 мс': cycles.every(c => c.enterMs >= 0 && c.enterMs <= 400 && c.exitMs >= 0 && c.exitMs <= 400),
  'нет роста meshes/textures': growth.ok,
  'нет ошибок консоли': errors.length === 0,
};
const res = { html: path.basename(html), mode: PHONE ? 'phone' : 'desktop', engineVersion: coreVersion, decoderVersion, textureProof, cycles: CYCLES, start, maxCtx, growth, crit, errors: errors.slice(0, 20), cycleData: cycles };
console.log(`\n${res.mode}: контекстов макс ${maxCtx}; meshes ${first.after.meshes}→${last.after.meshes}, textures ${first.after.textures}→${last.after.textures}, materials ${first.after.materials}→${last.after.materials}; ошибок ${errors.length}`);
console.log('Resource samples after warm-up:', JSON.stringify(growth));
for (const [k, v] of Object.entries(crit)) console.log(`${v ? 'PASS' : 'FAIL'} ${k}`);
if (errors.length) console.log(errors.slice(0, 5).join('\n'));
if (OUT) { fs.mkdirSync(path.dirname(OUT), { recursive: true }); fs.writeFileSync(OUT, JSON.stringify(res, null, 1)); }
await browser.close(); await SRV.close();   // фаза 5: иначе HTTP-сервер держит процесс
if (has('--strict') && Object.values(crit).some(v => !v)) process.exit(1);

if (has('--resource-strict') && ['один WebGL-контекст', 'нет роста meshes/textures', 'нет ошибок консоли'].some(k => !crit[k])) process.exitCode = 1;

