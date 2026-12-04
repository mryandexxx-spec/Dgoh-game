// ROSTER-PORTRAIT-01: offline authoring experiment, not runtime code.
// Run from dev after existing build: node tools/portrait-studio.mjs
// Optional arguments: built index.html, output dir. Requires existing Chromium.
// All shots are from the game's actual authored DGM, pose system and Baker.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import puppeteer from 'puppeteer-core';
import {serve} from '../tests/lib/serve.mjs';

const html=path.resolve(process.argv[2]||'dist/pwa/index.html');
const out=path.resolve(process.argv[3]||'dist/portrait-studio');
const save=JSON.parse(await fs.readFile('tests/fixtures/saves/03-late.json','utf8'));
// Isolated visual fixture: all five subjects in the first gallery row.
for(const [id,p] of Object.entries(save.roster)) {
  if(['duncan','paul','muaddib','leto','jessica'].includes(id))Object.assign(p,{stars:7,lvl:85,gear:13,relic:id==='leto'?0:5});
  else if(['gurney','thufir','yue'].includes(id))Object.assign(p,{lvl:1,gear:1,relic:0});
}
const fixture=JSON.stringify(save);
await fs.mkdir(out,{recursive:true});
// Exploratory photo directions: yaw, crop height at reference stature,
// vertical target above head pivot, camera elevation, deterministic pose time.
const profiles={
  duncan: {asset:'models/duncan-meshy.dgm',showcase:true,key:'#fff0df',fill:0.92,poses:[
    [-.06,.46,.085,.025,.30],[-.06,.46,.085,.025,.30],[-.06,.46,.085,.025,.30]]},
  paul: {asset:'models/paul-meshy.dgm',showcase:false,key:'#fff0e2',fill:0.85,poses:[
    [.05,.43,.075,.015,.25],[.05,.43,.075,.015,.25],[.05,.43,.075,.015,.25]]},
  muaddib: {asset:'models/muad-dib-legend.dgm',showcase:false,key:'#ffe4bf',fill:0.84,poses:[
    [-.08,.46,.09,.015,.15],[-.08,.46,.09,.015,.15],[-.08,.46,.09,.015,.15]]},
  leto: {asset:'models/leto-meshy.dgm',showcase:true,key:'#f9eddf',fill:0.72,poses:[
    [-.58,.46,.085,.025,.75],[-.83,.46,.085,.02,.75],[-1.03,.49,.085,.025,.75]]},
  jessica: {asset:'models/jessica-meshy.dgm',showcase:false,key:'#fff0e5',fill:1.04,poses:[
    [-.54,.46,.085,.02,1.15],[-.78,.46,.085,.02,1.15],[-1.02,.49,.085,.02,1.15]]}
};
const ids=Object.keys(profiles), variants=['baseline','b'];
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',
  headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const srv=await serve(path.dirname(html));
const results={profiles,shots:{},previews:[],artAccepted:false};
const bytes=data=>Buffer.from(data.split(',')[1],'base64');
const newPage=async(width,height,quality)=>{
  const context=await browser.createBrowserContext();
  const page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.setViewport({width,height,deviceScaleFactor:1,isMobile:true,hasTouch:true,isLandscape:true});
  await page.evaluateOnNewDocument((save,p)=>{
    localStorage.setItem('dune-goh-v1',save);
    localStorage.setItem('dune-gfx',JSON.stringify({p,auto:0}));
    localStorage.setItem('dune-cine-off','true');
    window.__DGOH_PERF_NO_BAKE__=true;
    try{Object.defineProperty(navigator,'serviceWorker',{value:undefined});}catch{}
  },fixture,quality);
  await page.goto(srv.url(path.basename(html)),{waitUntil:'load'});
  await page.waitForFunction(()=>{try{const p=start.writerLifecycle();return p.armed&&!p.blocked&&p.writer.status==='owned';}catch{return false;}},{timeout:30000});
  // Wait for the real startup transition and migration toast, not just mounted DOM.
  await page.waitForFunction(()=>!document.getElementById('splash')&&performance.now()>3500&&!document.querySelector('.toast'),{timeout:20000});
  await page.evaluate(()=>{closeInfo(true);closeOverlay();set_view('squad');render();});
  return {page,errors,context};
};
const images={};
try{
  const {page,errors,context}=await newPage(844,390,'med');
  await page.evaluate(async()=>{if(!await loadB3())throw Error('Babylon not available');});
  // Muad'Dib loads outside the normal asset barrier. Never cache a placeholder.
  await page.waitForFunction(ids=>ids.every(id=>!!MODEL_DATA[id]),{timeout:90000},ids);
  for(const id of ids){
    images[id]={};
    for(const variant of variants){
      console.log('Capture',id,variant);
      const shot=await page.evaluate(async({id,p,variant})=>{
        const encode=blob=>new Promise((resolve,reject)=>{
          const f=new FileReader();f.onload=()=>resolve(f.result);f.onerror=reject;f.readAsDataURL(blob);
        });
        const source=assetUrl(p.asset);
        if(!source||!MODEL_DATA[id]||!CH[id])throw Error('Missing model: '+id);
        // Repair an earlier transient fallback only inside this isolated browser.
        if(MODEL_CACHE[id]===null)delete MODEL_CACHE[id];
        const studio=new Baker();
        try{
          const data=modelData(id);
          const actor=makeHuman3(CH[id],{scene:studio.scene,shadows:null,pbr:false});
          if(!actor.root._authored)throw Error('Procedural fallback: '+id);
          const meshes=actor.root.getChildMeshes(false);
          const textured=Object.entries(data.parts).filter(([,part])=>part.alb).map(([k])=>id+'_'+k);
          const ready=()=>textured.every(name=>{
            const m=meshes.find(m=>m.name===name);
            const texture=m?.material?.diffuseTexture||m?.material?.albedoTexture;
            return !!texture?.isReady();
          });
          const deadline=performance.now()+45000;
          while(!ready()&&performance.now()<deadline)await new Promise(r=>setTimeout(r,100));
          if(!ready())throw Error('Textures not ready: '+id);
          const isBaseline=variant==='baseline';
          const [yaw,crop,up,elevation,t]=isBaseline?[-.3,.64,.07,.03,1.3]:p.poses['abc'.indexOf(variant)];
          actor.base=V3(0,0,0);actor.face=0;actor.side='A';actor.phase=isBaseline?1.2:0;actor.def=CH[id];
          studio.showcase=!isBaseline&&p.showcase;
          poseHuman(studio,actor,10000,t,1);
          actor.root.rotation.y=yaw;
          actor.root.computeWorldMatrix(true);
          for(const m of meshes)m.computeWorldMatrix(true);
          actor.head.computeWorldMatrix(true);
          const hp=actor.head.getAbsolutePosition().clone(),scale=actor.h/1.95,fov=.5;
          hp.y+=up*scale;
          if(!isBaseline){
            const h=studio.scene.getLightByName('h'),k=studio.scene.getLightByName('k'),r=studio.scene.getLightByName('r'),r2=studio.scene.getLightByName('r2');
            h.intensity=p.fill;h.diffuse=col3('#f5eee4');h.groundColor=col3('#6e5c4d');
            k.intensity=id==='leto'?1.0:1.18;k.diffuse=col3(p.key);k.direction.copyFrom(V3(.38,-.40,-1));
            r.intensity=.65;r.diffuse=col3('#bdced7');r2.intensity=.35;r2.diffuse=col3('#e9c5a1');
          }
          const distance=crop*scale/2/Math.tan(fov/2);
          const face=await studio.shot(isBaseline?192:256,isBaseline?192:256,fov,
            V3(hp.x+(isBaseline ? .05 : 0),hp.y+elevation*scale,hp.z+distance),V3(hp.x,hp.y-(isBaseline ? .02 : 0),hp.z));
          if(!face)throw Error('No face: '+id+'/'+variant);
          // Keep the existing full-figure contract intact for the preview.
          let full=null;
          if(isBaseline){
            const H=actor.h,d=(H*1.12/2)/Math.tan(fov/2);
            full=await studio.shot(256,452,fov,V3(0,H*.55,d),V3(0,H*.5,0));
            if(!full)throw Error('No full figure: '+id);
          }
          const bmp=await createImageBitmap(face);
          const canvas=document.createElement('canvas');canvas.width=canvas.height=256;
          const ctx=canvas.getContext('2d');ctx.drawImage(bmp,0,0,256,256);bmp.close();
          const pixels=ctx.getImageData(0,0,256,256).data;
          let count=0,light=0,minX=256,minY=256,maxX=-1,maxY=-1;
          for(let i=0;i<pixels.length;i+=4)if(pixels[i+3]>16){
            const n=i/4,x=n%256,y=Math.floor(n/256);count++;
            minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);
            light+=.2126*pixels[i]+.7152*pixels[i+1]+.0722*pixels[i+2];
          }
          if(count<1000||count>65000)throw Error('Missing silhouette/alpha: '+id+'/'+variant);
          const webp=await new Promise(r=>canvas.toBlob(r,'image/webp',.94));
          if(!webp||webp.type!=='image/webp')throw Error('WebP encode failed');
          return {png:await encode(face),webp:await encode(webp),full:full?await encode(full):null,
            info:{source,authored:true,clip:actor.root._clip||null,renderer:studio.engine.getGlInfo().renderer,
              yaw,crop,up,elevation,t,opaquePixels:count,meanLuma:light/count,bounds:[minX,minY,maxX,maxY],bytes:webp.size}};
        }finally{studio.dispose();}
      },{id,p:profiles[id],variant});
      const {png,webp,full,info}=shot;
      results.shots[id]??={};results.shots[id][variant]=info;
      images[id][variant]=png;if(full)images[id].full=full;
      await fs.writeFile(path.join(out,id+'-'+variant+'.png'),bytes(png));
      if(variant!=='baseline')await fs.writeFile(path.join(out,id+'-'+variant+'.webp'),bytes(webp));
    }
  }
  // Produce a compact review sheet from actual GPU captures, never a mock.
  const sheet=await page.evaluate(async({images,ids,variants})=>{
    const c=document.createElement('canvas');c.width=360;c.height=950;
    const g=c.getContext('2d');g.fillStyle='#24231f';g.fillRect(0,0,c.width,c.height);
    g.font='16px sans-serif';g.textAlign='center';g.fillStyle='#f0e2c6';
    variants.forEach((v,i)=>g.fillText(v==='b'?'Selected':v,90+180*i,24));
    for(let i=0;i<ids.length;i++){
      const y=38+182*i;
      g.fillStyle='#f0e2c6';g.fillText(ids[i],180,y+12);
      for(let j=0;j<variants.length;j++){
        const x=90+180*j, im=new Image();im.src=images[ids[i]][variants[j]];await im.decode();
        g.save();g.beginPath();g.arc(x,y+93,70,0,Math.PI*2);g.clip();
        g.fillStyle='#191916';g.fillRect(x-70,y+23,140,140);g.drawImage(im,x-70,y+23,140,140);g.restore();
        g.beginPath();g.arc(x,y+93,71,0,Math.PI*2);g.strokeStyle='#8c7958';g.lineWidth=2;g.stroke();
      }
    }
    return c.toDataURL('image/jpeg',.78);
  },{images,ids,variants});
  await fs.writeFile(path.join(out,'contact-sheet.jpg'),bytes(sheet));
  assert.deepEqual(errors,[],'Capture page errors');
  await context.close();
  // Same authored PNGs rendered through ptRound/figureSVG in the real roster;
  // no new markup, CSS, save mutations, fake frames, or production hooks.
  for(const [width,height,quality] of [[844,390,'med'],[667,375,'low']]){
    const {page,errors,context}=await newPage(width,height,quality);
    for(const variant of variants){
      await page.evaluate(async({images,variant,ids})=>{
        // Preview the captured candidate rather than any already shipped static portrait.
        await loadStaticFaces();
        for (const id of ids) { const url=STATIC_FACES.get(id); if(url)URL.revokeObjectURL(url); STATIC_FACES.delete(id); }
        for(const id of ids){
          const old=BAKED[id];if(old){URL.revokeObjectURL(old.full);URL.revokeObjectURL(old.face);}
          const url=async data=>URL.createObjectURL(await (await fetch(data)).blob());
          BAKED[id]={full:await url(images[id].full),face:await url(images[id][variant])};
        }
        render();
      },{images,variant,ids});
      await page.evaluate(()=>rosterSet('f','atr'));
      await page.waitForFunction(()=>!document.getElementById('splash')&&!document.querySelector('.toast'),{timeout:20000});
      const fit=await page.evaluate(async ids=>{
        await document.fonts.ready;
        const rows=[];
        for(const id of ids){
          const card=document.querySelector('[data-hc="'+id+'"]:not([hidden])');
          const im=card?.querySelector('.rim svg image');
          if(!im||im.getAttribute('href')!==BAKED[id].face)throw Error('Missing real roster image: '+id);
          const image=new Image();image.src=im.getAttribute('href');await image.decode();
          const b=card.getBoundingClientRect();
          const hit=document.elementFromPoint(b.left+b.width/2,b.top+b.height/2);
          if(!hit||!card.contains(hit))throw Error('Roster card covered: '+id+' by '+hit?.outerHTML.slice(0,200));
          rows.push({id,w:b.width,h:b.height,visible:b.width>0&&b.height>0&&b.top>=0&&b.bottom<=innerHeight+1&&b.left>=0&&b.right<=innerWidth+1});
        }
        return rows;
      },ids);
      assert(fit.every(x=>x.visible),'Pilot hero not visible: '+JSON.stringify(fit));
      const file='roster-'+width+'-'+quality+'-'+variant+'.png';
      await page.screenshot({path:path.join(out,file)});
      await page.screenshot({path:path.join(out,file.replace('.png','.jpg')),type:'jpeg',quality:74});
      results.previews.push({file,width,height,quality,variant,fit});
    }
    assert.deepEqual(errors,[],'Preview errors');await context.close();
  }
  await fs.writeFile(path.join(out,'results.json'),JSON.stringify(results,null,2));
  console.log('Captured baseline and five selected poses, 4 unobstructed real roster frames; artistic acceptance pending.');
}finally{await browser.close();await srv.close();}
