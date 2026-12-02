// Extracted from the existing SHOP-ART browser integration; assertions retained.
import assert from 'node:assert/strict';
import path from 'node:path';
export default async function utility({page,width,height,shots,run,click,scrollTap}) {
    // GLOBAL-07 — actual utility screens; no lobby change or live user save.
    const utilityShot=async(label,selector)=>{
      await page.waitForSelector(selector,{visible:true,timeout:15000});
      await page.evaluate(async()=>{await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))});
      const geometry=await page.$eval(selector,e=>{const b=e.getBoundingClientRect();return {left:b.left,top:b.top,right:b.right,bottom:b.bottom,width:innerWidth,height:innerHeight,doc:document.documentElement.scrollHeight}});
      assert.ok(geometry.left>=-1&&geometry.top>=-1&&geometry.right<=geometry.width+1&&geometry.bottom<=geometry.height+1&&geometry.doc<=geometry.height+1,label+' '+JSON.stringify(geometry));
      await page.screenshot({path:path.join(shots,width+'-global07-'+label+'.png')});
    };
    await run("closeInfo(true);closeOverlay();set_view('shop');render()");
    await click('.sa-ix');
    await run("(function(){const it=Object.values(ITEMS).find(x=>scrapPoint('ix_plate',x.id)>0);S.squad=[];S.squadD=[];S.squadC=[];S.raidPick=[];S.inv[it.id]=Math.ceil(SCRAP.ix_plate.threshold/scrapPoint('ix_plate',it.id))+5;S.scrapLocks={};S.scrapCarry={};persist();render();return it.id})()");
    // R5 replaces the legacy rates/stock tabs with the live catalog and
    // reserve policy. Keep the actual viewport + pointer + cancellation gates.
    const ixOutputFit=()=>page.$eval('.ixr-right',p=>{
      const b=p.getBoundingClientRect();
      return ['.ixr-output','[data-ixauto]','[data-ixconfirm]'].every(sel=>{
        const c=p.querySelector(sel),r=c.getBoundingClientRect(),hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
        return r.height>0&&r.top>=b.top-1&&r.bottom<=b.bottom+1&&r.left>=b.left-1&&r.right<=b.right+1&&hit&&c.contains(hit);
      });
    });
    await utilityShot('workshop','.ixpage');
    assert.ok(await ixOutputFit(),'output and submit visible together even when empty');
    assert.equal(await page.$eval('[data-ixconfirm]',e=>e.disabled),true);
    await click('[data-ixrules]');
    await utilityShot('reserve-policy','.ixr-dialog');
    assert.ok(await page.$('#ixr-parts'),'ready-part auto policy');
    await click('.ixrmodal [data-ixcancel]');
    await click('[data-ixfilter]');
    assert.equal(await page.$eval('[data-ixfilter]',e=>e.getAttribute('aria-pressed')),'true');
    await utilityShot('surplus','.ixpage');
    await click('[data-ixfilter]');
    const chosenIx=await run("Object.values(ITEMS).find(x=>scrapPoint('ix_plate',x.id)>0).id");
    const ixSelector='.ixr-tile[data-ixselect="'+chosenIx+'"]:not(:disabled)';
    const beforeIx=await run("JSON.stringify({inv:S.inv,ix:S.ix_plate,carry:S.scrapCarry,locks:S.scrapLocks})");
    const pick=async()=>{await scrollTap(ixSelector);await click('.ixrmodal [data-ixqmax]');await click('.ixrmodal [data-ixapply]');};
    await scrollTap(ixSelector);
    await utilityShot('quantity','.ixr-dialog');
    assert.ok(await page.$('#ixr-qtotal'),'live output preview');
    await click('.ixrmodal [data-ixcancel]');
    assert.equal(await run("JSON.stringify({inv:S.inv,ix:S.ix_plate,carry:S.scrapCarry,locks:S.scrapLocks})"),beforeIx);
    await pick();
    await utilityShot('basket','.ixpage');
    const basketGeometry=await page.$eval('.ixr-basket',e=>{const b=e.getBoundingClientRect(),row=e.querySelector('.ixr-line'),r=row.getBoundingClientRect(),remove=row.querySelector('[data-ixremove]'),c=remove.getBoundingClientRect();return {height:b.height,fit:r.top>=b.top-1&&r.bottom<=b.bottom+1&&c.bottom<=b.bottom+1&&remove.contains(document.elementFromPoint(c.left+c.width/2,c.top+c.height/2))}});
    assert.ok(basketGeometry.fit,'first selected item and remove control visible without scroll '+JSON.stringify(basketGeometry));
    assert.ok(await ixOutputFit(),'output and submit visible together when selected');
    assert.equal(await page.$eval('[data-ixconfirm]',e=>e.disabled),false);
    await click('[data-ixconfirm]');
    await utilityShot('confirm','.ixr-dialog');
    await click('.ixrmodal [data-ixcancel]');
    assert.equal(await run("JSON.stringify({inv:S.inv,ix:S.ix_plate,carry:S.scrapCarry,locks:S.scrapLocks})"),beforeIx,'cancel does not change stock');
    await click('[data-ixremove="'+chosenIx+'"]');
    assert.equal(await page.$eval('[data-ixconfirm]',e=>e.disabled),true);
    assert.equal(await page.$('.ixr-basket .ixr-line'),null);
    await pick();
    await click('[data-ixclear]');
    assert.equal(await page.$eval('[data-ixconfirm]',e=>e.disabled),true);
    assert.equal(await run("JSON.stringify({inv:S.inv,ix:S.ix_plate,carry:S.scrapCarry,locks:S.scrapLocks})"),beforeIx,'clear does not change stock');
    await click('[data-ixback]');
    assert.equal(await run('view'),'shop');
    await run('openProfile()');
    await click('.ui04-tabs [data-ui04-tab="save"]');
    await utilityShot('save-settings','.ui04-profile');
    await scrollTap('[data-saveimp]');
    await utilityShot('import','.infosheet');
    await click('.infosheet .acts [data-iclose]');
    await run('openProfile()');
    await click('.ui04-tabs [data-ui04-tab="save"]');
    await scrollTap('[data-saveexp]');
    await utilityShot('export','.infosheet');
    assert.ok(await page.$eval('#savecode',e=>e.readOnly&&e.value.length>0),'verified export is available');
    await click('.infosheet .acts [data-iclose]');
    await run("set_view('rules');render()");
    await utilityShot('rules','.gfx07-rules');
    const tableGeometry=await page.$eval('.gfx07-rules .tbl',e=>{const b=e.getBoundingClientRect(),t=e.querySelector('table').getBoundingClientRect(),h=e.querySelector('thead').getBoundingClientRect(),p=e.closest('.rules').getBoundingClientRect();return {table:t.height,box:b.height,rows:e.querySelectorAll('tbody tr').length,headerVisible:h.height>0&&h.top>=p.top-1&&h.bottom<=p.bottom+1}});
    assert.ok(tableGeometry.rows===4&&tableGeometry.table>80&&tableGeometry.box>=tableGeometry.table&&tableGeometry.headerVisible,'damage table must not collapse '+JSON.stringify(tableGeometry));
    assert.ok(await page.$eval('.gfx07-rules .rules',e=>e.scrollHeight>e.clientHeight),'rules have a dedicated scrollport');
    await page.$eval('.gfx07-rules .rules',e=>e.scrollTop=e.scrollHeight);
    await utilityShot('rules-bottom','.gfx07-rules');
}
