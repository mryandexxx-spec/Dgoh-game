// 3D-смоук (фаза 3b, шаг 1): реальный WebGL (SwiftShader), цикл лагерь → окно героя → бой → выход ×N.
//   node tests/smoke/3d.mjs <game.html> [--cycles 5] [--phone] [--shots dir] [--out file.json] [--chrome path] [--strict] [--resource-strict] [--gfx high|med|low] [--scene canyon|court|ruins…]
//   node tests/smoke/3d.mjs <game.html> --tti 5 [--phone] [--net wifi|4g|none] [--cpu 3] — время до интерактивного лобби (фаза 4, шаг 5):
//     папка страницы отдаётся по HTTP с gzip, каждый прогон — новый контекст без кэша; медиана: lobby (появилось лобби), tti (setTimeout(0) после него),
//     b3 (готов Babylon), camp3d (смонтирован 3D-лагерь), load; плюс размер страницы и чанка
// Метрики: живые WebGL-контексты (после gc), сумма scene.meshes/textures/materials по всем движкам, gpuTex — внутренние текстуры движка (без сцены Baker — камера 'bc'),
// линковки шейдеров в бою после «пробуждения» арены, время входа в бой / возврата в лагерь (до первого кадра),
// ошибки консоли. Критерии фазы 3b печатаются как PASS/FAIL; --strict → код выхода 1 при FAIL.
import fs from 'node:fs';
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
// MAT-02: release-specific paired real battle frames in existing 3D jobs.
// Manual --arena-material-ab is available for future catalog work.
async function arenaMaterialEvidence() {
  const rows = [], failures = [], profiles = PHONE ? [['med',844,390],['low',667,375]] : [['high',960,600]];
  const mean = a => a.reduce((n,x)=>n+x,0)/a.length;
  const median = a => a.slice().sort((x,y)=>x-y)[Math.floor(a.length/2)];
  const output = path.dirname(OUT);
  try {
    for (const [quality,width,height] of profiles) {
      const row={quality,width,height,variants:[]};
      rows.push(row);
      const ctx = await browser.createBrowserContext(), p = await ctx.newPage(), pageErrors=[];
      let mode='normal', requests=[], held=[];
      try {
        await p.setViewport({width,height,deviceScaleFactor:3,isMobile:PHONE,hasTouch:PHONE,isLandscape:true});
        await p.emulateTimezone('Europe/Moscow'); await p.setCacheEnabled(false);
        await p.setRequestInterception(true);
        p.on('request',r=>{
          const u=r.url(), rock=u.includes('/arena-rock-2-');
          if(rock){requests.push(u);if(mode==='delay'){held.push(r);return;}
            if(mode==='missing'||(mode==='jpeg'&&u.includes('.ktx2')))return r.abort().catch(()=>{});
          }
          return (/^(file|data|blob):|^http:\/\/127\.0\.0\.1:/.test(u)?r.continue():r.abort()).catch(()=>{});
        });
        p.on('pageerror',e=>pageErrors.push(e.message));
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
            for(const n of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']){
              const f=pr[n];if(!f)continue;
              pr[n]=function(...args){const s=window.__arenaMatStats;s.draws++;if(!s.seg){s.seg=true;s.passes++;s.pixels+=this.__matArea||0;}return f.apply(this,args);};
            }
          }
        },LATE,quality);
        await p.goto(SRV.url(path.basename(html)),{waitUntil:'load',timeout:60000});
        await p.waitForFunction(()=>{try{const s=start.writerLifecycle();return s.armed&&!s.blocked&&s.writer.status==='owned';}catch{return false;}},{timeout:30000});
        if(!await p.evaluate(async()=>await loadB3()))throw Error('WebGL unavailable');
        await sleep(500);
        if(requests.length)throw Error('Arena maps entered 3D bootstrap');
        const launchArena=async key=>{
          await p.evaluate(key=>{
            closeInfo(true);closeOverlay();S.skipDlg=true;
            launch({mode:'camp',dlg:false,scene:key,i:0,title:'Material integration',desert:false,squad:['leto','paul','jessica','duncan','gurney'],enemy:['baron','feyd','rabban','piter','trooper'].map(id=>enemyProg(id,85,false))});
            clearTimeout(BT.timer);BT.auto=false;const u=BT.B.units.find(x=>x.def.id==='paul');BT.waiting=u;BT.B.active=u;BT.B.actor=u.uid;ensureCur(BT.B,u);renderBattle();
          },key);
          await p.waitForFunction(key=>BT?.arena?.key===key&&BT.arena.scene.getFrameId()>0&&Object.keys(BT.arena.units).length===10,{timeout:45000},key);
        };
        const status=()=>p.evaluate(async()=>{
          const a=BT.arena,m=a._arenaRockMaterial;
          const state=await Promise.race([a._arenaMaterialTask||Promise.resolve('not-scoped'),new Promise((_,reject)=>setTimeout(()=>reject(Error('Optional material deadline')),55000))]);
          return {state,profile:gfx(a.small).level,albedo:m?.diffuseTexture?.name||null,normal:m?.bumpTexture?.name||null,
            normalLevel:m?.bumpTexture?.level||null,repeat:m?.diffuseTexture?.uScale||null,ready:!!m?.diffuseTexture?.isReady(),
            ground:a.ground.material.diffuseTexture?.name,rocks:m?a.scene.meshes.filter(x=>x.material===m).length:0,lightmap:!!a.ground.material.lightmapTexture,
            attempts:a._arenaMaterialAttempts||[]};
        });
        const exitBattle=async()=>{
          const result=await p.evaluate(async()=>{
            const a=BT.arena,engine=a.engine;
            const owned=a.scene.textures.filter(t=>String(t.name||'').includes('arena-rock-2-')).map(t=>t.getInternalTexture()).filter(Boolean);
            leaveBattle();closeInfo(true);closeOverlay();view='lobby';render();
            const settled=await Promise.race([a._arenaMaterialTask||Promise.resolve('not-scoped'),new Promise((_,reject)=>setTimeout(()=>reject(Error('Cancellation timeout')),5000))]);
            return {settled,disposed:!a.alive&&a.scene.isDisposed,remaining:engine.getLoadedTexturesCache().filter(t=>owned.includes(t)||String(t.url||'').includes('arena-rock-2-')).length};
          });
          if(!result.disposed||result.remaining!==0)throw Error('Arena texture ownership '+JSON.stringify(result));
          return result;
        };
        await launchArena('canyon');
        const loaded=row.loaded=await status();
        if(loaded.state!=='textured'||loaded.profile!==quality||!loaded.ready||!loaded.albedo?.includes('.ktx2')||loaded.rocks!==12||loaded.repeat!==3||
            (quality==='low'?loaded.normal!==null:(!loaded.normal?.includes('.ktx2')||Math.abs(loaded.normalLevel-.40)>.001))||
            !loaded.ground||loaded.ground.includes('arena-rock-2-'))throw Error('Approved map binding '+JSON.stringify(loaded));
        if(quality!=='high'&&!loaded.lightmap)throw Error('Canyon baked lightmap lost');
        await p.waitForFunction(()=>Object.values(BT.arena.units).filter(o=>['paul','jessica'].includes(o.def.id)).every(o=>o.root._clipRest&&o.root.getChildMeshes().filter(m=>m.skeleton).every(m=>(m.material.diffuseTexture||m.material.albedoTexture)?.isReady())),{timeout:45000});
        await p.evaluate(async()=>{
          const a=BT.arena,host=curHost();if(!host?.running||document.querySelector('.ui03-calendar-overlay'))throw Error('Obscured arena');
          await a.scene.whenReadyAsync();host.stop();
          const m=a._arenaRockMaterial;window.__mat02={a,host,m,alb:m.diffuseTexture,nrm:m.bumpTexture,ground:a.ground.material.diffuseTexture,lightmap:a.ground.material.lightmapTexture};
        });
        const variants=row.variants;
        for(const label of ['candidate','baseline','control-return']){
          const metrics=await p.evaluate(async label=>{
            const {a,m,alb,nrm,ground,lightmap}=window.__mat02,s=a.scene,gl=a.engine._gl;
            m.diffuseTexture=label==='baseline'?null:alb;m.bumpTexture=label==='baseline'?null:nrm;
            await Promise.race([s.whenReadyAsync(),new Promise((_,reject)=>setTimeout(()=>reject(Error('Shader readiness timeout')),30000))]);
            for(let i=0;i<4;i++){s.render();gl.finish();}
            const samples=[];
            // All profiles refresh shadows every 2 frames. Measure six full
            // periods, not an odd median whose value depends on phase.
            for(let i=0;i<12;i++){window.__arenaMatStats={draws:0,passes:0,pixels:0,seg:false};const t=performance.now();s.render();gl.finish();samples.push({...window.__arenaMatStats,ms:performance.now()-t});}
            if(a.ground.material.diffuseTexture!==ground||a.ground.material.lightmapTexture!==lightmap)throw Error('Ground changed');
            const meshes=s.meshes.length,vertices=s.meshes.reduce((n,x)=>n+x.getTotalVertices(),0),indices=s.meshes.reduce((n,x)=>n+x.getTotalIndices(),0);
            const texturePixels=s.textures.reduce((n,t)=>n+t.getSize().width*t.getSize().height,0);
            const extraPixels=[alb,nrm].filter(Boolean).reduce((n,t)=>n+t.getSize().width*t.getSize().height,0);
            return {samples,meshes,vertices,indices,texturePixels,extraPixels,rt:s.customRenderTargets.length};
          },label);
          const variant={label,...metrics,peak:{}};
          for(const k of ['draws','passes','pixels']){
            const samples=metrics.samples.map(s=>s[k]);variant[k]=mean(samples);variant.peak[k]=Math.max(...samples);
          }
          variant.ms=median(metrics.samples.map(s=>s.ms));
          variants.push(variant);
          if(label!=='control-return'){
            const frame=await p.evaluate(()=>{
              const a=window.__mat02.a,gl=a.engine._gl;a.scene.render();gl.finish();
              const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight,p=new Uint8Array(w*h*4);
              gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,p);
              const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d'),im=g.createImageData(w,h);
              for(let y=0;y<h;y++)im.data.set(p.subarray((h-y-1)*w*4,(h-y)*w*4),y*w*4);g.putImageData(im,0,0);
              return c.toDataURL('image/png').split(',')[1];
            });
            fs.writeFileSync(path.join(output,'smoke-arena-mat-'+quality+'-'+label+'-canvas.png'),Buffer.from(frame,'base64'));
            await p.screenshot({path:path.join(output,'smoke-arena-mat-'+quality+'-'+label+'.png')});
          }
        }
        const cand=variants[0],baseline=variants[1],control=variants[2];
        for(const k of ['draws','passes','pixels']){
          if(!cand[k]||!baseline[k]||cand[k]>baseline[k]*1.10||control[k]>baseline[k]*1.10||
             cand.peak[k]>baseline.peak[k]*1.10||control.peak[k]>baseline.peak[k]*1.10)
            throw Error('Arena resource budget '+quality+'/'+k+' '+JSON.stringify(variants.map(v=>({label:v.label,mean:v[k],peak:v.peak[k],samples:v.samples.map(s=>s[k])}))));
        }
        for(const k of ['meshes','vertices','indices','rt'])if(cand[k]!==baseline[k]||control[k]!==baseline[k])throw Error('Arena geometry/targets changed '+k);
        if(cand.extraPixels>(cand.texturePixels-cand.extraPixels)*.10)throw Error('Arena texture pixel budget');
        await p.evaluate(()=>{window.__mat02.host.start();delete window.__mat02;});
        row.lifecycle=await exitBattle();
        // One phone case covers genuine KTX2 failure, complete missing asset,
        // scope isolation, and departure while both map requests are pending.
        if(quality==='med'){
          // Cold JPEG path first; verify all four failed requests really occurred.
          mode='missing';let requestStart=requests.length;await launchArena('canyon');row.missing=await status();
          row.missingRequests=requests.slice(requestStart);
          if(row.missing.state!=='fallback'||row.missing.albedo||row.missing.normal||
             !['alb','nrm'].every(role=>['ktx2','jpg'].every(ext=>row.missingRequests.some(u=>u.includes('arena-rock-2-'+role+'.')&&u.endsWith('.'+ext)))))
            throw Error('Base fallback failed '+JSON.stringify({result:row.missing,requests:row.missingRequests}));
          await exitBattle();
          mode='jpeg';requestStart=requests.length;await launchArena('canyon');row.jpeg=await status();
          row.jpegRequests=requests.slice(requestStart);
          if(row.jpeg.state!=='textured'||!row.jpeg.albedo?.includes('.jpg')||!row.jpeg.normal?.includes('.jpg')||
             !['alb','nrm'].every(role=>['ktx2','jpg'].every(ext=>row.jpegRequests.some(u=>u.includes('arena-rock-2-'+role+'.')&&u.endsWith('.'+ext)))))
            throw Error('JPEG fallback failed '+JSON.stringify({result:row.jpeg,requests:row.jpegRequests}));
          await exitBattle();
          // Repeat the exact original regression AFTER the JPEG has decoded.
          mode='missing';requestStart=requests.length;await launchArena('canyon');row.warmMissing=await status();
          row.warmMissingRequests=requests.slice(requestStart);
          if(row.warmMissing.state!=='fallback'||row.warmMissing.albedo||row.warmMissing.normal||
             !['alb','nrm'].every(role=>['ktx2','jpg'].every(ext=>row.warmMissingRequests.some(u=>u.includes('arena-rock-2-'+role+'.')&&u.endsWith('.'+ext)))))
            throw Error('Warm base fallback failed '+JSON.stringify({result:row.warmMissing,requests:row.warmMissingRequests}));
          await exitBattle();
          mode='normal';const count=requests.length;await launchArena('giedi');row.scope=await status();
          if(row.scope.state!=='not-scoped'||requests.length!==count)throw Error('Material leaked into another arena');
          await exitBattle();
          mode='delay';await launchArena('canyon');
          for(let i=0;i<100&&!held.length;i++)await sleep(20);
          if(!held.length)throw Error('No pending map request to cancel');
          row.cancel=await exitBattle();
          if(row.cancel.settled!=='cancelled')throw Error('Departure did not cancel pending material');
          for(const req of held.splice(0))await req.abort().catch(()=>{});
        }
        if(pageErrors.length)throw Error('Browser errors '+pageErrors.join('; '));
      } catch(error) {
        row.error=String(error?.message||error);
        failures.push(quality+': '+row.error);
      } finally {for(const req of held)await req.abort().catch(()=>{});await ctx.close();}
    }
    if(failures.length)throw Error(failures.join('; '));
  } finally {fs.writeFileSync(path.join(output,'smoke-arena-mat-'+(PHONE?'phone':'desktop')+'.json'),JSON.stringify(rows,null,2));}
}
const matRelease=JSON.parse(fs.readFileSync(path.resolve(HERE,'../../version.json'),'utf8')).v===189;
if(OUT&&(has('--arena-material-ab')||(matRelease&&process.env.GITHUB_EVENT_NAME==='pull_request'&&has('--resource-strict')))){
  if(!page.isClosed())await page.close();
  try{await arenaMaterialEvidence();}catch(e){errors.push('MAT-02 A/B: '+String(e.message));}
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
const res = { html: path.basename(html), mode: PHONE ? 'phone' : 'desktop', cycles: CYCLES, start, maxCtx, growth, crit, errors: errors.slice(0, 20), cycleData: cycles };
console.log(`\n${res.mode}: контекстов макс ${maxCtx}; meshes ${first.after.meshes}→${last.after.meshes}, textures ${first.after.textures}→${last.after.textures}, materials ${first.after.materials}→${last.after.materials}; ошибок ${errors.length}`);
console.log('Resource samples after warm-up:', JSON.stringify(growth));
for (const [k, v] of Object.entries(crit)) console.log(`${v ? 'PASS' : 'FAIL'} ${k}`);
if (errors.length) console.log(errors.slice(0, 5).join('\n'));
if (OUT) { fs.mkdirSync(path.dirname(OUT), { recursive: true }); fs.writeFileSync(OUT, JSON.stringify(res, null, 1)); }
await browser.close(); await SRV.close();   // фаза 5: иначе HTTP-сервер держит процесс
if (has('--strict') && Object.values(crit).some(v => !v)) process.exit(1);

if (has('--resource-strict') && ['один WebGL-контекст', 'нет роста meshes/textures', 'нет ошибок консоли'].some(k => !crit[k])) process.exitCode = 1;
