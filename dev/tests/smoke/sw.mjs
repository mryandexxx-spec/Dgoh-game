// Смоук SW (фаза 5, шаг 4): обновление PWA на localhost, как на iPhone.
//   node tests/smoke/sw.mjs <A> <B> [<C>] [--chrome path]   — A, B, C — каталоги собранной PWA (dist/pwa или корень выкатки)
// A → (докачка) → B: новый SW ставится без 404, качает только изменённые файлы оболочки, ассеты и babylon3d.js — из старого кэша;
// открытая вкладка A продолжает работать; новая вкладка — версия B; докачка ничего не качает.
// B → C (C — с изменённым ассетом): качается ровно изменённый ассет; прежняя версия файла остаётся в кэше (предыдущее поколение).
// Затем «нет сети»: новая вкладка открывается из кэша, loadB3() → true, модели и клипы из кэша.
// Первая установка (новый профиль, C): install не качает ассеты, докачка заполняет кэш ассетов целиком, каждый ассет с сервера — один раз.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { serve } from '../lib/serve.mjs';

const require = createRequire(import.meta.url);
const puppeteer = require('puppeteer-core');
const args = process.argv.slice(2), opt = (k, d = null) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const [sourceA, B, C] = args.filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--chrome').map(d => path.resolve(d));
let A = sourceA;
const chrome = opt('--chrome') || process.env.CHROME_PATH || ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find(f => fs.existsSync(f));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const swVer = d => /const (?:VER = '|CACHE = 'dune-goh-)([0-9a-f]+)'/.exec(fs.readFileSync(path.join(d, 'sw.js'), 'utf8'))[1];
// фаза 5, шаг 5: список ассетов и ленивых (фолбэк-JPEG к KTX2) из sw.js — при обновлении качаются только новые неленивые
const swList = (d, k) => { const m = new RegExp(`const ${k} = (?:new Set\\()?(\\[[^\\]]*\\])`).exec(fs.readFileSync(path.join(d, 'sw.js'), 'utf8')); return m ? JSON.parse(m[1]) : []; };
// Infrastructure/docs-only changes can produce exactly the deployed cache version.
// Exercise a real cache-generation upgrade anyway, using a temporary baseline;
// the candidate and published root must remain byte-for-byte untouched.
if (swVer(A) === swVer(B)) {
  const sw = fs.readFileSync(path.join(A, 'sw.js'), 'utf8');
  const shell = JSON.parse(/const SHELL = (\{[^\n]*\});/.exec(sw)[1]);
  const old = swVer(A), fixtureVersion = (old[0] === '0' ? '1' : '0') + old.slice(1);
  const fixture = fs.mkdtempSync(path.join(os.tmpdir(), 'dune-sw-baseline-'));
  process.on('exit', () => fs.rmSync(fixture, { recursive: true, force: true }));
  for (const file of [...Object.keys(shell), ...swList(A, 'ASSETS')]) {
    const target = path.join(fixture, file);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.copyFileSync(path.join(A, file), target);
  }
  fs.writeFileSync(path.join(fixture, 'sw.js'), sw.replace("const VER = '" + old + "'", "const VER = '" + fixtureVersion + "'"));
  A = fixture;
  console.log(`Identical baseline/candidate cache: temporary baseline ${fixtureVersion} → actual candidate ${old}`);
}
let LOG = []; const srv = await serve(A, { onReq: (f, c) => LOG.push([f, c]) });
const url = p => srv.url(p).replace('127.0.0.1', 'localhost');   // SW регистрируется только на https или localhost
let fails = 0; const check = (ok, msg) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${msg}`); if (!ok) fails++; };
const browser = await puppeteer.launch({ executablePath: chrome, headless: true, args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const errs = [];
async function open(ctx = browser.defaultBrowserContext()) {
  const p = await ctx.newPage(); await p.setViewport({ width: 960, height: 600 });
  p.on('console', m => m.type() === 'error' && errs.push(m.text())); p.on('pageerror', e => errs.push(String(e)));
  await p.evaluateOnNewDocument(() => {
    try { localStorage.setItem('dune-cine-off', 'true'); } catch (e) {}
    window.__warm = null; navigator.serviceWorker && navigator.serviceWorker.addEventListener('message', e => { if (e.data && e.data.type === 'warm') window.__warm = e.data; });
  });
  await p.goto(url('index.html'), { waitUntil: 'load', timeout: 180000 }); return p;
}
const until = async (p, fn, max = 60000, arg) => { const t0 = Date.now(); while (Date.now() - t0 < max) { const v = await p.evaluate(fn, arg).catch(() => null); if (v) return v; await sleep(200); } return null; };
const cacheState = p => p.evaluate(async () => { const o = {}; for (const k of await caches.keys()) o[k] = (await (await caches.open(k)).keys()).map(q => new URL(q.url).pathname.slice(1)); return o; });
const ver = p => p.evaluate(() => (document.getElementById('appver') || {}).textContent || '');
const assetHits = () => LOG.filter(([f]) => f.startsWith('assets/'));

// 1. A: установка, докачка
let pa = await open();
await until(pa, () => navigator.serviceWorker.controller && caches.keys().then(k => k.length > 0));
// Wait for A's actual async asset warm-up instead of a fixed 6s timeout.
// On slow CI/SwiftShader, the older cache could still contain only 5/50 assets
// when we start the upgrade, falsely reporting 45 "unnecessary" B downloads.
const warmA = await until(pa, () => window.__warm && window.__warm.fetched + window.__warm.cached === window.__warm.total ? window.__warm : null, 120000);
check(!!warmA, `A initial asset warm completed before upgrade: ${JSON.stringify(warmA)}`);
if (warmA) {
  const stateA = await cacheState(pa);
  const expectedA = swList(A,'ASSETS').filter(p => !swList(A,'LAZY').includes(p));
  check(expectedA.every(p => (stateA['dune-goh-assets']||[]).includes(p)),
    `A initial cache contains all ${expectedA.length} non-lazy assets`);
}
const vA = swVer(A), vB = swVer(B);
console.log(`A: ${await ver(pa)}, controller ${await pa.evaluate(() => !!navigator.serviceWorker.controller)}, ${pa.url()}, кэши ${Object.keys(await cacheState(pa)).join(', ')}`);

// 2. A → B
LOG = []; srv.dir(B);
await pa.evaluate(() => navigator.serviceWorker.ready.then(r => r.update()));
await until(pa, v => caches.keys().then(ks => ks.includes('dune-goh-' + v) && !ks.some(k => /^dune-goh-[0-9a-f]+$/.test(k) && k !== 'dune-goh-' + v)), 120000, vB);
const stB = await cacheState(pa);
check(Object.keys(stB).includes('dune-goh-' + vB) && !Object.keys(stB).includes('dune-goh-' + vA), `A→B: кэш оболочки dune-goh-${vB}, старый удалён (${Object.keys(stB).join(', ')})`);
check(!LOG.some(([, c]) => c === 404), `A→B: без 404 (${LOG.filter(([, c]) => c === 404).map(x => x[0]).join(', ') || '—'})`);
const sameB3 = fs.readFileSync(path.join(A, 'babylon3d.js')).equals(fs.readFileSync(path.join(B, 'babylon3d.js')));   // изменённый чанк качается законно
const newB = new Set(swList(B, 'ASSETS').filter(f => !swList(A, 'ASSETS').includes(f) && !swList(B, 'LAZY').includes(f))), hitsB = new Set(assetHits().map(x => x[0]));
check([...hitsB].every(f => newB.has(f)) && [...newB].every(f => hitsB.has(f)) && !LOG.some(([f]) => (f === 'babylon3d.js' && sameB3) || (/\.woff2$|\.png$/.test(f) && !newB.has(f))),
  `A→B: скачаны ровно новые ассеты (${hitsB.size} из ${newB.size}), неизменённые шрифты/иконки не качались; прочие запросы: ${[...new Set(LOG.map(x => x[0]).filter(f => !f.startsWith('assets/')))].join(', ')}`);
check((stB['dune-goh-assets'] || []).length >= 30, `A→B: кэш ассетов — ${(stB['dune-goh-assets'] || []).length} записей (перенос из кэша A)`);
// старая вкладка: открыть героя, вернуться в лобби, 3D
const oldOk = await pa.evaluate(async () => { try { (0, eval)("closeInfo(true); closeOverlay(); view = 'lobby'; render(); openDetail('paul');"); await new Promise(r => setTimeout(r, 1500)); (0, eval)("closeInfo(true); closeOverlay(); view = 'lobby'; render();"); return await loadB3(); } catch (e) { return String(e); } });
check(oldOk === true, `старая вкладка A работает (герой → лобби, loadB3: ${oldOk})`);

// 3. новая вкладка B, докачка
LOG = [];
const pb = await open();
const wb = await until(pb, () => window.__warm, 30000);
check((await ver(pb)).includes(vB), `новая вкладка — ${await ver(pb)}`);
check(wb && wb.fetched === 0, `докачка в B: ${JSON.stringify(wb)}; ассетов с сервера ${assetHits().length}`);

let cName = null;
if (C) {   // 4. B → C: изменён один ассет
  const vC = swVer(C), listB = new Set(stB['dune-goh-assets']);
  LOG = []; srv.dir(C);
  await pb.evaluate(() => navigator.serviceWorker.ready.then(r => r.update()));
  await until(pb, v => caches.has('dune-goh-' + v).then(h => h && caches.keys().then(ks => ks.filter(k => /^dune-goh-[0-9a-f]+$/.test(k)).length === 1)), 120000, vC);
  const stC = await cacheState(pb), listC = new Set(stC['dune-goh-assets']);
  const added = [...listC].filter(f => !listB.has(f)), hits = assetHits().map(x => x[0]);
  cName = added.find(f => f.startsWith('assets/'));
  check(added.length >= 1 && hits.length === 1 && hits[0] === cName, `B→C: скачан ровно изменённый ассет (${hits.join(', ')}), новых в кэше ${added.length}`);
  // фаза 5, шаг 7: сравнивать с SW-списком B — ассеты A, удалённые в B (desert.hdr в v57), активация C законно вычищает
  const prevB = [...listB].filter(f => f.startsWith('assets/') && swList(B, 'ASSETS').includes(f)), lostB = prevB.filter(f => !listC.has(f));
  check(prevB.length > 0 && !lostB.length, `B→C: прежние версии ассетов остались (предыдущее поколение, ${prevB.length - lostB.length} из ${prevB.length}${lostB.length ? '; нет: ' + lostB.join(', ') : ''})`);
  check(Object.keys(stC).includes('dune-goh-' + vC) && !LOG.some(([, c]) => c === 404), `B→C: оболочка dune-goh-${vC}, без 404`);
}

// Arena material offline bytes: inspect the final candidate (C when supplied),
// never the published baseline A. Do not warm KTX2/decoder here: they must already
// be in the normal non-lazy cache. JPEG fallback is intentionally fetched on demand.
const offlineDir = C || B, offlineAssets = swList(offlineDir, 'ASSETS'), offlineLazy = new Set(swList(offlineDir, 'LAZY'));
const arenaStems = ['arena-rock-2', 'arena-rocky-ground', 'arena-layered-rock', 'arena-industrial-concrete', 'arena-industrial-panel'];
const offlineFiles = [];
function expectOfflineFile(pattern, label, lazy) {
  const found = offlineAssets.filter(p => pattern.test(p));
  check(found.length === 1, 'candidate SW declares exactly one ' + label);
  if (found.length !== 1) return;
  const file = found[0], bytes = fs.readFileSync(path.join(offlineDir, file)), sha256 = createHash('sha256').update(bytes).digest('hex');
  check(file.includes('.' + sha256.slice(0, 8) + '.') && offlineLazy.has(file) === lazy, 'candidate content hash and lazy role: ' + file);
  offlineFiles.push({ path: file, bytes: bytes.length, sha256, lazy });
}
for (const stem of arenaStems) for (const role of ['alb', 'nrm']) for (const [kind, ext] of [['ktx2', 'ktx2'], ['tex', 'jpg']])
  expectOfflineFile(new RegExp('^assets/' + kind + '/' + stem + '-' + role + '\\.[0-9a-f]{8}\\.' + ext + '$'), stem + '-' + role + '.' + ext, ext === 'jpg');
check(offlineFiles.length === 20, 'candidate includes all 20 arena map files (five materials)');
for (const [stem, ext] of [['decoder', 'js'], ['msc_basis_transcoder', 'js'], ['msc_basis_transcoder', 'wasm']])
  expectOfflineFile(new RegExp('^assets/ktx2/' + stem + '\\.[0-9a-f]{8}\\.' + ext + '$'), stem + '.' + ext, false);
check(offlineFiles.length === 23, 'candidate includes the arena maps and all three ETC1S decoder dependencies');
const probeBytes = (p, files) => p.evaluate(async files => {
  const cache = await caches.open('dune-goh-assets'), result = [];
  for (const file of files) {
    const url = new URL(file.path, location.href).href, before = !!(await cache.match(url));
    const controller = new AbortController(), timer = setTimeout(() => controller.abort(), 15000);
    try {
      const response = await fetch(url, { cache: 'no-store', signal: controller.signal }), bytes = await response.arrayBuffer();
      const digest = await crypto.subtle.digest('SHA-256', bytes);
      const sha256 = [...new Uint8Array(digest)].map(x => x.toString(16).padStart(2, '0')).join('');
      result.push({ path: file.path, status: response.status, bytes: bytes.byteLength, sha256, ok: response.ok && bytes.byteLength === file.bytes && sha256 === file.sha256, cachedBefore: before, cachedAfter: !!(await cache.match(url)) });
    } catch (e) { result.push({ path: file.path, ok: false, cachedBefore: before, error: String(e) }); }
    finally { clearTimeout(timer); }
  }
  return result;
}, files);
const cachedBeforeOffline = new Set((await cacheState(pb))['dune-goh-assets'] || []);
const nonLazyOffline = offlineFiles.filter(f => !f.lazy);
const missingWarm = nonLazyOffline.filter(f => !cachedBeforeOffline.has(f.path)).map(f => f.path);
check(!missingWarm.length,
  'normal warm cache already contains every arena KTX2 and decoder dependency: ' + (nonLazyOffline.length - missingWarm.length) + '/' + nonLazyOffline.length + (missingWarm.length ? ' missing ' + missingWarm.join(', ') : ''));
const lazyProof = await probeBytes(pb, offlineFiles.filter(f => f.lazy));
const lazyBad = lazyProof.filter(r => !r.ok || !r.cachedAfter);
check(lazyProof.length === 10 && !lazyBad.length, 'on-demand arena JPEG bytes/cache: ' + lazyProof.length + '/10; cached before ' + lazyProof.filter(r => r.cachedBefore).length + ', after ' + lazyProof.filter(r => r.cachedAfter).length + (lazyBad.length ? ' ' + JSON.stringify(lazyBad) : ''));

// 5. нет сети: новая вкладка из кэша, 3D из кэша
srv.dir(null);
const offlineLogStart = LOG.length;
const po = await open();
const off = await po.evaluate(async () => ({ v: (document.getElementById('appver') || {}).textContent, b3: await loadB3(), duncan: !!(MODEL_DATA.duncan && MODEL_DATA.duncan.parts || MODEL_DATA.duncan), worm: !!MODEL_DATA.worm, mocap: typeof MOCAP_OK !== 'undefined' && MOCAP_OK, ktx2: typeof KTX2 === 'object' ? Object.keys(KTX2).length : -1 }));
check(off.b3 === true && off.duncan && off.worm && off.mocap && off.ktx2 !== 0, `офлайн: ${JSON.stringify(off)}`);
// The server now serves no files. Fetch all arena maps and decoder dependencies;
// successful exact bodies must come from the SW asset cache, without HTTP hits.
const offlineProof = await probeBytes(po, offlineFiles);
const offlineBad = offlineProof.filter(r => !r.ok || !r.cachedBefore || !r.cachedAfter);
const offlinePaths = new Set(offlineFiles.map(f => f.path));
const offlineHits = LOG.slice(offlineLogStart).filter(([f]) => offlinePaths.has(f));
check(offlineProof.length === 23 && !offlineBad.length && !offlineHits.length,
  'offline arena maps + ETC1S decoder: exact bytes/cache ' + (offlineProof.length - offlineBad.length) + '/23, network hits ' + offlineHits.length + (offlineBad.length ? ' ' + JSON.stringify(offlineBad) : ''));


// 6. первая установка в новом профиле (фаза 5, шаг 7): прежние вкладки закрыты — их 3D на SwiftShader душит воркер KTX2 (сторож 30 с);
// отдельный сервер с max-age=600, как GitHub Pages: страница (ещё без SW) и докачка делят HTTP-кэш, поэтому повторный запрос
// к серверу — это install SW с cache: 'no-cache' (первая установка ассеты качать не должна)
for (const pg of [pa, pb, po]) await pg.close();
const LOGF = [], srvF = await serve(C || B, { onReq: (f, c) => LOGF.push([f, c]), cc: 'max-age=600' }), urlF = p => srvF.url(p).replace('127.0.0.1', 'localhost');
const ctx = await browser.createBrowserContext(), pf = await ctx.newPage(); await pf.setViewport({ width: 960, height: 600 });
pf.on('console', m => m.type() === 'error' && errs.push(m.text())); pf.on('pageerror', e => errs.push(String(e)));
await pf.evaluateOnNewDocument(() => { try { localStorage.setItem('dune-cine-off', 'true'); } catch (e) {} window.__warm = null;
  navigator.serviceWorker && navigator.serviceWorker.addEventListener('message', e => { if (e.data && e.data.type === 'warm') window.__warm = e.data; }); });
await pf.goto(urlF('index.html'), { waitUntil: 'load', timeout: 180000 });
await until(pf, () => navigator.serviceWorker.controller, 60000);
const wf = await until(pf, () => window.__warm, 60000), stF = await cacheState(pf);
const per = {}; for (const [f] of LOGF) if (f.startsWith('assets/')) per[f] = (per[f] || 0) + 1;
const lazyF = swList(C || B, 'LAZY'), lazyHit = Object.keys(per).filter(f => lazyF.includes(f)), rep = Object.keys(per).filter(f => per[f] > 1);   // фолбэк-JPEG качаться не должны
check(wf && wf.fetched + wf.cached === wf.total && (stF['dune-goh-assets'] || []).filter(f => f.startsWith('assets/') && !lazyF.includes(f)).length === wf.total && !lazyHit.length && !rep.length,
  `первая установка: докачка ${JSON.stringify(wf)}; запросов ассетов ${Object.values(per).reduce((a, b) => a + b, 0)}, повторных ${rep.length}${rep.length ? ' (' + rep.slice(0, 3).join(', ') + ')' : ''}, фолбэк-JPEG ${lazyHit.length}`);
await srvF.close();

check(!errs.length, `ошибки консоли: ${errs.length}${errs.length ? ' — ' + errs.slice(0, 3).join(' | ') : ''}`);
await browser.close(); await srv.close();
console.log(fails ? `FAIL: ${fails}` : 'все проверки SW пройдены'); process.exit(fails ? 1 : 0);
