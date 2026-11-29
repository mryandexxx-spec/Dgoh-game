
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer-core';
import {serve} from '../lib/serve.mjs';
const html=path.resolve(process.argv[2]||'dist/pwa/index.html'), save=fs.readFileSync(new URL('../fixtures/saves/01-legacy-v1.json',import.meta.url),'utf8');
const chrome=process.env.CHROME_PATH||['/usr/bin/google-chrome','/usr/bin/chromium'].find(fs.existsSync);assert.ok(chrome);
const out=path.resolve('dist/battle-result-shots',path.basename(html,'.html'));fs.mkdirSync(out,{recursive:true});
const server=await serve(path.dirname(html)), browser=await puppeteer.launch({executablePath:chrome,headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try {
 for(const [w,h,gfx] of [[844,390,'med'],[667,375,'low']]){
  const page=await browser.newPage(), errors=[];page.on('pageerror',e=>errors.push(e.message));
  const screenshot=async label=>{await page.evaluate(()=>document.fonts.ready);await page.screenshot({path:path.join(out,w+'-'+label+'.png')});};
  try{
   await page.setViewport({width:w,height:h,deviceScaleFactor:1,isMobile:true,hasTouch:true,isLandscape:true});
   await page.evaluateOnNewDocument((save,gfx)=>{localStorage.setItem('dune-goh-v1',save);localStorage.setItem('dune-gfx',JSON.stringify({p:gfx,auto:0}));localStorage.setItem('dune-cine-off','true');try{Object.defineProperty(navigator,'serviceWorker',{value:undefined,configurable:true});}catch{};if(gfx==='low'){const g=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...a){return /^webgl/.test(t)?null:g.call(this,t,...a);};}},save,gfx);
   if(gfx==='low')await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);
   await page.goto(server.url(path.basename(html)),{waitUntil:'load',timeout:75000});
   await page.waitForFunction(()=>{try{const s=start.writerLifecycle();return s.armed&&!s.blocked&&s.writer.status==='owned'&&!document.getElementById('splash');}catch{return false;}},{timeout:60000});
   const run=c=>page.evaluate(c=>(0,eval)(c),c);
   const quantities=async(expected=null)=>{
    const rows=await page.evaluate(()=>{
      const list=document.querySelector('.br-rewards');
      if(!list)return [];
      return [...list.querySelectorAll('.br-grid .rwt')].map(t=>{
        const q=t.querySelector('.rwq'),art=t.querySelector('.rwa'),label=t.querySelector('.rwc'),r=q.getBoundingClientRect(),ar=art.getBoundingClientRect(),lr=label.getBoundingClientRect(),tr=t.getBoundingClientRect();
        const med=t.querySelector('.rwmed'),mr=med?.getBoundingClientRect();
        const st=getComputedStyle(q);
        return {key:t.dataset.info,value:q.textContent.trim().replace(/\s+/g,' '),ok:r.width>0&&r.height>0&&r.top>=ar.bottom-1&&lr.top>=r.bottom-1&&r.bottom<=tr.bottom+1&&(!mr||mr.bottom<=ar.bottom+1)&&st.visibility==='visible'&&st.display!=='none'&&Number(st.opacity)>.99};
      });
    });
    assert.ok(rows.length>0&&rows.every(r=>r.ok&&/^[+×]?\d/.test(r.value)),JSON.stringify(rows));
    if(expected)assert.deepEqual(rows.map(r=>[r.key,r.value]),expected);
   };
   const settledShot=async label=>{
     // Screenshot the authored completed loot pose independently of software
     // GPU speed. Actual natural transition and native skip are still tested.
     await page.evaluate(()=>{for(const e of document.querySelectorAll('.br-grid .rwa,.br-grid .rwt'))for(const a of e.getAnimations({subtree:true}))if(Number.isFinite(a.effect?.getComputedTiming().endTime))a.finish();});
     await screenshot(label);
   };
   const layout=async()=>{
    const r=await page.evaluate(()=>{const e=document.querySelector('#battle .br-result'), box=e.querySelector('.br-settlement'),main=e.querySelector('.br-main'), footer=e.querySelector('.br-actions'), b=box.getBoundingClientRect(),m=main.getBoundingClientRect(),f=footer.getBoundingClientRect();return{phase:e.dataset.phase, main:[main.clientHeight,main.scrollHeight], inside:m.bottom<=f.top+1&&f.bottom<=b.bottom+1&&b.right<=innerWidth+1,buttons:[...footer.querySelectorAll('button')].map(e=>{const r=e.getBoundingClientRect();return r.height>=44&&r.left>=b.left&&r.right<=b.right+1&&r.bottom<=b.bottom+1&&e.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))})};});
    assert.equal(r.phase,'result');assert.ok(r.inside,JSON.stringify(r));assert.ok(r.main[1]<=r.main[0]+1,JSON.stringify(r));assert.ok(r.buttons.every(Boolean),JSON.stringify(r));
   };
   // Natural completion is tested independently; hold the clock for the native
   // skip test so DevTools round trips cannot tap a newly revealed action.
   const skip=async()=>{
     const p=await page.$eval('#battle .br-result',el=>{
       if(el.dataset.phase!=='cinema')return null;
       clearTimeout(el.brTimer);el.brTimer=0;
       const b=el.querySelector('.br-skip'),r=b.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
       return {x,y,hit:!!document.elementFromPoint(x,y)?.closest('.br-skip')};
     });
     if(p){assert.ok(p.hit,'skip must be the actual topmost control');await page.touchscreen.tap(p.x,p.y);}
     await page.waitForFunction(()=>document.querySelector('#battle .br-result')?.dataset.phase==='result');
   };
   // Actual campaign battle with verified writer; do not mock reward calls.
   await run("closeInfo(true);closeOverlay();S.skipDlg=true;set_view('camp');render();startBattle(3);");
   await page.waitForFunction(()=>!!BT?.B&&!BT.done,{timeout:60000});
   assert.equal(await page.$('#battle .dlgwrap'),null,'fixture must enter actual combat before settlement');
   await run("BT.B.over='A';finish()");
   await page.waitForSelector('#battle .br-result');
   assert.ok(await run("BT.done && loadSave.writer.check().ok"));
   const settled=await run("localStorage.getItem('dune-goh-v1')");
   if(gfx==='med'){assert.equal(await page.$eval('.br-result',e=>e.dataset.phase),'cinema');assert.equal(await page.$$eval('.br-cinema .br-star.earned',e=>e.length),3);// Validate real authored animation timelines, not a narrow GPU wall-clock window.
    const timings=await page.evaluate(()=>[...document.querySelectorAll('.br-cinema .br-star.earned .br-star-on')].map(e=>{const a=e.getAnimations().find(a=>a.animationName==='br-stamp');return a?{delay:a.effect.getTiming().delay,duration:a.effect.getTiming().duration,fill:a.effect.getTiming().fill}:null}));
    assert.deepEqual(timings,[350,820,1290].map(delay=>({delay,duration:620,fill:'both'})));
    // A real arena frame with the earned stars at their authored final pose.
    // Sampling the CSS timeline for a screenshot does not alter settlement or the transition timer.
    await page.evaluate(()=>{for(const e of document.querySelectorAll('.br-cinema .br-star.earned .br-star-on')){const a=e.getAnimations().find(a=>a.animationName==='br-stamp');a.finish();} });
    await screenshot('stars');}
   // Natural completion is tested independently from the immediate native skip.
   await page.waitForFunction(()=>document.querySelector('#battle .br-result')?.dataset.phase==='result',{timeout:10000});await layout();await settledShot('campaign-win');await quantities();
   assert.ok(await page.$$eval('.br-grid .rwt',e=>e.length>=3));
   const receipt=await page.$eval('.br-rewards',e=>({tiles:e.querySelectorAll('.rwt').length,height:e.clientHeight,scroll:e.scrollHeight,children:[...e.children].map(c=>({class:c.className,tag:c.tagName,height:c.getBoundingClientRect().height,text:c.textContent.slice(0,180)}))}));
    assert.ok(receipt.tiles>6||receipt.scroll<=receipt.height+1,'ordinary reward list may not scroll: '+JSON.stringify(receipt));
   assert.equal(await run("localStorage.getItem('dune-goh-v1')"),settled);
   await run("finish()");assert.equal(await run("localStorage.getItem('dune-goh-v1')"),settled);
   await run("leaveBattle();startBattle(3)");
   await page.waitForFunction(()=>!!BT?.B&&!BT.done,{timeout:60000});
   assert.equal(await page.$('#battle .dlgwrap'),null,'no pending story dialog');
   await run("BT.B.over='B';finish()");
   await page.waitForSelector('#battle .br-result[data-tone=loss]');await skip();await layout();await screenshot('loss');
   if(gfx==='med'){
     const retained=await page.evaluate(()=>{
       const el=document.querySelector('#battle .br-result'),b=el.querySelector('.br-actions button:last-child');
       const before=localStorage.getItem('dune-goh-v1');
       b.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true,detail:1}));
       return el.isConnected&&localStorage.getItem('dune-goh-v1')===before;
     });
     assert.ok(retained,'late cinematic click must not navigate or mutate save');
     await page.waitForSelector('#battle .br-result[data-phase="result"] [data-tocamp]:not([disabled])',{visible:true,timeout:5000});
   }
   assert.ok(await page.$('.br-refund'));
   await run("leaveBattle()");
   // Render all remaining outcome presentations from committed-style receipts,
   // with no mutation of the writer, to cover small viewports and edge lists.
   for(const [label,mode,won,stars,raid] of [['one','camp',true,1,null],['two','conq',true,2,null],['trial','trial',true,3,null],['journey','journey',true,0,null],['raid','raid',false,0,{damage:124800,hp:322064,contribution:12.4,progress:.68,killed:false}],['boss','raid',true,0,{damage:124800,hp:0,contribution:12.4,progress:1,killed:true}],['ordinary-notes','camp',true,3,null],['many','camp',true,3,null]]){
    await page.evaluate(({mode,won,stars,raid,label})=>{const host=document.createElement('div');host.id='battle';host.className='battle';const el=document.createElement('div');el.className='result '+(won?'won':'lost');document.querySelector('#overlay').appendChild(host);
      const lines=['+'+amt('sol',2400),'+'+amt('pl',320),'+'+amt('cry',15),'+'+amt('folio',4),'+'+amt('seal',1)];
      if(label==='many')lines.push(...lines,...lines);
      if(label==='ordinary-notes')lines.push('+'+amt('wol',1),'Осколки героев на 7★ обменены на водяные кольца','Уровень аккаунта повышен');
      const markup='<h3>'+(raid?.killed?'Червь повержен':'Победа')+'</h3>'+(stars?'<div class="stars">'+starStr(stars,3)+'</div>':'')+'<ul>'+lines.map(l=>'<li>'+l+'</li>').join('')+'</ul>';
      battleResultArt(el,markup,'<button class="btn go" data-leave="1">Дальше</button>',{mode,title:'Проверка результата'},won,30,raid);
      host.appendChild(el);
    },{mode,won,stars,raid,label});
    await skip();await layout();await settledShot(label);
    if(!raid||raid.killed){
      const expected=[['sol','+2 400'],['pl','+320'],['cry','+15'],['folio','+4'],['seal','+1']];
      await quantities(label==='many'?[...expected,...expected,...expected]:label==='ordinary-notes'?[...expected,['wol','+1']]:expected);
    }
    if(raid&&!raid.killed){assert.ok(await page.$('.br-raid-data .br-meter'));assert.ok(await page.$eval('.br-raid-data',e=>e.scrollHeight<=e.clientHeight+1));}
    if(label==='ordinary-notes'){
      const d=await page.$eval('.br-rewards',e=>({single:e.classList.contains('br-single'),height:e.clientHeight,scroll:e.scrollHeight,notes:e.textContent.includes('Уровень аккаунта повышен'),tiles:e.querySelectorAll('.rwt').length}));
      assert.ok(d.single&&d.tiles===6&&d.notes&&d.scroll<=d.height+1,JSON.stringify(d));
    }
    if(label==='many')assert.ok(await page.$eval('.br-rewards',e=>e.scrollHeight>e.clientHeight));
    await page.evaluate(()=>document.querySelector('#battle')?.remove());
   }
   assert.deepEqual(errors,[]);
  }catch(e){console.error('BATTLE-RESULTS failure',path.basename(html),w,h,gfx,e.stack,JSON.stringify(errors));console.error('BATTLE-RESULTS state',await page.evaluate(()=>({phase:document.querySelector('.br-result')?.dataset.phase,dialog:!!document.querySelector('.dlgwrap'),overlays:[...document.querySelectorAll('#overlay2 > *,#overlay > *')].map(e=>e.className),buttons:[...document.querySelectorAll('.br-actions button,.br-skip')].map(e=>{const r=e.getBoundingClientRect();return {text:e.textContent,rect:[r.x,r.y,r.width,r.height],hit:document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.outerHTML.slice(0,200)}})})).catch(()=>null));await screenshot('failure').catch(()=>{});throw e;}finally{await page.close();}
 }
}finally{await browser.close();await server.close();}
console.log('PASS BATTLE-RESULTS live writer, 1/2/3/no stars, raid/loss, skip, LOW, overflow and repeat settlement');
