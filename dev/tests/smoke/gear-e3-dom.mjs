// E3 browser regression + screenshots for 844×390 and 667×375.
// node tests/smoke/gear-e3-dom.mjs dist/pwa/index.html
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const DEV = process.cwd();
const require = createRequire(path.join(DEV, 'package.json'));
const puppeteer = require('puppeteer-core');
const { serve } = await import(path.join(DEV, 'tests/lib/serve.mjs'));
const html = process.argv[2] || 'dist/pwa/index.html';
const chrome = process.env.CHROME_PATH || ['/usr/bin/google-chrome','/usr/bin/chromium'].find(fs.existsSync);
assert.ok(chrome, 'Chrome required');
const fixture = fs.readFileSync('tests/fixtures/saves/03-late.json', 'utf8');
const server = await serve(path.dirname(path.resolve(html)));
const browser = await puppeteer.launch({ executablePath: chrome, headless: true,
  args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  for (const [width,height] of [[844,390],[667,375]]) {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.setViewport({ width, height, deviceScaleFactor: 1, isMobile: true, hasTouch: true, isLandscape: true });
    await page.setRequestInterception(true);
    page.on('request', req => /^(data|blob):|^http:\/\/127\.0\.0\.1:/.test(req.url()) ? req.continue() : req.abort());
    await page.evaluateOnNewDocument(save => {
      localStorage.clear();
      localStorage.setItem('dune-goh-v1', save);
      localStorage.setItem('dune-cine-off', 'true');
      try { Object.defineProperty(navigator, 'serviceWorker', { value: undefined }); } catch {}
    }, fixture);
    // The mandatory production writer starts asynchronously: the overlay
    // element can exist while S is still undefined. Test only a confirmed,
    // active native lease and a finished composition-root bootstrap.
    await page.bringToFront();
    await page.goto(server.url(path.basename(html)), {waitUntil:'load'});
    await page.waitForFunction(() => {
      const phase = (0,eval)('start.writerLifecycle()');
      return phase.armed && !phase.blocked &&
        phase.reason === 'active' && phase.writer.status === 'owned' &&
        !!document.querySelector('#overlay');
    }, {timeout:30000,polling:50});
    await page.evaluate(code => (0, eval)(code), `
      { const p=prog('paul'); p.gear=8; p.eq=[false,false,false,false,false,false];
        S.solari=100000; S.plast=100;
        const it=gearPlan('paul',p.gear)[0]; S.inv[it]=FRAG_NEED[8];
        openDetail('paul'); openItem('paul',0); }
    `);
    await page.waitForSelector('.e3sheet');
    const size = await page.$eval('.e3sheet', el => { const b=el.getBoundingClientRect(); return {w:b.width,h:b.height,x:b.left,y:b.top}; });
    assert.ok(size.w <= width + 2 && size.h <= height + 2, width + ': window fits screen');
    const parts = await page.$$('[data-gearpart]');
    assert.equal(parts.length,2, width + ': nested recipe has two parts');
    await page.screenshot({path:'dist/e3-' + width + '.png'});
    await page.click('[data-gearpart]');
    assert.ok(await page.$('[data-buildpart]'), width + ': component screen');
    await page.click('[data-buildpart]');
    assert.equal(await page.$$eval('[data-gearpart]', els=>els.length),2, width + ': returned to recipe');
    await page.click('[data-findroot]');
    assert.ok(await page.$('#overlay2 .find-r6 .sources'), width + ': integrated whole-item search');
    assert.equal(await page.$$eval('#overlay2 .find-r6 .strip [data-findslot]',els=>els.length),6,width+': six slots');
    await page.waitForFunction(()=>{const e=document.querySelector('#overlay2 .find-r6 .root .item-icon');return !!e&&e.complete&&e.naturalWidth>0;},{timeout:10000});
    assert.ok(await page.$eval('#overlay2 .find-r6 .root .item-icon',e=>e.complete&&e.naturalWidth>0),width+': approved gear art loaded');
    await page.click('[data-craft]');
    const equipped = await page.evaluate(() => (0,eval)("prog('paul').eq[0]"));
    assert.equal(equipped,true,width + ': craft and equip works');
    // GE1: a complete drop is usable even when currencies and fragments are zero.
    await page.evaluate(() => (0, eval)(`
      { const p=prog('paul'); p.eq[0]=false;
        const id=gearPlan('paul',p.gear)[0]; S.inv[id]=0;
        for (const part of recipeFor(id).parts || []) S.inv[part.materials[0].id]=0;
        S.solari=0; S.plast=0; S.gearOwned[id]=1; openItem('paul',0); }
    `));
    assert.equal(await page.$eval('[data-craft]', b => b.disabled),false,width + ': owned gear button enabled');
    assert.ok((await page.$eval('.e3cost',e=>e.textContent)).includes('бесплатна'),
      width + ': direct equip cost displayed correctly');
    await page.click('[data-craft]');
    const complete = await page.evaluate(() => (0,eval)(`
      ({equipped:prog('paul').eq[0], left:S.gearOwned[gearPlan('paul',prog('paul').gear)[0]],
        sol:S.solari,pl:S.plast})`));
    assert.deepEqual(complete,{equipped:true,left:0,sol:0,pl:0},
      width + ': complete item equipped and consumed without crafting costs');

    // GE2: farm from a nested component and keep its recipe context after the loot modal.
    const ctx = await page.evaluate(() => (0, eval)(`
      (() => {
        const p=prog('paul'); p.eq[0]=false;
        const id=gearPlan('paul',p.gear)[0], part=recipeFor(id).parts[0];
        const frag=part.materials[0].id;
        const node=FRAGMENT_SOURCES.get(frag)[0];
        S.inv[frag]=0; S.inv[id]=0; S.gearParts[part.id]=0;
        S.cleared[node]=3; S.water=1000; S.candle=1000;
        openDetail('paul'); openItem('paul',0,part.id);
        return {cid:'paul',partId:part.id,node};
      })()`));
    await page.evaluate(node => (0,eval)(`doXSim('${node}:1')`), ctx.node);
    assert.ok(await page.$('#rwwin .ge2-box'), width + ': GE2 simulation reward shown');
    const lootState = await page.evaluate(() => (0,eval)(`(() => {
      const box=document.querySelector('#rwwin .ge2-box'), focus=box.querySelector('.ge2-focus');
      const label=focus.querySelector('.ge2-focus-name b')?.textContent || '';
      const metrics=[...focus.querySelectorAll('.ge2-metrics b')].map(x=>Number(x.textContent.replace('+','')));
      const note=focus.querySelector('.ge2-progress')?.textContent || '';
      const footer=box.querySelector('.ge2-actions').getBoundingClientRect();
      const tiles=box.querySelector('.dcontent').getBoundingClientRect();
      const outer=box.getBoundingClientRect();
      return {label,metrics,note,footerTop:footer.top,tilesBottom:tiles.bottom,
        width:outer.width,height:outer.height,viewportW:innerWidth,viewportH:innerHeight,
        hasRetry:!!box.querySelector('[data-isim]')};
    })()`));
    assert.ok(lootState.label && lootState.label.includes('·'),width + ': focused component label displayed');
    assert.equal(lootState.metrics.length,3,width + ': acquired/stock/needed shown');
    assert.ok(lootState.metrics[2]>0,width + ': recipe required amount shown');
    assert.ok(lootState.note.includes('Осталось'),width + ': remaining requirement shown');
    assert.ok(lootState.tilesBottom <= lootState.footerTop+2,width + ': footer never covers reward tiles');
    assert.ok(lootState.width <= lootState.viewportW+2 && lootState.height<=lootState.viewportH+2,
      width + ': GE2 result fits phone');
    assert.ok(lootState.hasRetry,width + ': simulation repeat available');
    await page.screenshot({path:'dist/ge2-rewards-' + width + '.png'});
    await page.click('[data-rwok]');
    const stayed = await page.evaluate(() => (0,eval)(
      '({partId:itemCtx.partId, title:document.querySelector(".find-r6 .rhead h2")?.textContent})'));
    assert.equal(stayed.partId,ctx.partId,width + ': selected recipe component retained');
    assert.ok(stayed.title && stayed.title.includes('·'),
      width + ': recipe part target remains open after simulation');

    await page.evaluate(()=>(0,eval)("openInfo.resetFind(); openInfo('water')"));
    assert.ok(await page.$('#overlay2 .find-r6.infosheet'),width+': generic resource search');
    await page.click('[data-findfilter="mode"]');
    assert.ok(await page.$('[data-findsource="regen:water"]'),width+': real regeneration source');
    const allAssets=await page.evaluate(()=>(0,eval)('Object.values(ITEMS).filter(i=>i.t===1).map(i=>assetUrl("ui/find/"+i.kind+".webp"))'));
    assert.equal(allAssets.length,12);assert.ok(allAssets.every(Boolean));
    const fits=await page.$eval('.find-r6',e=>{const b=e.getBoundingClientRect();return b.width<=innerWidth+2&&b.height<=innerHeight+2&&e.scrollHeight<=e.clientHeight+2;});
    assert.ok(fits,width+': no screen-level scroll');
    assert.deepEqual(errors, [], width + ': no uncaught page errors');
    console.log('E3 browser PASS', width + '×' + height);
    await page.close();
  }
} finally {
  await browser.close();
  server.close?.();
}
