// JESSICA-3D source/runtime integrity; verifies packed data, rest skin and accessories.
import fs from 'node:fs';
import assert from 'node:assert/strict';
const file=new URL('../assets/models/jessica-meshy.dgm',import.meta.url),b=fs.readFileSync(file);
assert.equal(b.toString('ascii',0,4),'DGM1');const base=8+b.readUInt32LE(4),d=JSON.parse(b.toString('utf8',8,base));
function values(ref,Type){const [off,len]=ref['@b'];assert(off>=0&&base+off+len<=b.length);const copy=Uint8Array.from(b.subarray(base+off,base+off+len));return new Type(copy.buffer);}
assert.equal(d.v,5);assert.equal(d.jointFormat,'local-trs');assert.equal(d.joints.length,37);
const names=new Set();for(const [name,p,parent,q,scale]of d.joints){assert(!names.has(name));assert(!parent||names.has(parent),'parent-first order');assert([...p,...q,...scale].every(Number.isFinite));assert(Math.abs(Math.hypot(...q)-1)<1e-5);names.add(name);}
assert.deepEqual(Object.keys(d.parts),['body','hood','mantle']);
const triangles={};for(const [name,p]of Object.entries(d.parts)){
 const pos=values(p.p,Int16Array),normal=values(p.nr,Int8Array),uv=values(p.uv,Uint16Array),j=values(p.j,Uint8Array),w=values(p.w,Uint8Array),ix=values(p.i,Uint16Array);
 assert.equal(pos.length,p.n*3);assert.equal(normal.length,p.n*3);assert.equal(uv.length,p.n*2);assert.equal(w.length,p.n*4);assert.equal(j.length,w.length);assert.equal(ix.length%3,0);assert(Math.max(...ix)<p.n);
 for(let k=0;k<p.n;k++){assert.equal(w[k*4]+w[k*4+1]+w[k*4+2]+w[k*4+3],255);for(let z=0;z<4;z++)assert(j[k*4+z]<37);}
 if(name==='mantle'){assert(ix.length/3<=1500);assert(Array.from(j).some(x=>x>=28));}
 if(name==='hood')assert(ix.length/3<=1700);
 triangles[name]=ix.length/3;
}
assert(triangles.body<=12500,'approved ~12k source budget');
assert.deepEqual(Object.keys(d.clips),['Idle','Approach','Return','Attack','Special','Ultimate','Hit','Dodge','Death','Victory']);
for(const [name,c]of Object.entries(d.clips)){
 assert(c.duration>0);const targets=new Set();
 for(const t of c.tracks){assert(names.has(t.joint));assert(!targets.has(t.joint+':'+t.path));targets.add(t.joint+':'+t.path);const times=values(t.times,Float32Array),vs=values(t.values,Float32Array);assert.equal(vs.length,times.length*t.componentCount);assert(times.length>1);assert.equal(times[0],0);for(let i=1;i<times.length;i++)assert(times[i]>times[i-1]);assert(Array.from(vs).every(Number.isFinite));if(t.path==='rotation')for(let i=0;i<vs.length;i+=4)assert(Math.abs(Math.hypot(...vs.subarray(i,i+4))-1)<1e-4);}
 for(const panel of ['back','left','right'])for(let k=0;k<3;k++){assert(targets.has(panel+k+':rotation'),name+' cloth rotation');assert(targets.has(panel+k+':translation'),name+' cloth clearance');}
}
console.log('PASS JESSICA-3D DGM integrity: one 37-bone skin, 10 clips, separate hood/mantle, nine baked cloth joints',triangles);
