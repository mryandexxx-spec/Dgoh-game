// LETO-3D source/runtime integrity; verifies packed data, rest skin and accessories.
import fs from 'node:fs';
import assert from 'node:assert/strict';
const file=new URL('../assets/models/leto-meshy.dgm',import.meta.url),b=fs.readFileSync(file);
assert.equal(b.toString('ascii',0,4),'DGM1');const base=8+b.readUInt32LE(4),d=JSON.parse(b.toString('utf8',8,base));
function values(ref,Type){const [off,len]=ref['@b'];assert(off>=0&&base+off+len<=b.length);const copy=Uint8Array.from(b.subarray(base+off,base+off+len));return new Type(copy.buffer);}
assert.equal(d.v,5);assert.equal(d.jointFormat,'local-trs');assert.equal(d.joints.length,31);
const names=new Set();for(const [name,p,parent,q,scale]of d.joints){assert(!names.has(name));assert(!parent||names.has(parent),'parent-first order');assert([...p,...q,...scale].every(Number.isFinite));assert(Math.abs(Math.hypot(...q)-1)<1e-5);names.add(name);}
assert.deepEqual(Object.keys(d.parts),['body','blade','cape']);
const triangles={};for(const [name,p]of Object.entries(d.parts)){
 const pos=values(p.p,Int16Array),normal=values(p.nr,Int8Array),uv=values(p.uv,Uint16Array),j=values(p.j,Uint8Array),w=values(p.w,Uint8Array),ix=values(p.i,Uint16Array);
 assert.equal(pos.length,p.n*3);assert.equal(normal.length,p.n*3);assert.equal(uv.length,p.n*2);assert.equal(w.length,p.n*4);assert.equal(j.length,w.length);assert.equal(ix.length%3,0);assert(Math.max(...ix)<p.n);
 for(let k=0;k<p.n;k++){assert.equal(w[k*4]+w[k*4+1]+w[k*4+2]+w[k*4+3],255);for(let z=0;z<4;z++)assert(j[k*4+z]<31);}
 if(name==='blade'){const hand=d.joints.findIndex(x=>x[0]==='handR');for(let k=0;k<p.n;k++){assert.equal(j[k*4],hand);assert.equal(w[k*4],255);}assert(ix.length/3<=2500);}
 if(name==='cape'){
  assert(ix.length/3<=1500);assert(Array.from(j).some(x=>x>=28));
  assert(Math.max(...Array.from(pos).filter((_,i)=>i%3===2))<=-1000,'cloth sits behind torso');
  // GARMENT-FIT-01: an empty seam used to pass the all-behind-body check.
  const spine=d.joints.findIndex(x=>x[0]==='spine');let seam=0;
  for(let k=0;k<p.n;k++)if(pos[k*3+1]>14500&&pos[k*3+2]>-1800){
   seam++;let pinned=0;for(let z=0;z<4;z++)if(j[k*4+z]===spine)pinned+=w[k*4+z];
   assert(pinned>=230,'upper cloak seam must follow the torso when leaning');
  }
  assert(seam>30,'retain the fitted upper drape, not a detached rear strip');
 }
 triangles[name]=ix.length/3;
}
assert(triangles.body<=12500,'approved ~12k source budget');
assert.deepEqual(Object.keys(d.clips),['Idle','CombatIdle','Approach','Return','Attack','Special','Ultimate','Parry','Hit','Death','Victory']);
for(const [name,c]of Object.entries(d.clips)){
 assert(c.duration>0);const targets=new Set();
 for(const t of c.tracks){assert(names.has(t.joint));assert(!targets.has(t.joint+':'+t.path));targets.add(t.joint+':'+t.path);const times=values(t.times,Float32Array),vs=values(t.values,Float32Array);assert.equal(vs.length,times.length*t.componentCount);assert(times.length>1);assert.equal(times[0],0);for(let i=1;i<times.length;i++)assert(times[i]>times[i-1]);assert(Array.from(vs).every(Number.isFinite));if(t.path==='rotation')for(let i=0;i<vs.length;i+=4)assert(Math.abs(Math.hypot(...vs.subarray(i,i+4))-1)<1e-4);}
 for(const cape of ['capeA','capeB','capeC'])assert(targets.has(cape+':rotation'),name+' cloth motion');
}
console.log('PASS LETO-3D DGM integrity: one 31-bone skin, 11 clips, hand-bound 80cm blade, three cloth joints',triangles);
