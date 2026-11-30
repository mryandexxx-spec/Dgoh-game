// Extracted from the existing SHOP-ART browser integration; assertions retained.
import assert from 'node:assert/strict';
import path from 'node:path';
export default async function combat({page,width,height,shots,run,click,scrollTap}) {
    // GLOBAL-06: use actual squad selector, native entry, ability, battle
    // settings and settled defeat/victory. The late fixture is isolated.
    const combatShot=async(label,selector)=>{
      await page.waitForSelector(selector,{visible:true,timeout:25000});
      await page.evaluate(async()=>{await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))});
      const bounds=await page.$eval(selector,e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,right:r.right,bottom:r.bottom,w:innerWidth,h:innerHeight}});
      assert.ok(bounds.x>=-1&&bounds.y>=-1&&bounds.right<=bounds.w+1&&bounds.bottom<=bounds.h+1,'combat viewport '+label+' '+JSON.stringify(bounds));
      await page.screenshot({path:path.join(shots,width+'-global06-'+label+'.png')});
    };
    // Inspect three receipt states synchronously in the actual page, before timeout.
    const receipts=await page.evaluate(()=>{
      const read=()=>Array.from(document.querySelectorAll('.toast'),e=>({origin:e.dataset.combatOrigin,visibility:getComputedStyle(e).visibility,pointer:getComputedStyle(e).pointerEvents}));
      closeInfo(true);closeOverlay();S.skipDlg=true;set_view('camp');render();
      toast('GLOBAL-06 previous screen receipt');openSquadSel('camp',0);
      const prior=read();
      toast('GLOBAL-06 current squad warning');const current=read();
      openSquadSel('camp',0);const reopened=read();
      return {prior,current,reopened};
    });
    assert.ok(receipts.prior.length>0&&receipts.prior.every(x=>x.visibility==='hidden'&&x.pointer==='none'),'previous screen receipt must not obscure squad: '+JSON.stringify(receipts));
    assert.deepEqual(receipts.current,[{origin:'squad',visibility:'visible',pointer:'none'}]);
    assert.ok(receipts.reopened.length>0&&receipts.reopened.every(x=>x.visibility==='hidden'&&x.pointer==='none'),'previous selector receipt must not obscure new selector: '+JSON.stringify(receipts));
    await page.waitForFunction(()=>!!document.querySelector('#sq-art.has3d')&&SQUAD_ART_STAGE?.scene.isReady(),{timeout:45000});
    await combatShot('squad-ready','.sqsel');
    const chosen=await run('sqArr().slice()');
    assert.ok(chosen.length,'late fixture has selected allies');
    const squadBounds=await page.evaluate(()=>{
      const r=s=>document.querySelector(s).getBoundingClientRect();
      const f=r('#sq-art .bottomline'),b=r('#sq-art .scene'),l=r('.sqlist');
      return {fit:f.top>=b.top&&f.bottom<=b.bottom+1&&f.bottom<=innerHeight+1&&l.height>0,count:document.querySelectorAll('#sq-art [data-sqrm]').length};
    });
    assert.ok(squadBounds.fit&&squadBounds.count===chosen.length,JSON.stringify(squadBounds));
    await click('[data-sq-art-dialog="clear"]');await click('[data-sqclear]');
    assert.equal(await page.$eval('[data-sqgo]',e=>e.disabled),true);
    await combatShot('squad-empty','.sqsel');
    for(const id of chosen){
      const sel='[data-sqadd="'+id+'"]';
      await scrollTap(sel);
    }
    assert.deepEqual(await run('sqArr().slice()'),chosen);
    assert.equal(await page.$eval('[data-sqgo]',e=>e.disabled),false);
    assert.equal(await run('loadB3().then(Boolean)'),true);
    await click('[data-sqgo]:not(:disabled)');
    await page.waitForFunction(()=>BT?.B&&!!document.querySelector('#battle')&&BT.waiting,{timeout:35000});
    assert.equal(await run('!!BT.arena'),true,'actual 3D combat');
    await combatShot('battle','#battle');
    await page.evaluate(()=>{window.__gfx06Canvas=document.querySelector('#bgc')});
    await click('[data-ab="basic"]:not(.off)');
    await page.waitForFunction(()=>BT?.waiting||BT?.done,{timeout:35000});
    assert.equal(await page.evaluate(()=>window.__gfx06Canvas===document.querySelector('#bgc')),true);
    assert.equal(await run('!!BT.done'),false,'fixture should survive first basic attack');
    if(await page.$('.pkg9-dtoggle')){
      await click('.pkg9-dtoggle');
      await combatShot('drawer','.pkg9-drawer');
      const drawerGeometry=await page.evaluate(()=>{
        const h=document.querySelector('.pkg9-dhead').getBoundingClientRect();
        const c=document.querySelector('.pkg9-control').getBoundingClientRect();
        const d=document.querySelector('.pkg9-drawer').getBoundingClientRect();
        const toggle=document.querySelector('.pkg9-dtoggle').getBoundingClientRect();
        return h.top>=c.bottom&&d.bottom<=toggle.top+1;
      });
      assert.ok(drawerGeometry,'drawer must clear fixed HUD controls');
      await click('.pkg9-dhead [data-bdrawer]');
    }
    await click('[data-bset]');
    await combatShot('settings','.bpopbox');
    const settingsFit=await page.evaluate(()=>{
      const box=document.querySelector('.bpopbox'),b=box.getBoundingClientRect();
      const buttons=[...box.querySelectorAll('.acts button,[data-bsgfx],[data-bsfps]')];
      return {scroll:box.scrollHeight-box.clientHeight,fit:buttons.every(e=>{const r=e.getBoundingClientRect();return r.top>=b.top&&r.bottom<=b.bottom&&r.left>=b.left&&r.right<=b.right}),count:buttons.length};
    });
    assert.ok(settingsFit.fit&&settingsFit.scroll<=1&&settingsFit.count>=9,'settings actions must fit without scroll '+JSON.stringify(settingsFit));
    await page.$eval('[data-bsfps="30"]',e=>e.scrollIntoView({block:'center'}));
    await combatShot('settings-fps','.bpopbox');
    await scrollTap('[data-bsfps="30"]');
    assert.equal(await page.$eval('[data-bsfps="30"]',e=>e.getAttribute('aria-checked')),'true');
    await click('[data-bsquit]');
    await combatShot('defeat','.result.lost .box');
    assert.equal(await run('loadSave.writer.state().status'),'owned');
    await page.waitForSelector('.result[data-phase="result"] [data-tocamp]:not([disabled])',{visible:true,timeout:15000});
    await scrollTap('.result[data-phase="result"] [data-tocamp]:not([disabled])');
    await page.waitForFunction(()=>!document.querySelector('#battle')&&!BT?.B,{timeout:15000});
    assert.equal(await page.$('#battle'),null);
    await run("openSquadSel('camp',0)");
    await click('[data-sqgo]:not(:disabled)');
    await page.waitForFunction(()=>BT?.B&&BT.waiting&&!!document.querySelector('#battle'),{timeout:35000});
    // Native speed and auto controls drive the second battle through real
    // simulation and the verified result settlement, not a synthetic result.
    await click('[data-speed]');await click('[data-speed]');
    await click('[data-auto]');
    await page.waitForSelector('.result.won .box',{visible:true,timeout:90000});
    await combatShot('victory','.result.won .box');
    assert.ok(await page.evaluate(()=>{
      const box=document.querySelector('.result.won .box');
      const actions=box.querySelector('.acts');
      const list=box.querySelector('ul');
      return getComputedStyle(actions).position==='static'&&(!list||list.getBoundingClientRect().bottom<=actions.getBoundingClientRect().top+1);
    }),'result actions must not overlay reward lines');
    assert.equal(await run('loadSave.writer.state().status'),'owned');
    await page.waitForSelector('.result[data-phase="result"] [data-tocamp]:not([disabled])',{visible:true,timeout:15000});
    await scrollTap('.result[data-phase="result"] [data-tocamp]:not([disabled])');
    await page.waitForFunction(()=>!document.querySelector('#battle')&&!BT?.B,{timeout:15000});
    assert.equal(await page.$('#battle'),null);

}
