// Extracted from the existing SHOP-ART browser integration; assertions retained.
import assert from 'node:assert/strict';
import path from 'node:path';
export default async function expedition({page,width,height,shots,run,click,scrollTap}) {
    // GLOBAL-05: navigation and actual map canvas, not mock screenshots.
    const locationFormat=await page.evaluate(()=>location.pathname.split('/').pop());
    const expeditionShot=async(label,selector)=>{
      await page.waitForSelector(selector,{visible:true,timeout:15000});
      await page.evaluate(async()=>{await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))});
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'page horizontal overflow '+label);
      if(await page.$('#view[data-gfx-view="raid"],#view[data-gfx-view="legend"],#view[data-gfx-view="baron_journey"],#view[data-gfx-view="story_events"],#view[data-gfx-view="conq"]')){
        const hud=await page.evaluate(()=>{
          const h=document.querySelector('header.top').getBoundingClientRect(),v=document.querySelector('#view').getBoundingClientRect();
          return {top:h.top,bottom:h.bottom,viewTop:v.top,viewBottom:v.bottom,scrollY:window.scrollY,doc:document.documentElement.scrollHeight,height:innerHeight};
        });
        assert.ok(hud.top>=-1&&hud.viewTop>=hud.bottom-1&&hud.viewBottom<=hud.height+1&&hud.scrollY===0&&hud.doc<=hud.height+1,'expedition HUD '+label+' '+JSON.stringify(hud));
      }
      await page.screenshot({path:path.join(shots,width+'-global05-'+label+'.png')});
    };
    await run("campaign20Start();S.campTab='L';S.campCh.L=0;set_view('camp');render()");
    await page.waitForSelector('.c20-home',{visible:true,timeout:15000});
    // A boot-scheduled login calendar may have opened between the common
    // startup dismissal and entering campaign. Close it via the real button
    // now that the campaign owns the view; never bypass the pointer-hit check.
    if(await page.$('.ui03-calendar-overlay .ui03-close[data-iclose]'))
      await click('.ui03-calendar-overlay .ui03-close[data-iclose]');
    await page.waitForFunction(()=>!document.querySelector('.ui03-calendar-overlay'),{timeout:10000});
    await expeditionShot('campaign-home','.c20-home');
    const assertCampaignRoot=async()=>{
      const geometry=await page.$eval('.c31-root',root=>{
        const r=root.getBoundingClientRect(),s=getComputedStyle(root);
        return {x:r.x,y:r.y,w:r.width,h:r.height,opacity:s.opacity,position:s.position,viewport:[innerWidth,innerHeight],scroll:root.scrollHeight>root.clientHeight+1,docHeight:document.documentElement.scrollHeight,bodyHeight:document.body.scrollHeight,scrollY:window.scrollY,legacyHeader:getComputedStyle(document.querySelector('header.top')).display};
      });
      assert.ok(Math.abs(geometry.x)<=1&&Math.abs(geometry.y)<=1&&Math.abs(geometry.w-geometry.viewport[0])<=1&&Math.abs(geometry.h-geometry.viewport[1])<=1&&geometry.opacity==='1'&&geometry.position==='fixed'&&!geometry.scroll&&geometry.docHeight<=geometry.viewport[1]+1&&geometry.bodyHeight<=geometry.viewport[1]+1&&geometry.scrollY===0&&geometry.legacyHeader==='none','campaign full viewport '+JSON.stringify(geometry));
    };
    await assertCampaignRoot();
    const beforeCampaign=await run('JSON.stringify(S.cleared)');
    const r31Audit=await page.evaluate(async()=>{
      const root=document.querySelector('.c31-root'),style=getComputedStyle(root);
      const keys=['chapter','console','dossier','frame','pin-boss','pin-locked','pin-next','pin-passed','pin-selected','portal-L','portal-D','portal-C','reward-seat'];
      const decoded=await Promise.all(keys.map(async k=>{
        const url=style.getPropertyValue('--c31-'+k).trim().match(/^url\(["']?(.*?)["']?\)$/)?.[1];
        if(!url)return false;
        const img=new Image();img.src=url;try{await img.decode();return img.naturalWidth>0}catch{return false}
      }));
      return {decoded,portalCount:root.querySelectorAll('.c20-cover').length,wallet:root.querySelectorAll('.c31-wallet button').length};
    });
    assert.equal(r31Audit.portalCount,3);
    assert.equal(r31Audit.wallet,4);
    assert.ok(r31Audit.decoded.every(Boolean),'all approved R3.1 assets decode: '+JSON.stringify(r31Audit));
    // The guaranteed reward preview must not consume RNG or duplicate the
    // victory formula; validate all 210 IDs against the existing function.
    assert.equal(await run(`(()=>{const original=Math.random;try{Math.random=()=>.5;const expected=NODES.map((_,i)=>{const {sol,pl,folio}=campReward(i,3,true);return {sol,pl,folio}});Math.random=()=>{throw Error('preview consumed RNG')};return JSON.stringify(expected)===JSON.stringify(NODES.map((_,i)=>campRewardBase(i,3)))}finally{Math.random=original}})()`),true);
    const covers=await page.evaluate(async()=>{
      const images=[...document.querySelectorAll('.c31-cover-art')].map(e=>getComputedStyle(e).backgroundImage.match(/url\(["']?(.*?)["']?\)/)?.[1]);
      return Promise.all(images.map(async src=>{if(!src)return false;const i=new Image();i.src=src;try{await i.decode();return i.naturalWidth>0}catch{return false}}));
    });
    assert.deepEqual(covers,[true,true,true],'three immutable cover artworks decode');
    await click('[data-c20="dark"]');
    await page.waitForSelector('.campaign20-canvas',{visible:true,timeout:35000});
    assert.equal(await run('S.campTab'),'D');
    await assertCampaignRoot();
    await click('[data-c20="home"]');
    await click('[data-c20="story"]');
    await page.waitForSelector('.campaign20-canvas',{visible:true,timeout:35000});
    await page.waitForFunction(()=>document.querySelector('#c20world')?.classList.contains('campaign20-3d-ready'),{timeout:35000});
    await page.evaluate(()=>{window.__gfx05Canvas=document.querySelector('.campaign20-canvas')});
    await expeditionShot('light-map','.c20-map');
    await assertCampaignRoot();
    const campaignLayout=await page.evaluate(()=>{
      const root=document.querySelector('.c31-root'),world=root.querySelector('.c20-world'),card=root.querySelector('.c20-card');
      const fit=e=>{const r=e.getBoundingClientRect();return r.left>=-1&&r.right<=innerWidth+1&&r.top>=-1&&r.bottom<=innerHeight+1};
      const controls=[...root.querySelectorAll('.c20-head button,.c20-chapbar button,.c20-card button')];
      const pins=[...world.querySelectorAll('.c20-pin')].filter(e=>getComputedStyle(e).visibility==='visible');
      const w=world.getBoundingClientRect(),c=card.getBoundingClientRect();
      return {fits:controls.every(fit),targets:controls.every(e=>e.getBoundingClientRect().height>=39),wide:w.width>=innerWidth*.85,joined:Math.abs(w.bottom-c.top)<=2,rewardCount:card.querySelectorAll('.c31-reward').length,pins:pins.length,pinArt:pins.every(e=>getComputedStyle(e).backgroundImage.includes('pin-')),scroll:document.documentElement.scrollHeight<=innerHeight+1};
    });
    assert.ok(campaignLayout.fits&&campaignLayout.targets&&campaignLayout.wide&&campaignLayout.joined&&campaignLayout.rewardCount===4&&campaignLayout.pins>0&&campaignLayout.pinArt&&campaignLayout.scroll,JSON.stringify(campaignLayout));
    await click('[data-c20="chapters"]');
    await expeditionShot('chapter-picker','.c20-picker');
    await click('[data-c20chapter="0"]');
    await click('[data-c20="detail"]');
    await expeditionShot('mission-story','.c20-dialog');
    await click('[data-c20tab="foes"]');
    await expeditionShot('mission-foes','.c20-dialog');
    await click('[data-c20tab="rewards"]');
    await expeditionShot('mission-rewards','.c20-dialog');
    if(await page.$('.c20-pages button:not(:disabled)')){
      await click('.c20-pages button:not(:disabled)');
      await expeditionShot('mission-rewards-page','.c20-dialog');
    }
    await click('[data-c20="back"]');
    assert.ok(await page.evaluate(()=>window.__gfx05Canvas===document.querySelector('.campaign20-canvas')),'same map canvas across mission tabs');
    await click('[data-c20side="D"]');
    await page.waitForSelector('.campaign20-canvas',{visible:true,timeout:35000});
    await expeditionShot('dark-map','.c20-map');
    await click('[data-c20="home"]');
    await click('[data-c20="chron"]');
    await page.waitForSelector('.campaign20-canvas',{visible:true,timeout:35000});
    await expeditionShot('chron-map','.c20-map');
    await click('[data-c20="home"]');
    assert.equal(await run('JSON.stringify(S.cleared)'),beforeCampaign,'campaign navigation must not mutate progress');
    await click('.c20-head [data-v="lobby"]');
    await run("set_view('raid');render()");
    assert.equal(await page.$eval('header.top',e=>getComputedStyle(e).display),'none','raid has its own full viewport header');
    assert.equal(await page.$('.c20-home'),null,'campaign shell released on exit');
    const raidFrame=async(label,selector)=>{
      await expeditionShot('raid-'+label,selector);
      if(locationFormat==='index.html'&&['home','active','result'].includes(label))console.log('RAID_FRAME '+width+' '+label+' '+await page.screenshot({type:'jpeg',quality:62,encoding:'base64'}));
    };
    await click('[data-raidtier="5"]');
    assert.equal(await page.$eval('[data-raidstart="5"]',e=>e.disabled),false);
    assert.equal(await page.evaluate(()=>document.querySelectorAll('.r2-loot .r2-item').length),9,'all nine live reward cells');
    assert.ok(await page.evaluate(async()=>{const imgs=[...document.querySelectorAll('.raid-art img')];await Promise.all(imgs.map(img=>img.decode()));return imgs.every(img=>img.naturalWidth>0)}),'R5 original assets decode');
    await raidFrame('home','.raid-art');
    // The global HUD updates the monotonic timestamps of capped energy on
    // every render. Permit exactly those two clock updates, never a balance,
    // progress, entitlement or durable-save mutation.
    const previewSnapshot=()=>run('({save:JSON.parse(JSON.stringify(S)),cap:{water:WMAX(),candle:CMAX()},now:todayKey.clock.regenNow(),disk:localStorage.getItem("dune-goh-v1"),backup:localStorage.getItem("dune-goh-v1.backup")})');
    const beforePreview=await previewSnapshot();
    await click('[data-raidpreview="75"]');
    const afterPreview=await previewSnapshot();
    for(const key of ['water','candle']){
      const ts=key+'Ts',prior=beforePreview.save[ts],next=afterPreview.save[ts];
      if(next!==prior){
        assert.ok(beforePreview.save[key]>=beforePreview.cap[key]&&afterPreview.save[key]===beforePreview.save[key]&&next>=prior&&next<=afterPreview.now,'only normal capped-energy clock movement is allowed: '+key);
        afterPreview.save[ts]=prior;
      }
    }
    assert.deepEqual(afterPreview.save,beforePreview.save,'forecast is read only apart from capped-energy clocks');
    assert.equal(afterPreview.disk,beforePreview.disk,'forecast never writes the primary save');
    assert.equal(afterPreview.backup,beforePreview.backup,'forecast never writes the backup');
    assert.equal(await page.$eval('.r2-loot h3',e=>e.textContent),'ПРОГНОЗ · 75%');
    await click('[data-raidcurrent="1"]');
    await click('[data-raidmodal="rules"]');
    await raidFrame('rules','.r2-dialog');
    await click('.r2-dialog [data-raidmodal=""]');
    const oldBudget=await run('raid2Budget(S).left');
    await click('[data-raidstart="5"]');
    assert.equal(await run('S.raid.version'),2);
    assert.equal(await run('raid2Budget(S).left'),oldBudget-1);
    // Seed valid progress for a deterministic UI settlement; the combat rule
    // itself is covered by the focused engine and transaction contracts.
    assert.equal(await run("loadSave.writer.transact(()=>{S.raid.hp=1472000;S.raid.used=['leto'];S.raid.log=[{squad:['leto'],dmg:1728000}];return {ok:true}}).ok"),true,'seeded expedition progress must be durably committed');
    await run('render()');
    assert.equal(await run('S.raid.hp'),1472000);
    const activeLayout=await page.evaluate(()=>{
      const boss=document.querySelector('.r2-boss'),foot=boss.querySelector('.r2-boss-foot'),btn=foot.querySelector('button');
      const a=boss.getBoundingClientRect(),b=btn.getBoundingClientRect(),top=boss.querySelector('.r2-boss-top').getBoundingClientRect(),bottom=foot.getBoundingClientRect();
      const hit=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2);
      return {within:b.bottom<=a.bottom+1&&b.top>=a.top-1&&b.left>=a.left-1&&b.right<=a.right+1,disjoint:top.bottom<=bottom.top+1,hit:btn.contains(hit),boss:a.toJSON(),button:b.toJSON(),top:top.toJSON(),foot:bottom.toJSON()};
    });
    assert.ok(activeLayout.within&&activeLayout.disjoint&&activeLayout.hit,'active raid mechanics must be visible and reachable '+JSON.stringify(activeLayout));
    await raidFrame('active','.raid-art.active');
    await click('.r2-bottom [data-raidmodal="finish"]');
    await raidFrame('confirm','.r2-dialog');
    const expected=await run('raid2Quote(S,5,S.raid.maxHp-S.raid.hp,S.raid.maxHp,S.raid.week).teeth');
    const teeth=await run('S.teeth');
    await click('.r2-dialog [data-raidend]');
    assert.equal(await run('S.raid'),null);
    assert.equal(await run('S.teeth'),teeth+expected);
    await raidFrame('result','.r2-result');
    await click('.r2-result [data-close]');
    await run("set_view('legend');render()");
    await expeditionShot('legend','#view[data-gfx-view="legend"]');
    const catalogueArt=await page.evaluate(async()=>{const imgs=[...document.querySelectorAll('.lg-card-figure img')];return Promise.all(imgs.map(async img=>{try{await img.decode();return img.naturalWidth===416&&img.naturalHeight===352}catch{return false}}));});
    assert.deepEqual(catalogueArt,[true,true],'both actual scene crops decode');
    const artVars=await page.evaluate(()=>[...document.querySelectorAll('.lg-card')].map(e=>{const style=getComputedStyle(e),btn=getComputedStyle(e.querySelector('.lg-primary')),name=getComputedStyle(e.querySelector('.lg-card-info h2'));return style.getPropertyValue('--lg-theme').includes('url(')&&style.getPropertyValue('--lg-render').includes('url(')&&btn.backgroundImage.includes('button-primary.')&&!btn.backgroundImage.includes('c3-')&&btn.color==='rgb(33, 29, 22)'&&name.color==='rgb(243, 228, 202)';}));
    assert.deepEqual(artVars,[true,true],'real scene assets, single-action plate and readable catalogue text');
    if(locationFormat==='index.html')console.log('LEGEND_FRAME '+width+' catalog '+await page.screenshot({type:'jpeg',quality:62,encoding:'base64'}));
    await scrollTap('[data-v="baron_journey"]');
    await expeditionShot('baron','.bh9journey');
    const legendReal=async(id)=>{
      await page.waitForFunction(id=>{const host=document.querySelector('[data-lg-model="'+id+'"]');return !!(host&&host.querySelector('canvas')&&HERO_STAGE?.alive&&HERO_STAGE.def?.id===id&&HERO_STAGE.isCur()&&HERO_STAGE.scene.isReady());},{timeout:60000},id);
      assert.equal(await run('B3.EngineStore.Instances.filter(e=>!e.isDisposed).length'),1);
      await legendLayout();
    };
    const legendLayout=async()=>{
      const fit=await page.evaluate(()=>{
        const root=document.querySelector('.lg-root'),body=document.querySelector('.lg-stage-content');
        const rect=e=>e.getBoundingClientRect(), within=(a,b)=>a.left>=b.left-1&&a.top>=b.top-1&&a.right<=b.right+1&&a.bottom<=b.bottom+1;
        const rr=rect(root),r=rect(body),rows=[...body.children],boxes=rows.map(rect),chapter=body.querySelector('.lg-chapter'),team=body.querySelector('.lg-team'),reward=body.querySelector('.lg-rewards'),actions=body.querySelector('.lg-actions');
        const controls=[...root.querySelectorAll('.lg-head button,.lg-tabs button,.lg-node,.lg-members button,.lg-actions button')];
        const primary=actions.querySelector('.lg-primary'),paint=getComputedStyle(primary),primaryArt=primary.disabled?!paint.backgroundImage.includes('button-primary.')&&paint.color==='rgb(197, 184, 162)':paint.backgroundImage.includes('button-primary.')&&paint.color==='rgb(33, 29, 22)';
        return {primaryArt,root:root.scrollHeight<=root.clientHeight+1&&document.documentElement.scrollHeight<=innerHeight+1,rows:boxes.every(x=>within(x,r))&&boxes.slice(1).every((x,i)=>x.top>=boxes[i].bottom-1),text:[...chapter.children].every(e=>within(rect(e),rect(chapter)))&&chapter.scrollHeight<=chapter.clientHeight+1,team:[...team.querySelectorAll('.lg-team-label,.lg-members button,.lg-team-info')].every(e=>within(rect(e),rect(team))),reward:[...reward.children].every(e=>within(rect(e),rect(reward))),actions:[...actions.children].every(e=>within(rect(e),rect(actions))),controls:controls.every(e=>rect(e).height>=43&&within(rect(e),rr)),boxes:boxes.map(x=>[x.x,x.y,x.width,x.height])};
      });
      assert.ok(fit.primaryArt&&fit.root&&fit.rows&&fit.text&&fit.team&&fit.reward&&fit.actions&&fit.controls,'Legend stage geometry '+JSON.stringify(fit));
    };
    await legendReal('baron_legend');
    await expeditionShot('baron-real','.lg-model canvas');
    const legendFrame=async label=>{if(locationFormat==='index.html'){const data=await page.screenshot({type:'jpeg',quality:62,encoding:'base64'});console.log('LEGEND_FRAME '+width+' '+label+' '+data);}};
    await legendFrame('baron-dossier');
    for(let i=0;i<5;i++){await scrollTap('[data-bh9-stage="'+i+'"]');await legendLayout();}
    await scrollTap('[data-bh9-stage="0"]');
    await scrollTap('[data-lg-tab="requirements"]');
    assert.ok(await page.$('.lg-req-list .lg-req'));
    await expeditionShot('baron-requirements','.lg-req-list');
    await legendFrame('baron-requirements');
    await scrollTap('[data-lg-tab="stages"]');
    await scrollTap('[data-bh9-stage="1"]');
    assert.equal(await page.$eval('[data-bh9-stage="1"]',e=>e.getAttribute('aria-pressed')),'true');
    await expeditionShot('baron-stage','.bh9journey');
    await scrollTap('.bh9journey [data-v="legend"]');
    await scrollTap('[data-lg-enter="muaddib"]');
    await legendReal('muaddib');
    await expeditionShot('muaddib-real','.lg-model canvas');
    await legendFrame('muaddib-dossier');
    for(let i=0;i<5;i++){await scrollTap('[data-lg-stage="'+i+'"]');await legendLayout();}
    await legendFrame('muaddib-final');
    await scrollTap('[data-lg-track="muaddib"]');
    assert.equal(await page.$eval('[data-lg-track="muaddib"]',e=>e.getAttribute('aria-pressed')),'true');
    const beforeGoal=await run('JSON.stringify(S.roster)');
    const expectedGoal=await run('Object.entries(JREQ.muaddib).filter(([id,r])=>{const p=prog(id);return p.stars<7||p.gear<13||(p.relic||0)<r;}).map(([id])=>id).sort()');
    await run("set_view('squad');render()");
    assert.deepEqual(await page.evaluate(()=>Array.from(document.querySelectorAll('.rgrid [data-hc]:has(.r-legend-goal)'),e=>e.dataset.hc).sort()),expectedGoal);
    await click('.ros [data-rdd="f"]');await click('.ros [data-rstatus="goal"]');
    assert.deepEqual(await page.evaluate(()=>Array.from(document.querySelectorAll('.rgrid [data-hc]:not([hidden])'),e=>e.dataset.hc).sort()),expectedGoal);
    // Status changes apply immediately but leave the filter modal open.
    assert.equal(await page.$eval('.ros #rpop-f',e=>e.hidden),false);
    await click('.ros .rfilter-done');
    assert.equal(await page.$eval('.ros #rpop-f',e=>e.hidden),true);
    assert.deepEqual(await page.evaluate(()=>Array.from(document.querySelectorAll('.rgrid [data-hc]:not([hidden])'),e=>e.dataset.hc).sort()),expectedGoal);
    await click('.ros [data-rdd="f"]');
    await click('.ros .rfilter-actions [data-rreset="1"]');
    await click('.ros .rfilter-done');
    assert.equal(await page.$eval('.ros #rpop-f',e=>e.hidden),true);
    assert.equal(await page.$eval('.ros [data-rdd="f"]',e=>e.getAttribute('aria-expanded')),'false');
    assert.equal(await page.evaluate(()=>document.querySelectorAll('.rgrid [data-hc]:not([hidden])').length),await run('CHARS.filter(c=>!c.npc).length'));
    assert.equal(await run('JSON.stringify(S.roster)'),beforeGoal);
    await run("set_view('legend');render()");
    await scrollTap('[data-lg-track="muaddib"]');
    await scrollTap('.lg-dossier [data-v="legend"]');
    await scrollTap('[data-v="story_events"]');
    await expeditionShot('story-event','.storyev');
    await scrollTap('[data-story-stage="1"]');
    assert.equal(await page.$eval('[data-story-stage="1"]',e=>e.getAttribute('aria-pressed')),'true');
    await expeditionShot('story-stage','.storyev');
    await run("set_view('conq');render()");
    await expeditionShot('jihad','#view[data-gfx-view="conq"]');
    if(await page.$('[data-cqdiff="easy"]:not(:disabled)')){
      await scrollTap('[data-cqdiff="easy"]');
      await expeditionShot('jihad-start','#view[data-gfx-view="conq"]');
      assert.equal(await run('cq().diff'),'easy');
      if(await page.$('[data-cqdisk]')){
        const startFits=await page.$$eval('[data-cqdisk]',els=>els.every(e=>{const b=e.getBoundingClientRect(),p=e.closest('.cqdiffs').getBoundingClientRect();return b.top>=p.top-1&&b.bottom<=p.bottom+1&&b.bottom<=innerHeight+1}));
        assert.ok(startFits,'all starter disk actions fit without scrolling');
        await scrollTap('[data-cqdisk]');
        assert.equal(await run('!!cq().pick'),false);
        // Keep the real disk receipt alive while opening the next dialog.
        // This is the visual overlap seen on both landscape sizes.
        assert.ok(await page.$eval('.toast',e=>e.textContent.includes('диск')));
        await page.$eval('#view',e=>e.scrollTop=0);
        await scrollTap('[data-cqres]');
        const receipt=await page.evaluate(()=>[...document.querySelectorAll('.toast')].map(e=>({visibility:getComputedStyle(e).visibility,pointer:getComputedStyle(e).pointerEvents})));
        assert.ok(receipt.length>0&&receipt.every(x=>x.visibility==='hidden'&&x.pointer==='none'),'stale disk receipt must not obscure the energy modal: '+JSON.stringify(receipt));
        await expeditionShot('jihad-energy-after-disk','.cqcbox');
        await scrollTap('.cqcbox .btn[data-close="1"]');
      }
    }
    if(await page.$('[data-cqres]')){
      await page.$eval('#view',e=>e.scrollTop=0);
      await expeditionShot('jihad-active','#view[data-gfx-view="conq"]');
      await scrollTap('[data-cqenter][data-cqsec="0"]');
      assert.ok(await page.$('.cq11mapview .cqmap'));
      await scrollTap('[data-cqinspect]');
      assert.ok(await page.$('#overlay .cq-nodebox'));
      const nodeAction=await page.$eval('#overlay .cq-nodebox [data-cqgo]',e=>{const r=e.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight});
      assert.ok(nodeAction,'battle action must remain visible without scrolling the dossier');
      const rewardGeometry=await page.$eval('#overlay .cq11nodereward',e=>{
        const rect=x=>{const r=x.getBoundingClientRect();return {top:r.top,bottom:r.bottom,left:r.left,right:r.right}};
        const b=rect(e),p=rect(e.closest('.cqdet')),info=rect(e.parentElement.querySelector('.cdinfo')),act=rect(e.parentElement.querySelector('.cq11nodeacts'));
        const children=[...e.children].map(rect);
        const hit=document.elementFromPoint((b.left+b.right)/2,(b.top+b.bottom)/2);
        return {b,p,info,act,children,visible:!!hit&&e.contains(hit),outsideScroll:!e.closest('.cdinfo'),fit:b.top>=Math.max(p.top,info.bottom)-1&&b.bottom<=Math.min(p.bottom,act.top,innerHeight)+1&&b.left>=0&&b.right<=innerWidth+1&&children.every(r=>r.top>=b.top-1&&r.bottom<=b.bottom+1&&r.left>=b.left-1&&r.right<=b.right+1)};
      });
      assert.ok(rewardGeometry.fit&&rewardGeometry.visible&&rewardGeometry.outsideScroll,'first battle reward must be visible and pinned without scrolling: '+JSON.stringify(rewardGeometry));
      await expeditionShot('jihad-node','#overlay .cq-nodebox');
      await scrollTap('#overlay .cq11modalhead [data-close]');
      await scrollTap('[data-cqscreen="overview"]');
      await scrollTap('[data-cqscreen="rewards"]');
      assert.equal(await page.$$eval('.cq11rewardline > *',e=>e.length),35);
      assert.equal(await page.$$eval('.cq11rewardline .cqchest',e=>e.length),7);
      const railBounds=await page.$eval('.cq11rail',e=>({w:e.clientWidth,sw:e.scrollWidth,h:e.clientHeight,sh:e.scrollHeight}));
      assert.ok(railBounds.sw>railBounds.w&&railBounds.sh<=railBounds.h+1,'reward rail scrolls only horizontally '+JSON.stringify(railBounds));
      const viewBounds=await page.$eval('#view',e=>({h:e.clientHeight,sh:e.scrollHeight}));
      assert.ok(viewBounds.sh<=viewBounds.h+1,'no outer view overflow '+JSON.stringify(viewBounds));
      await expeditionShot('jihad-rewards','.cq11rewards');
      await scrollTap('[data-cqscreen="overview"]');
      await scrollTap('[data-cqdisks]');
      assert.equal(await page.$$eval('.cq11slots > *',e=>e.length),5);
      await expeditionShot('jihad-disks','.cq11diskbox');
      await scrollTap('.cq11diskbox .cq11modalhead [data-close]');
      await scrollTap('[data-cqenter][data-cqsec="0"]');
      await page.$eval('.cqmap',e=>e.scrollIntoView({block:'center'}));
      await expeditionShot('jihad-map','.cqmap');
      await scrollTap('[data-cqres]');
      await expeditionShot('jihad-energy','.cqcbox');
      await scrollTap('.cqcbox .btn[data-close="1"]');
    }

}
