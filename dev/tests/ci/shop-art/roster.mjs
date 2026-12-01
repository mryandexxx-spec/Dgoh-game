// Extracted from the existing SHOP-ART browser integration; assertions retained.
import assert from 'node:assert/strict';
import path from 'node:path';
export default async function roster({page,width,height,shots,run,click,scrollTap}) {
    // GLOBAL-03: actual roster/detail progression surfaces; no progression
    // action is executed. All screenshots are of mounted runtime DOM/WebGL.
    await run("closeInfo(true);closeOverlay();set_view('squad');render()");
    await page.waitForSelector('.ros .rgrid > button.hc:not([hidden])',{visible:true});
    const heroShot=async(label,selector)=>{
      await page.waitForSelector(selector,{visible:true,timeout:15000});
      await page.evaluate(async()=>{await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))});
      const geometry=await page.$eval(selector,e=>{const b=e.getBoundingClientRect();return {w:b.width,h:b.height,left:b.left,top:b.top,right:b.right,bottom:b.bottom}});
      assert.ok(geometry.w>0&&geometry.h>0&&geometry.left>=-1&&geometry.top>=-1&&geometry.right<=width+1&&geometry.bottom<=height+1,label+' '+JSON.stringify(geometry));
      await page.screenshot({path:path.join(shots,width+'-global03-'+label+'.png')});
    };
    assert.equal(await page.$eval('.ros .rdd',e=>getComputedStyle(e).borderTopColor),'rgb(128, 106, 71)');
    const queuedNotes=await run('NOTES.length');
    assert.equal(await page.$eval('#notes',e=>getComputedStyle(e).display),'none','queued notifications must not cover roster');
    await page.screenshot({path:path.join(shots,width+'-global03-roster.png')});
    await click('.ros [data-rdd="f"]');
    await heroShot('roster-filter','.ros #rpop-f');
    // The final faction must remain reachable through the menu's own scroll,
    // even on the compact phone. Restore All through the real filter buttons.
    const lastFaction=await page.$eval('#roster-faction',e=>e.options[e.options.length-1].value);
    const rosterBefore=await run("JSON.stringify(CHARS.filter(c=>!c.npc).map(c=>prog(c.id)))");
    const expectedRoster=await run("({count:CHARS.filter(c=>!c.npc).length,opened:CHARS.filter(c=>!c.npc&&prog(c.id).stars>0).length,power:fmt(CHARS.filter(c=>!c.npc&&prog(c.id).stars>0).reduce((n,c)=>n+unitPower(c,prog(c.id)),0))})");
    const collection=()=>page.$eval('#roster-count',e=>e.textContent);
    assert.equal(await collection(),expectedRoster.opened+' / '+expectedRoster.count);
    assert.equal(await page.$eval('#roster-power',e=>e.textContent),expectedRoster.power);
    await page.select('#roster-faction',lastFaction);
    assert.equal(await page.$eval('#roster-faction',e=>e.value),lastFaction);
    assert.ok(await page.$eval('#roster-active',e=>e.textContent.length>0));
    const filteredCount=await page.$$eval('.ros .rgrid > button.hc:not([hidden])',els=>els.length);
    assert.equal(await page.$eval('#roster-active .rfound',e=>e.textContent),'Найдено: '+filteredCount);
    assert.equal(await collection(),expectedRoster.opened+' / '+expectedRoster.count,'collection is independent of filters');
    assert.equal(await page.$eval('.ros .rdd',e=>getComputedStyle(e).borderTopColor),'rgb(178, 155, 110)','active filter bronze highlight');
    await click('.ros .rfilter-actions [data-rreset="1"]');
    assert.equal(await page.$eval('#roster-faction',e=>e.value),'all');
    await page.keyboard.press('Escape');
    assert.equal(await page.$eval('.ros #rpop-f',e=>e.hidden),true);
    assert.equal(await page.$eval('.ros [data-rdd="f"]',e=>e.getAttribute('aria-expanded')),'false');
    assert.equal(await page.$eval('.ros .rdd',e=>getComputedStyle(e).borderTopColor),'rgb(128, 106, 71)','reset returns inactive edge');
    const registry=await page.evaluate(async()=>{
      const root=document.querySelector('.roster-art'),grid=root.querySelector('.rgrid');
      const cards=[...grid.querySelectorAll('button.hc:not([hidden])')],bounds=grid.getBoundingClientRect();
      const fits=(e,card)=>{const b=e.getBoundingClientRect(),c=card.getBoundingClientRect();return b.width>0&&b.height>0&&b.left>=c.left-1&&b.right<=c.right+1&&b.top>=c.top-1&&b.bottom<=c.bottom+1&&c.left>=bounds.left-1&&c.right<=bounds.right+1};
      const images=[getComputedStyle(cards[0]).backgroundImage,getComputedStyle(cards[0].querySelector('.ring')).backgroundImage,getComputedStyle(root).getPropertyValue('--r5-legend'),getComputedStyle(root).getPropertyValue('--r5-pillar'),getComputedStyle(root).getPropertyValue('--r5-base')];
      const bad=[];for(const value of images){const url=value.match(/url\(["']?(.*?)["']?\)/)?.[1];if(!url){bad.push(value.slice(0,80));continue}const im=new Image();im.src=url;try{await im.decode()}catch{bad.push(url.slice(0,80))}}
      const noOverlap=cards.every(e=>{const n=e.querySelector('.nm').getBoundingClientRect(),p=e.querySelector('.hsh,.hmax').getBoundingClientRect();return n.bottom<=p.top+1});
      return {ids:cards.map(e=>e.dataset.hc),fit:cards.every(e=>fits(e,e)&&fits(e.querySelector('.ring'),e)&&fits(e.querySelector('.nm'),e)),noOverlap,bad,
        overflow:document.documentElement.scrollHeight>innerHeight+1||document.documentElement.scrollWidth>innerWidth+1,
        scrollable:grid.scrollHeight>grid.clientHeight,overflowY:getComputedStyle(grid).overflowY,background:getComputedStyle(root).backgroundImage,subtitle:getComputedStyle(document.querySelector('header.top .vname'),'::after').content,
        statSize:parseFloat(getComputedStyle(document.querySelector('#roster-count')).fontSize),
        statsFit:(()=>{
          const header=root.querySelector('.rhead').getBoundingClientRect();
          const metrics=[...root.querySelectorAll('.rmetric')];
          const boxes=metrics.map(e=>e.getBoundingClientRect());
          const all=metrics.flatMap(e=>[...e.children]).every(e=>{
            const b=e.getBoundingClientRect();
            return b.width>0&&b.height>0&&b.top>=header.top&&b.bottom<=header.bottom&&b.left>=header.left&&b.right<=header.right&&e.scrollWidth<=e.clientWidth+1;
          });
          return all&&boxes.length===2&&boxes[0].right<=boxes[1].left&&boxes[1].right<=root.querySelector('.rdd').getBoundingClientRect().left;
        })(),
        noPager:!root.querySelector('[data-rpage],.rpages,.rfoot'),
        initialRows:cards.filter(e=>e.getBoundingClientRect().bottom<=bounds.bottom+1).length};
    });
    assert.equal(registry.ids.length,expectedRoster.count);
    assert.equal(new Set(registry.ids).size,expectedRoster.count);
    assert.ok(registry.fit&&registry.noOverlap&&!registry.overflow&&registry.bad.length===0&&registry.scrollable&&registry.overflowY==='auto'&&registry.background==='none'&&registry.subtitle==='none'&&registry.noPager&&registry.statSize>=17&&registry.statsFit&&registry.initialRows>=(width===844?14:12),JSON.stringify(registry));
    const scrollLayout=()=>page.evaluate(()=>{
      const g=document.querySelector('#rgrid'),h=document.querySelector('header.top'),bar=document.querySelector('.ros .rhead');
      const box=e=>{const b=e.getBoundingClientRect();return {x:b.x,y:b.y,w:b.width,h:b.height}};
      return {grid:box(g),header:box(h),bar:box(bar),top:g.scrollTop,max:g.scrollHeight-g.clientHeight,document:window.scrollY,view:document.querySelector('#view').scrollTop};
    });
    const beforeScroll=await scrollLayout();
    // Real native Chromium touch swipe, not an assignment to scrollTop.
    const cdp=await page.createCDPSession();
    const x=Math.round(beforeScroll.grid.x+beforeScroll.grid.w/2),y=Math.round(beforeScroll.grid.y+beforeScroll.grid.h-28);
    const distance=Math.floor(beforeScroll.grid.h-56);
    // Keep the entire gesture within the gallery, including the final point.
    // On touch viewports Chromium may suppress wheel events after a touch fling.
    // Reach the end by additional native swipes instead of using mouse.wheel
    // or programmatically assigning scrollTop. Bound retries and require progress.
    const swipeGallery=async()=>{
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
      for(let i=1;i<=12;i++){
        await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:Math.round(y-distance*i/12)}]});
        await new Promise(r=>setTimeout(r,35));
      }
      await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      // Let the compositor finish any inertial motion before the next gesture.
      let prev=-1,stable=0;
      for(let i=0;i<30&&stable<3;i++){
        await new Promise(r=>setTimeout(r,100));
        const now=(await scrollLayout()).top;
        stable=Math.abs(now-prev)<0.5?stable+1:0;prev=now;
      }
    };
    try{
      await swipeGallery();
      assert.ok((await scrollLayout()).top>20,'native touch swipe moves gallery');
      // Chromium may swallow the first gesture after a compositor fling.
      // Permit a bounded retry without weakening the native end-of-list gate.
      // No synthetic scrollTop, wheel or JS navigation fallback.
      let stalled=0;
      for(let attempt=0;attempt<8;attempt++){
        const current=await scrollLayout();
        if(current.top>=current.max-2)break;
        await swipeGallery();
        const next=await scrollLayout();
        if(next.top>current.top||next.top>=next.max-2)stalled=0;
        else {
          stalled++;
          console.log('native gallery swipe stalled; retry',JSON.stringify({width,current,next,stalled}));
          assert.ok(stalled<3,'three consecutive native swipes failed: '+JSON.stringify({width,current,next}));
          await new Promise(r=>setTimeout(r,350));
        }
      }
    }finally{await cdp.detach()}
    const afterScroll=await scrollLayout();
    assert.ok(afterScroll.top>=afterScroll.max-2,'native touch reaches last row: '+JSON.stringify({width,afterScroll}));
    assert.deepEqual(afterScroll.header,beforeScroll.header,'fixed HUD while scrolling');
    assert.deepEqual(afterScroll.bar,beforeScroll.bar,'fixed filters and collection metrics while scrolling');
    assert.equal(afterScroll.document,0);assert.equal(afterScroll.view,0);
    const lastId=registry.ids.at(-1),lastSelector='.ros [data-hc="'+lastId+'"]';
    await page.screenshot({path:path.join(shots,width+'-roster-r56-bottom.png')});
    await click(lastSelector);
    assert.ok(await page.$('#overlay .hc'),'last hero opens from scrollport');
    await run('closeInfo(true);closeOverlay();render()');
    assert.ok(Math.abs((await scrollLayout()).top-afterScroll.top)<=2,'return to roster preserves scroll');
    await page.select('#rdd-s','nm');
    assert.equal((await scrollLayout()).top,0,'sorting resets scroll');
    assert.equal(await page.$eval('#rdd-s',e=>e.value),'nm');
    await page.select('#rdd-s','pw');
    await click('.ros [data-rdd="f"]');
    await click('.ros [data-rstatus="locked"]');
    await click('.ros .rfilter-done');
    assert.ok(await page.$$eval('.ros .rgrid > button.hc:not([hidden])',els=>els.length>0&&els.every(e=>e.classList.contains('lockd'))));
    await page.screenshot({path:path.join(shots,width+'-roster-r55-locked.png')});
    assert.equal(await collection(),expectedRoster.opened+' / '+expectedRoster.count);
    assert.equal(await page.$eval('#roster-active .rfound',e=>e.textContent),'Найдено: '+(expectedRoster.count-expectedRoster.opened));
    await click('.ros [data-rdd="f"]');
    await click('.ros .rfilter-actions [data-rreset="1"]');
    await click('.ros .rfilter-done');
    assert.equal(await run("JSON.stringify(CHARS.filter(c=>!c.npc).map(c=>prog(c.id)))"),rosterBefore,'filters and scrolling never change progression');
    const ranks=await run("Array.from({length:7},(_,i)=>ptRound(CH.duncan,{...prog('duncan'),stars:7,relic:i+1},{registry:true}))");
    for(let i=0;i<7;i++){assert.ok(ranks[i].includes('class="mem r-memory"')&&ranks[i].includes('Другая память: '+(i+1))&&ranks[i].includes('<b>'+(i+1)+'</b>'))}
    // R3: compare actual renderer for every rank and side; no-DP, locked and
    // other ptRound consumers must not receive the new registry frame.
    for(const html of ranks){assert.ok(html.includes('class="r-dp-frame"'));assert.equal((html.match(/<use href="#registry-dp-/g)||[]).length,4)}
    const dpStates=await run("['light','dark','mach'].map(side=>[0,1,7].map(relic=>ptRound({...CH.duncan,side},{...prog('duncan'),stars:7,relic},{registry:true})))");
    for(const [plain,active,max] of dpStates){assert.ok(!plain.includes('r-dp-frame')&&active.includes('r-dp-frame')&&max.includes('r-dp-frame'))}
    assert.ok(!(await run("ptRound(CH.duncan,{...prog('duncan'),stars:0,relic:7},{registry:true})")).includes('r-dp-frame'));
    assert.ok(!(await run("ptRound(CH.duncan,{...prog('duncan'),stars:7,relic:7})")).includes('r-dp-frame'));
    assert.ok((await run("ptRound(CH.muaddib,{...prog('muaddib'),stars:7,relic:7},{registry:true})")).includes(' legend dp-'));
    const dpFrames=await page.$$eval('.roster-art .hpt',els=>els.map(e=>{
      const active=!e.classList.contains('locked')&&['dp-light','dp-dark','dp-mach'].some(c=>e.classList.contains(c));
      const f=e.querySelector('.r-dp-frame');
      return {active,present:!!f,fit:!f||(()=>{const a=f.getBoundingClientRect(),b=e.getBoundingClientRect();return a.width>0&&a.height>0&&a.left>=b.left-1&&a.right<=b.right+1&&a.top>=b.top-1&&a.bottom<=b.bottom+1&&getComputedStyle(f).pointerEvents==='none'})()};
    }));
    assert.ok(dpFrames.some(e=>e.active)&&dpFrames.some(e=>!e.active)&&dpFrames.every(e=>e.active===e.present&&e.fit),JSON.stringify(dpFrames));
    await page.screenshot({path:path.join(shots,width+'-roster-dp-r3.png')});
    assert.equal(await run('NOTES.length'),queuedNotes,'roster does not dismiss reward notifications');
    assert.ok(await run('loadB3()'),'hero WebGL available');
    // Real native tap from the registry opens the existing hero route.
    await click('.ros [data-rdd="f"]');
    await page.select('#roster-faction','atr');
    await click('.ros .rfilter-done');
    await click('.ros [data-hc="duncan"]:not([hidden])');
    await page.waitForFunction(()=>{try{return !!document.querySelector('.hcfig canvas')&&(0,eval)('HERO_STAGE?.awake && HERO_STAGE.isCur()')}catch{return false}},{timeout:60000});
    await heroShot('hero-duncan','#overlay .hc');
    assert.equal(await page.$$eval('#overlay .hcgs',els=>els.length),6,'six gear slots');
    assert.equal(await page.$eval('#overlay .hc',e=>e.dataset.heroTheme),'atr');
    assert.equal(await page.$eval('#overlay .hc .hcib',e=>getComputedStyle(e).borderTopWidth),'1px');
    // Scroll a nested list only when required; then use native pointer input.
    const heroClick=async selector=>{
      await page.$eval(selector,e=>e.scrollIntoView({block:'nearest',inline:'nearest'}));
      await click(selector);
    };
    await heroClick('#overlay .hcsk:not(.gl)');
    await heroShot('skill','#overlay2 .swin');
    assert.ok(await page.$('#overlay2 .swtabs button[aria-selected="true"]'));
    await heroClick('#overlay2 .swtabs button[data-skt="1"]');
    assert.equal(await page.$eval('#overlay2 .swtabs button[data-skt="1"]',e=>e.getAttribute('aria-selected')),'true');
    await heroShot('skill-level','#overlay2 .swin');
    await run('closeInfo(true)');
    await heroClick('#overlay .hcgs');
    await heroShot('equipment','#overlay2 .e3sheet');
    await run('closeInfo(true)');
    await heroClick('#overlay .hcmem');
    await heroShot('memory','#overlay2 .memscr');
    await run('closeInfo(true)');
    await heroClick('#overlay [data-bio]');
    await heroShot('dossier','#overlay2 .ui06-dossier');
    await heroClick('#overlay2 [data-ui06-tab="stats"]');
    assert.equal(await page.$eval('#overlay2 [data-ui06-tab="stats"]',e=>e.getAttribute('aria-selected')),'true');
    await heroShot('dossier-stats','#overlay2 .ui06-dossier');
    await run("closeInfo(true);closeOverlay();openDetail('muaddib')");
    await page.waitForFunction(()=>{try{return (0,eval)("HERO_STAGE?.motionHero==='muaddib' && HERO_STAGE.awake && HERO_STAGE.isCur()")}catch{return false}},{timeout:60000});
    // Real clipping/hit check BEFORE any scroll: gear must be visible above
    // fixed footer, not merely present somewhere in the DOM.
    await heroShot('legend','#overlay .hc.has-ultimate');
    const legendLayout=await page.evaluate(()=>{
      const root=document.querySelector('#overlay .hc.has-ultimate');
      const panel=root.querySelector('.hcpilot-controls').getBoundingClientRect();
      const footer=root.querySelector('.hcmid').getBoundingClientRect();
      const gear=[...root.querySelectorAll('.hcgs')];
      const check=e=>{const b=e.getBoundingClientRect();return b.width>=44&&b.height>=44&&b.top>=panel.top-1&&b.bottom<=Math.min(panel.bottom,footer.top)+1&&e.contains(document.elementFromPoint(b.left+b.width/2,b.top+b.height/2))};
      const pinned=[root.querySelector('.hcleft > .hcsk.gl'),root.querySelector('.hcmem')];
      const skillList=root.querySelector('.hcsks'),skillBounds=skillList.getBoundingClientRect();
      const ordinary=[...skillList.querySelectorAll('.hcsk')].map(e=>{const b=e.getBoundingClientRect();return b.height>=44&&b.top>=skillBounds.top-1&&b.bottom<=skillBounds.bottom+1&&e.contains(document.elementFromPoint(b.left+b.width/2,b.top+b.height/2))});
      return {gear:gear.length,slots:gear.map(check),pinned:pinned.map(check),skills:skillList.clientHeight,ordinary,rects:Object.fromEntries(['.hcpilot-controls','.hcright','.hcleft','.hc-capline','.hcsk.gl','.hcsks','.hcsks .hcsk','.hcmem','.hcgear','.hcmid'].map(s=>{const e=root.querySelector(s),b=e.getBoundingClientRect();return [s,{y:b.y,h:b.height,scroll:e.scrollHeight,client:e.clientHeight}]}))};
    });
    console.log('GLOBAL-03 legend geometry',width,height,JSON.stringify(legendLayout));
    assert.ok(legendLayout.gear===6&&legendLayout.slots.every(Boolean)&&legendLayout.pinned.every(Boolean)&&legendLayout.skills>=44&&legendLayout.ordinary.length>0&&legendLayout.ordinary.every(Boolean),JSON.stringify(legendLayout));
    assert.ok(await page.$('#overlay .hcleft > .hcsk.gl'),'legend ultimate retained');
    await heroClick('#overlay .hcsk.gl');
    await heroShot('ultimate','#overlay2 .swin');
    await run('closeInfo(true);closeOverlay()');
    // Locked view: use the real roster definition and an isolated fixture
    // override, restoring the original progress before shop assertions.
    const savedHero=await run("structuredClone(prog('duncan'))");
    try{
      await run("Object.assign(prog('duncan'),{stars:0,relic:0});openDetail('duncan')");
      await heroShot('locked','#overlay .hc.locked');
      assert.equal(await page.$$eval('#overlay .hcgs',els=>els.length),0);
      assert.equal(await page.$eval('#overlay .hcmem',e=>e.disabled),true);
    }finally{
      await run('closeInfo(true);closeOverlay();Object.assign(prog("duncan"),'+JSON.stringify(savedHero)+')');
    }

}
