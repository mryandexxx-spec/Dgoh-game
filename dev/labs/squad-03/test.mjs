import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
const dir=path.resolve('dist/squad-lab'), out=path.resolve('dist/squad-evidence');
fs.mkdirSync(out,{recursive:true});
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.svg':'image/svg+xml','.woff2':'font/woff2','.txt':'text/plain','.wasm':'application/wasm'};
const server=http.createServer((req,res)=>{const file=path.resolve(dir,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!file.startsWith(dir+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);res.end();return;}const ext=path.extname(file),type=mime[ext]||'application/octet-stream';res.setHeader('content-type',type+(['.html','.js','.css','.json','.txt'].includes(ext)?'; charset=utf-8':''));fs.createReadStream(file).pipe(res);});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await puppeteer.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl']});
const report=[];
try{
 for(const [w,h] of [[844,390],[667,375]]){
 const page=await browser.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')console.log(m.text());});
 try{
 await page.setViewport({width:w,height:h,deviceScaleFactor:1,isMobile:true,hasTouch:true});
 await page.goto('http://127.0.0.1:'+server.address().port+'/artifact.html');
 await page.waitForFunction(()=>window.__squadLabError||window.__squadLab?.stage.host.frames>2,{timeout:90000});
 assert.equal(await page.evaluate(()=>window.__squadLabError||null),null,'3D initialization error');
 const info=await page.evaluate(()=>window.__squadLab.inspect());
 const fullPower=await page.$eval('#lab-power',e=>e.textContent);assert.ok(/[0-9]/.test(fullPower));assert.ok(await page.$eval('#lab-enemy-power',e=>/[0-9]/.test(e.textContent)));
 assert.equal(await page.$eval('#squad-lab h1',e=>e.textContent),'Подготовка к бою');assert.equal(await page.$('#squad-lab .status'),null);
 assert.equal(info.actors.length,5);assert.equal(info.canvas,1);assert.ok(await page.evaluate(()=>!!window.__squadLab.stage.ground&&!!window.__squadLab.stage.sky&&!window.__squadLab.stage.plate),'production 3D terrain and sky, no art plate');
 assert.ok(info.actors.every(a=>a.meshes>0));assert.equal(info.actors.filter(a=>a.authored).length,4,'authored model count');
 assert.ok(info.actors[0].position[2]>info.actors[1].position[2]);
 assert.ok(info.layout.actors.every(a=>a.extent.source==='mesh'),'mesh extents measured');
 const checkLabels=()=>page.evaluate(()=>{const scene=document.querySelector('#squad-lab .scene').getBoundingClientRect(),labels=[...document.querySelectorAll('#squad-lab .tag')].map(e=>e.getBoundingClientRect()).sort((a,b)=>a.left-b.left);return labels.every((r,i)=>r.left>=scene.left-1&&r.right<=scene.right+1&&(!i||r.left>=labels[i-1].right-1));});assert.ok(await checkLabels(),'A labels inside and separated');
 await page.screenshot({path:path.join(out,w+'-A.png')});
 await page.click('#lab-fold');await new Promise(r=>setTimeout(r,1000));assert.equal(await page.evaluate(()=>window.__squadLab.inspect().fold),true);
 const folded=await page.evaluate(()=>window.__squadLab.inspect());assert.ok(folded.layout.distance<info.layout.distance,'B camera closer');assert.ok(await checkLabels(),'B labels inside and separated');
 await page.screenshot({path:path.join(out,w+'-B.png')});
 await page.click('#lab-open');await page.waitForFunction(()=>{const s=window.__squadLab.stage;return Math.abs(s.w-s.cv.clientWidth)<2&&s.w<innerWidth*.85;});
 const removed=info.selected[0];
 // Select an interior point on the live mesh, not the first edge pixel of
 // an animated outline. No mocked click, no retry and no label fallback.
 const pt=await page.evaluate(id=>{const s=window.__squadLab.stage,cv=s.cv,r=cv.getBoundingClientRect();const match=(x,y)=>{const hit=s.scene.pick(x,y,m=>!!m.metadata?.labId&&m.isEnabled());return hit?.hit&&hit.pickedMesh.metadata.labId===id&&document.elementFromPoint(r.left+x,r.top+y)===cv;};let best=null;for(let y=Math.max(50,r.height*.3);y<r.height*.7;y+=5)for(let x=r.width*.35;x<r.width*.65;x+=5){if(!match(x,y))continue;let score=0;for(const dx of [-5,0,5])for(const dy of [-5,0,5])if(match(x+dx,y+dy))score++;if(!best||score>best.score)best={x:r.left+x,y:r.top+y,score};if(score===9)return best;}return best;},removed);
 assert.ok(pt&&pt.score>=5,'Leader mesh has a tappable interior');await page.touchscreen.tap(pt.x,pt.y);
 await page.waitForFunction(()=>window.__squadLab.selected.length===4,{timeout:5000});assert.equal(await page.evaluate(()=>window.__squadLab.selected.length),4);assert.equal(await page.evaluate(id=>window.__squadLab.selected.includes(id),removed),false,'the touched hero was removed');assert.ok(await page.$('[data-lab-add="'+removed+'"]'));
 assert.notEqual(await page.$eval('#lab-power',e=>e.textContent),fullPower);
 await page.screenshot({path:path.join(out,w+'-partial.png')});
 await page.click('[data-lab-add="'+removed+'"]');assert.equal(await page.evaluate(()=>window.__squadLab.selected.length),5);
 assert.equal(await page.$('[data-lab-add="'+removed+'"]'),null);
 await page.click('#lab-enemy');await page.screenshot({path:path.join(out,w+'-enemy.png')});await page.click('[data-lab-close]');
 await page.click('#lab-leader');await page.screenshot({path:path.join(out,w+'-leader.png')});await page.click('[data-lab-lead="'+removed+'"]');assert.equal(await page.evaluate(()=>window.__squadLab.selected[0]),removed);
 assert.deepEqual(errors,[]);report.push({w,h,info,errors});
 }catch(e){await page.screenshot({path:path.join(out,w+'-failure.png')}).catch(()=>{});report.push({w,h,error:String(e),errors});throw e;}finally{await page.close();}
 }
}finally{fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));await browser.close();server.close();}
