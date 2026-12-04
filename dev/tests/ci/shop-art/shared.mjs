// Extracted from the existing SHOP-ART browser integration; assertions retained.
import assert from 'node:assert/strict';
import path from 'node:path';
export default async function shared({page,width,height,shots,run,click,scrollTap}) {
    // GFX-06 GLOBAL-01: actual mounted shared-art surfaces before the shop
    // transaction fixture changes. Do not claim or modify rewards.
    const sharedShot=async(label,selector,min)=>{
      await page.waitForSelector(selector,{visible:true,timeout:10000});
      const result=await page.evaluate(async(selector)=>{
        await document.fonts.ready;
        const root=document.querySelector(selector);
        const icons=[...root.querySelectorAll('svg image')].filter(el=>/assets\/(ui\/shop\/|img\/(water-literjon|candle-glowglobe|solari-stack|soostone))/.test(el.getAttribute('href')||''));
        const bad=[];
        for(const href of new Set(icons.map(el=>el.getAttribute('href')))){
          const img=new Image();img.src=href;try{await img.decode()}catch{bad.push(href)}
        }
        const rect=root.getBoundingClientRect();
        return {count:icons.length,bad,fit:rect.left>=-1&&rect.top>=-1&&rect.right<=innerWidth+1&&rect.bottom<=innerHeight+1};
      },selector);
      assert.ok(result.count>=min&&result.bad.length===0&&result.fit,label+' '+JSON.stringify(result));
      await page.screenshot({path:path.join(shots,width+'-global01-'+label+'.png')});
    };
    await run("set_view('daily');render()");
    await sharedShot('daily','.ui03-daily',2);
    // GLOBAL-02: actual control state and retained geometry, before touching any purchase.
    const componentAudit=await page.evaluate(()=>{
      const root=document.querySelector('.ui03-daily');
      const tabs=[...root.querySelectorAll('button.ui03-tab')];
      const filters=[...root.querySelectorAll('button.ui03-filter')];
      const selected=tabs.find(e=>e.getAttribute('aria-current')==='page');
      const active=filters.find(e=>e.getAttribute('aria-pressed')==='true');
      const style=e=>getComputedStyle(e);
      return {tabs:tabs.length,filters:filters.length,
        selected:style(selected).boxShadow,active:style(active).borderTopColor,
        visible:[...tabs,...filters].every(e=>{const b=e.getBoundingClientRect();return b.width>0&&b.height>=15&&b.left>=-1&&b.right<=innerWidth+1&&b.top>=-1&&b.bottom<=innerHeight+1}),
        cssToken:style(root).getPropertyValue('--gfx-action-primary').trim()};
    });
    assert.equal(componentAudit.tabs,2);
    assert.equal(componentAudit.filters,4);
    assert.ok(componentAudit.visible&&componentAudit.selected!=='none'&&componentAudit.active==='rgb(215, 181, 125)',JSON.stringify(componentAudit));
    assert.match(componentAudit.cssToken,/button-primary\.[0-9a-f]{8}\.png/);
    await click('.ui03-daily button[data-ui03filter="prog"]');
    assert.equal(await page.$eval('.ui03-daily button[data-ui03filter="prog"]',e=>e.getAttribute('aria-pressed')),'true');
    await click('.ui03-daily button[data-ui03filter="all"]');
    await page.evaluate(()=>document.querySelector('.ui03-daily button[data-ui03filter="all"]').focus());
    await page.keyboard.press('Tab');
    assert.ok(await page.evaluate(()=>{const e=document.activeElement;return e instanceof HTMLButtonElement&&e.matches(':focus-visible')&&getComputedStyle(e).outlineStyle==='solid'}),'visible keyboard focus');
    await page.evaluate(()=>document.activeElement?.blur());

    await run('openCalendar()');
    await sharedShot('calendar','.ui03-calendar-screen',5);
    await run('closeInfo(true);closeOverlay();openInfo("ix_plate")');
    await sharedShot('resource-info','#overlay2 .infosheet',1);
    assert.equal(await page.$eval('#overlay2 .infosheet',e=>getComputedStyle(e).borderTopColor),'rgb(128, 106, 71)');
    await run('closeInfo(true);closeOverlay()');
    // Real mounted adapters. Do not claim or start a fight during visual QA.
    for(const [view,selector] of [['feats','.feats button.btn']]){
      await run("set_view("+JSON.stringify(view)+");render()");
      await page.waitForSelector(selector,{timeout:10000});
      const audit=await page.evaluate(async(selector)=>{
        await document.fonts.ready;
        const buttons=[...document.querySelectorAll(selector)];
        const primary=buttons.filter(e=>e.classList.contains('go')&&!e.disabled);
        const disabled=buttons.filter(e=>e.disabled);
        const secondary=buttons.filter(e=>!e.disabled&&!e.classList.contains('go'));
        const url=getComputedStyle(document.documentElement).getPropertyValue('--gfx-action-primary').trim().match(/url\(["']?(.*?)["']?\)/)?.[1];
        const image=new Image();image.src=url;let loaded=true;try{await image.decode()}catch{loaded=false}
        const style=e=>getComputedStyle(e);
        return {count:buttons.length,loaded,
          primary:primary.every(e=>style(e).backgroundImage.includes('button-primary.')&&style(e).color==='rgb(33, 29, 22)'),
          disabled:disabled.every(e=>style(e).cursor==='not-allowed'&&style(e).color==='rgb(189, 176, 155)'),
          secondary:secondary.every(e=>style(e).borderTopColor==='rgb(128, 106, 71)')};
      },selector);
      assert.ok(audit.count>0&&audit.loaded&&audit.primary&&audit.disabled&&audit.secondary,view+' '+JSON.stringify(audit));
      await page.screenshot({path:path.join(shots,width+'-global02-'+view+'.png')});
    }


    // Approved TRIALS R2.4 replaces the former carousel adapter. Exercise the
    // real compiled presentation and writer, not a copied prototype fixture.
    await run(`globalThis.__trialsBefore=JSON.stringify(S);closeInfo(true);closeOverlay();
      for(const T of TRIALS)S.trials[T.id]={0:3,1:3,2:3,3:3,4:3,5:3};
      S.trialRuns={d:todayKey(),n:{}};S.trialSel='folio';trialsTier=null;set_view('trials');render()`);
    const inspectState='JSON.stringify([S.trials,S.trialRuns,S.acc,S.solari,S.plast,S.cry,S.folio,S.seal,S.wol,S.rid,S.teeth,S.wring,S.gearParts,S.gearOwned,S.inv])';
    const beforeInspect=await run(inspectState);
    const fit=async()=>{
      const a=await page.evaluate(()=>{
        const v=document.querySelector('#view'),r=document.querySelector('.tr24-actions').getBoundingClientRect();
        const facts=document.querySelector('.tr24-facts'),e=document.querySelector('.encounter').getBoundingClientRect();
        return {root:document.documentElement.scrollWidth<=innerWidth&&document.documentElement.scrollHeight<=innerHeight,
          view:v.scrollHeight<=v.clientHeight+1&&v.scrollWidth<=v.clientWidth+1,
          actions:r.height>=44&&r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight,
          facts:facts.scrollHeight<=facts.clientHeight+1,encounter:e.height>70};
      });assert.ok(Object.values(a).every(Boolean),'TRIALS native layout '+JSON.stringify(a));
    };
    await fit();
    await click('#trials-calendar');
    const calendar=await page.evaluate(()=>{
      const root=document.querySelector('#trials-modal'),table=root.querySelector('table'),c=root.querySelector('.tr24-content');
      return {rows:table.tBodies[0].rows.length,counts:[...table.querySelector('.schedule-total').cells].slice(1).map(x=>Number(x.textContent)),
        marks:[...table.tBodies[0].rows].slice(0,8).map(row=>[...row.cells].slice(1).map(x=>x.classList.contains('yes'))),
        fits:c.scrollHeight<=c.clientHeight+1&&c.scrollWidth<=c.clientWidth+1,footer:root.querySelector('button').getBoundingClientRect().height};
    });
    assert.equal(calendar.rows,9);assert.deepEqual(calendar.counts,[4,3,4,3,4,3,7]);assert.ok(calendar.fits&&calendar.footer>=44);
    assert.deepEqual(calendar.marks,await run('TRIALS.map(T=>[1,2,3,4,5,6,0].map(d=>T.days.includes(d)))'));
    await page.screenshot({path:path.join(shots,width+'-trials-calendar.png')});
    await click('#trials-foot button');assert.equal(await page.$eval('#trials-calendar',e=>e===document.activeElement),true);
    assert.equal(await run(inspectState),beforeInspect,'calendar preserves trial progress and non-regenerating rewards');
    await click('[data-r24="all"]');
    for(const id of ['folio','tank','att','sup','sol','pl','frem','hark']){
      await scrollTap('[data-r24="select"][data-id="'+id+'"]');
      for(let t=0;t<6;t++){
        await click('[data-r24="tier"][data-tier="'+t+'"]');await fit();
        assert.equal(await page.$$eval('.tr24-foe',xs=>xs.length),5);
      }
      if(id==='frem'||id==='hark'){
        assert.equal(await page.$eval('.shard-medallion',e=>!!e.querySelector('.pt')),true);
        assert.equal(await page.$eval('.shard-reward .reward-art',e=>getComputedStyle(e,':before').display),'none');
        if(id==='hark')await page.screenshot({path:path.join(shots,width+'-trials-faction.png')});
      }
    }
    assert.ok(await page.$$eval('.tr24-foe [data-info="shard:duncan"] :is(img,image)',xs=>xs.length===1),'current common Duncan portrait');
    await click('[data-r24="today"]');await click('[data-r24="select"][data-id="folio"]');
    await click('[data-r24="tier"][data-tier="3"]');await page.screenshot({path:path.join(shots,width+'-trials-main.png')});
    await run(`globalThis.__trialsRoster=JSON.stringify(S.roster);for(const p of Object.values(S.roster))p.stars=0;render()`);
    assert.equal(await page.$eval('[data-r24="fight"]',e=>e.disabled),true);
    assert.equal(await page.$eval('[data-r24="max"]',e=>e.disabled),false,'three-star simulation does not add a roster gate');
    await run(`S.roster=JSON.parse(globalThis.__trialsRoster);delete globalThis.__trialsRoster;
      S.trials.folio={0:1,1:2};trialsTier=1;render()`);
    assert.equal(await page.$('[data-r24="max"]'),null,'two-star tier cannot simulate');
    await click('[data-r24="tier"][data-tier="3"]');await fit();
    assert.equal(await page.$('[data-r24="fight"]'),null,'locked tier remains inspectable without a fight action');
    await run(`S.trials.folio={0:3,1:3,2:3,3:3,4:3,5:3};trialsTier=3;render()`);
    await click('[data-r24="max"]');await click('#trials-foot button:first-child');
    assert.equal(await run('trialLeft(TR("folio"))'),3,'cancel spends no attempts');
    await click('[data-r24="max"]');
    await run('trialRunsToday().folio=2');
    await click('#trials-foot button:last-child');
    assert.equal(await page.$eval('#trials-modal .notice',e=>e.textContent.includes('изменился')),true);
    assert.equal(await run('trialLeft(TR("folio"))'),1,'stale confirmation requires review');
    await click('#trials-foot button:last-child');
    assert.equal(await run('trialLeft(TR("folio"))'),0);
    assert.equal(await page.$eval('#rwwin .victory-banner strong',e=>e.textContent),'1 победа');
    assert.equal(await page.$eval('#rwwin .victory-xp b',e=>e.textContent),'+15 XP');
    await page.screenshot({path:path.join(shots,width+'-trials-receipt.png')});
    await click('#rwwin [data-rwok]');assert.equal(await page.$eval('#view',e=>e.inert),false);
    await run(`S.trialRuns={d:todayKey(),n:{}};render()`);
    const batchSize=await run('trialCount(trialBatch())');await click('[data-r24="multi"]');
    await click('#trials-foot button:last-child');assert.equal(await run('trialCount(trialBatch())'),0);
    assert.equal(await page.$eval('#rwwin .victory-xp b',e=>e.textContent),'+'+batchSize*15+' XP');
    await click('#rwwin [data-rwok]');
    await run(`S.trialRuns={d:todayKey(),n:{}};S.trialSel='folio';trialsTier=0;trialsIdentity='folio';trialsFilter='all';render()`);
    // Common squad selection is allowed only on an open trial.
    await click('[data-r24="fight"]');await page.waitForSelector('#sq-art');assert.equal(await run('SQ.mode'),'trial');assert.equal(await run('S.trialSel'),'folio');assert.equal(await run('trialsTier'),0);await run('closeOverlay()');
    await run(`set_S(JSON.parse(globalThis.__trialsBefore));delete globalThis.__trialsBefore;trialsTier=null;set_view('lobby');render()`);

}
