import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
const dir=path.resolve('dist/squad-lab'), out=path.resolve('dist/squad-evidence');
fs.mkdirSync(out,{recursive:true});
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.svg':'image/svg+xml','.woff2':'font/woff2','.txt':'text/plain','.wasm':'application/wasm'};
const server=http.createServer((req,res)=>{const file=path.resolve(dir,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!file.startsWith(dir+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);res.end();return;}res.setHeader('content-type',mime[path.extname(file)]||'application/octet-stream');fs.createReadStream(file).pipe(res);});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await puppeteer.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl']});
const report=[];
try{
 for(const [w,h] of [[844,390],[667,375]]){
 const page=await browser.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')console.log(m.text());});
 try{
 await page.setViewport({width:w,height:h,deviceScaleFactor:1,isMobile:true,hasTouch:true});
 await page.goto('http://127.0.0.1:'+server.address().port+'/artifact.html');
 await page.waitForFunction(()=>window.__squadLab?.stage.host.frames>2,{timeout:120000});
 const info=await page.evaluate(()=>window.__squadLab.inspect());
 assert.equal(info.actors.length,5);assert.equal(info.canvas,1);
 assert.ok(info.actors.every(a=>a.meshes>0));assert.equal(info.actors.filter(a=>a.authored).length,4,'authored model count');
 assert.ok(info.actors[0].position[2]>info.actors[1].position[2]);
 await page.screenshot({path:path.join(out,w+'-A.png')});
 await page.click('#lab-fold');await new Promise(r=>setTimeout(r,1000));assert.equal(await page.evaluate(()=>window.__squadLab.inspect().fold),true);
 await page.screenshot({path:path.join(out,w+'-B.png')});
 await page.click('#lab-open');
 const removed=info.selected[0];await page.click('[data-lab-remove="'+removed+'"]');
 assert.equal(await page.evaluate(()=>window.__squadLab.selected.length),4);assert.ok(await page.$('[data-lab-add="'+removed+'"]'));
 await page.screenshot({path:path.join(out,w+'-partial.png')});
 await page.click('[data-lab-add="'+removed+'"]');assert.equal(await page.evaluate(()=>window.__squadLab.selected.length),5);
 assert.equal(await page.$('[data-lab-add="'+removed+'"]'),null);
 await page.click('#lab-leader');await page.click('[data-lab-lead="'+removed+'"]');assert.equal(await page.evaluate(()=>window.__squadLab.selected[0]),removed);
 assert.deepEqual(errors,[]);report.push({w,h,info,errors});
 }catch(e){await page.screenshot({path:path.join(out,w+'-failure.png')}).catch(()=>{});report.push({w,h,error:String(e),errors});throw e;}finally{await page.close();}
 }
}finally{fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));await browser.close();server.close();}
