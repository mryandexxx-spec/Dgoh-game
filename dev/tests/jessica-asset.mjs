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
 if(name==='mantle'){
  assert(ix.length/3<=1500);assert(Array.from(j).some(x=>x>=28));
  assert(Math.max(...Array.from(pos).filter((_,i)=>i%3===1))<=10900,'long robe overlaps the waist belt, without a second bodice');
  let seam=0,front=-Infinity;
  for(let k=0;k<p.n;k++)if(pos[k*3+1]>=10700){
   seam++;assert(Math.abs(pos[k*3])<=1400,'waist seam hugs the torso width');front=Math.max(front,pos[k*3+2]);
   let torso=0;for(let z=0;z<4;z++)if(j[k*4+z]<28)torso+=w[k*4+z];assert(torso>=250,'waist seam follows the actual torso skin');
  }
  assert(seam>20&&front>=1000,'waist reaches the front of the torso, not an open rear-shifted hoop');
 }
 if(name==='hood'){
  assert(ix.length/3<=1700);let shoulders=0;
  assert(Math.max(...Array.from(pos).filter((_,i)=>i%3===1))<=17900,'hood crown must fit close above the original hair');
  assert(Math.max(...Array.from(pos).filter((_,i)=>i%3===0).map(Math.abs))<=1850,'hood has a narrow drape, without the bulky rolled collar');
  const spine=d.joints.findIndex(x=>x[0]==='spine');
  for(let k=0;k<p.n;k++)if(pos[k*3+1]<14600&&Math.abs(pos[k*3])>900&&pos[k*3+2]>-600){
   shoulders++;let pinned=0;for(let z=0;z<4;z++)if(j[k*4+z]===spine)pinned+=w[k*4+z];
   assert(pinned>=100,'hood side drape must follow the upper torso');
  }
  assert(shoulders>30,'keep the lowered side drape when removing the second collar');
 }
 triangles[name]=ix.length/3;
}
assert(triangles.body<=12500,'approved ~12k source budget');
// Trace backwards through the real hood triangles at the original hair
// vertices. The old forward-leaning crown let auburn hair through its back.
const bp=values(d.parts.body.p,Int16Array),hp=values(d.parts.hood.p,Int16Array),hi=values(d.parts.hood.i,Uint16Array);
let crownSamples=0;
for(let k=0;k<bp.length;k+=3){
 const x=bp[k]/10000,y=bp[k+1]/10000,z=bp[k+2]/10000;
 if(y<1.64||y>1.74||z>-.02)continue;
 let back=Infinity;
 for(let f=0;f<hi.length;f+=3){
  const a=hi[f]*3,b=hi[f+1]*3,c=hi[f+2]*3;
  const ax=hp[a]/10000,ay=hp[a+1]/10000,bx=hp[b]/10000,by=hp[b+1]/10000,cx=hp[c]/10000,cy=hp[c+1]/10000;
  const den=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);if(Math.abs(den)<1e-10)continue;
  const u=((by-cy)*(x-cx)+(cx-bx)*(y-cy))/den,v=((cy-ay)*(x-cx)+(ax-cx)*(y-cy))/den;
  if(u>=-1e-5&&v>=-1e-5&&u+v<=1.00001)back=Math.min(back,(u*hp[a+2]+v*hp[b+2]+(1-u-v)*hp[c+2])/10000);
 }
 assert(Number.isFinite(back),'hood must cover the crown projection');
 assert(z-back>=.006,'hood rear shell must enclose the original hair with clearance');crownSamples++;
}
assert(crownSamples>50,'check the actual crown volume');
assert.deepEqual(Object.keys(d.clips),['Idle','Approach','Return','Attack','Special','Ultimate','Hit','Dodge','Death','Victory']);
for(const [name,c]of Object.entries(d.clips)){
 assert(c.duration>0);const targets=new Set();
 for(const t of c.tracks){assert(names.has(t.joint));assert(!targets.has(t.joint+':'+t.path));targets.add(t.joint+':'+t.path);const times=values(t.times,Float32Array),vs=values(t.values,Float32Array);assert.equal(vs.length,times.length*t.componentCount);assert(times.length>1);assert.equal(times[0],0);for(let i=1;i<times.length;i++)assert(times[i]>times[i-1]);assert(Array.from(vs).every(Number.isFinite));if(t.path==='rotation')for(let i=0;i<vs.length;i+=4)assert(Math.abs(Math.hypot(...vs.subarray(i,i+4))-1)<1e-4);}
 for(const panel of ['back','left','right'])for(let k=0;k<3;k++){assert(targets.has(panel+k+':rotation'),name+' cloth rotation');assert(targets.has(panel+k+':translation'),name+' cloth clearance');}
}
console.log('PASS JESSICA-3D DGM integrity: one 37-bone skin, 10 clips, separate hood/mantle, nine baked cloth joints',triangles);
