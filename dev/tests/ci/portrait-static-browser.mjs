// ROSTER-PORTRAIT-01: actual compiled raster bytes, no WebGL/baker,
// both mobile sizes, offline cache and fail-closed missing artwork.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import puppeteer from 'puppeteer-core';
import {serve} from '../lib/serve.mjs';
const html=path.resolve(process.argv[2]||'dist/pwa/index.html'),dir=path.dirname(html);
const ids=['duncan','paul','muaddib','leto','jessica'];
const models={"duncan":["models/duncan-meshy.dgm","assets/models/duncan-meshy.f10d7d40.dgm"],"paul":["models/paul-meshy.dgm","assets/models/paul-meshy.467722e3.dgm"],"muaddib":["models/muad-dib-legend.dgm","assets/models/muad-dib-legend.b2597689.dgm"],"leto":["models/leto-meshy.dgm","assets/models/leto-meshy.6816b1f0.dgm"],"jessica":["models/jessica-meshy.dgm","assets/models/jessica-meshy.5a03286e.dgm"]};
const urls={},digest={};
for(const id of ids){
  const bytes=await fs.readFile('assets/ui/portraits/'+id+'.webp');
  const model=await fs.readFile('assets/'+models[id][0]);
  assert.equal('assets/'+models[id][0].replace('.dgm','.'+crypto.createHash('sha256').update(model).digest('hex').slice(0,8)+'.dgm'),models[id][1],'portrait source revision '+id);
  assert.equal(bytes.toString('ascii',0,4),'RIFF');assert.equal(bytes.toString('ascii',8,12),'WEBP');
  assert.equal(bytes.toString('ascii',12,16),'VP8X');assert.ok(bytes[20]&16,'alpha '+id);
  assert.ok(bytes.length<20000,'portrait budget '+id);
  digest[id]=crypto.createHash('sha256').update(bytes).digest('hex');
  urls[id]='assets/ui/portraits/'+id+'.'+digest[id].slice(0,8)+'.webp';
  assert.deepEqual(await fs.readFile(path.join(dir,urls[id])),bytes);
}
const pwa=path.basename(html)==='index.html';
if(pwa){const sw=await fs.readFile(path.join(dir,'sw.js'),'utf8');const list=JSON.parse(/const ASSETS = (\[[^\n]*\]);/.exec(sw)[1]);for(const url of Object.values(urls))assert(list.includes(url),'offline manifest '+url);}
const save=JSON.parse(await fs.readFile('tests/fixtures/saves/03-late.json','utf8'));
for(const [id,p] of Object.entries(save.roster)){if(ids.includes(id))Object.assign(p,{stars:7,lvl:85,gear:13,relic:id==='leto'?0:5});else if(['gurney','thufir','yue'].includes(id))Object.assign(p,{lvl:1,gear:1,relic:0});}
const fixture=JSON.stringify(save);
const chrome=process.env.CHROME_PATH||['/usr/bin/google-chrome','/usr/bin/chromium'].find(existsSync);
assert(chrome,'Chromium required');
const server=await serve(dir);
// Match the actual tail.html registration guard: localhost for the SW case,
// numeric loopback for ordinary and fault-injection cases. Never stub the native API.
const directUrl=server.url(path.basename(html));
const swUrl=directUrl.replace('127.0.0.1','localhost');
const browser=await puppeteer.launch({executablePath:chrome,headless:true,args:['--no-sandbox','--disable-webgl','--disable-background-networking']});
const shots=path.resolve('shop-art-shots',path.basename(html,'.html'),'portrait-static');await fs.mkdir(shots,{recursive:true});
try{
 for(const [width,height,quality,fail] of [[844,390,'med',false],[667,375,'low',false],[667,375,'low',true]]){
  const ctx=await browser.createBrowserContext();
  try{
   const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.setViewport({width,height,deviceScaleFactor:1,isMobile:true,hasTouch:true,isLandscape:true});
   const useSW=pwa&&!fail&&width===844;
   const entryUrl=useSW?swUrl:directUrl;
   await page.evaluateOnNewDocument((save,p)=>{
    if(!localStorage.getItem('dune-goh-v1'))localStorage.setItem('dune-goh-v1',save);
    localStorage.setItem('dune-gfx',JSON.stringify({p,auto:0}));
    localStorage.setItem('dune-cine-off','true');window.__DGOH_PERF_NO_BAKE__=true;
   },fixture,quality);
   if(fail){await page.setRequestInterception(true);page.on('request',req=>req.url().includes('/'+urls.jessica)?req.abort():req.continue());}
   const boot=async()=>{
    await page.goto(entryUrl,{waitUntil:'load',timeout:75000});
    await page.waitForFunction(()=>{try{const p=start.writerLifecycle();return p.armed&&!p.blocked&&p.writer.status==='owned';}catch{return false;}},{timeout:35000});
    await page.waitForFunction(()=>!document.getElementById('splash')&&performance.now()>3500&&!document.querySelector('.toast'),{timeout:20000});
    await page.evaluate(async()=>{await loadStaticFaces();closeInfo(true);closeOverlay();set_view('squad');render();rosterSet('f','atr');});
   };
   const verify=async()=>{
    const result=await page.evaluate(async({ids,fail,digest,urls})=>{
     if(HAS_GL||Object.keys(BAKED).length)throw Error('GPU/baked dependency');
     const found={};
     for(const id of ids){
      const def=CH[id],face=STATIC_FACES.get(id),card=document.querySelector('[data-hc="'+id+'"]:not([hidden])');
      if(!card)throw Error('Missing card '+id);
      const rect=card.getBoundingClientRect(),hit=document.elementFromPoint(rect.left+rect.width/2,rect.top+rect.height/2);
      if(!hit||!card.contains(hit)||rect.bottom>innerHeight+1)throw Error('Covered card '+id);
      if(assetUrl('ui/portraits/'+id+'.webp')!==urls[id])throw Error('Wrong hashed URL '+id);
      if(fail&&id==='jessica'){
       if(face||figureSVG(def)!==figureSVG2D(def))throw Error('Missing artwork fallback failed');
       BAKED[id]={full:'blob:legacy-full',face:'blob:legacy-face'};
       if(!figureSVG(def).includes('blob:legacy-face'))throw Error('Legacy face fallback failed');
       delete BAKED[id];continue;
      }
      const im=card.querySelector('.rim svg image');if(!face||im?.getAttribute('href')!==face)throw Error('Missing exact portrait '+id);
      const image=new Image();image.src=face;await image.decode();
      if(image.naturalWidth!==256||image.naturalHeight!==256)throw Error('Wrong raster size '+id);
      const bytes=await (await fetch(face)).arrayBuffer();
      const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))).map(x=>x.toString(16).padStart(2,'0')).join('');
      if(hash!==digest[id])throw Error('Different captured bytes '+id);
      BAKED[id]={full:'blob:legacy-full',face:'blob:legacy-face'};
      if(!figureSVG(def).includes(face)||!figureSVG(def,true).includes('blob:legacy-full')||bakedFullPortraitUrl(id)!=='blob:legacy-full')throw Error('Face/full separation '+id);
      delete BAKED[id];found[id]=hash;
     }
     if(figureSVG(CH.gurney)!==figureSVG2D(CH.gurney))throw Error('Unapproved hero changed');
     return found;
    },{ids,fail,digest,urls});
    assert.equal(Object.keys(result).length,fail?4:5);
   };
   await boot();
   if(!useSW)assert.equal(await page.evaluate(()=>!!navigator.serviceWorker?.controller),false,'direct/fault case must not be SW controlled');
   await verify();
   if(!fail){
    await page.screenshot({path:path.join(shots,width+'-'+quality+'.png')});
    if(pwa){const data=await page.screenshot({type:'jpeg',quality:76,encoding:'base64'});for(const chunk of data.match(/.{1,1000}/g))console.log('PORTRAIT_INTEGRATED_'+width+':'+chunk);}
   }
   if(useSW){
    // The first face requests can precede SW activation. Re-fetch the same
    // immutable URLs through the actual controlled page, not via Cache.put.
    await page.waitForFunction(()=>!!navigator.serviceWorker.controller,{timeout:60000});
    const cached=await page.evaluate(async urls=>{
      const rows=await Promise.all(Object.values(urls).map(async url=>{
        const response=await fetch(url);
        if(!response.ok)throw Error('Controlled portrait fetch failed: '+url);
        await response.arrayBuffer();
        return [url,!!await caches.match(new URL(url,location.href).href)];
      }));
      return Object.fromEntries(rows);
    },urls);
    assert.ok(Object.values(cached).every(Boolean),'SW must cache all five portrait assets: '+JSON.stringify(cached));
    console.log('PASS controlled portrait cache',JSON.stringify(cached));
    await page.setOfflineMode(true);await boot();await verify();await page.screenshot({path:path.join(shots,'844-offline.png')});
   }
   assert.deepEqual(errors,[],`${path.basename(html)} ${width} ${quality} ${fail?'fault':useSW?'offline':'direct'} page errors`);console.log('PASS static portraits',path.basename(html),width,quality,fail?'fallback':useSW?'offline':'online');
  }finally{await ctx.close();}
 }
}finally{await browser.close();await server.close();}
