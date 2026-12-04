// Approved PAUL-3D source/packed skin contract; no renderer substitutes.
import fs from 'node:fs';
import assert from 'node:assert/strict';
const b=fs.readFileSync(new URL('../assets/models/paul-meshy.dgm',import.meta.url));
assert.equal(b.toString('ascii',0,4),'DGM1');
const base=8+b.readUInt32LE(4),d=JSON.parse(b.toString('utf8',8,base));
const a=(ref,Type)=>{const [off,len]=ref['@b'];assert(off>=0&&base+off+len<=b.length);return new Type(Uint8Array.from(b.subarray(base+off,base+off+len)).buffer);};
assert.equal(d.v,5);assert.equal(d.jointFormat,'local-trs');assert.equal(d.joints.length,28);
const names=new Set();for(const [name,p,parent,q,s]of d.joints){assert(!names.has(name));assert(!parent||names.has(parent));assert([...p,...q,...s].every(Number.isFinite));assert(Math.abs(Math.hypot(...q)-1)<1e-5);names.add(name);}
assert.deepEqual(Object.keys(d.parts),['body','blade'],'no cape or per-clip geometry');
const hand=d.joints.findIndex(j=>j[0]==='handR'),triangles={};
for(const [name,p]of Object.entries(d.parts)){
 const pos=a(p.p,Int16Array),n=a(p.nr,Int8Array),uv=a(p.uv,Uint16Array),j=a(p.j,Uint8Array),w=a(p.w,Uint8Array),ix=a(p.i,Uint16Array);
 assert.equal(pos.length,p.n*3);assert.equal(n.length,pos.length);assert.equal(uv.length,p.n*2);assert.equal(j.length,p.n*4);assert.equal(w.length,j.length);
 assert(Math.max(...ix)<p.n);assert.equal(ix.length%3,0);triangles[name]=ix.length/3;
 for(let v=0;v<p.n;v++){
  assert.equal(w.slice(v*4,v*4+4).reduce((sum,x)=>sum+x,0),255);
  for(let k=0;k<4;k++)assert(j[v*4+k]<28);
  if(name==='blade'){assert.equal(j[v*4],hand);assert.equal(w[v*4],255);}
 }
 for(const key of ['alb','nrm']){assert(p[key]['@t'].startsWith('tex/paul-'+name));assert(fs.existsSync(new URL('../assets/'+p[key]['@t'],import.meta.url)));assert(fs.existsSync(new URL('../assets/'+p[key]['@t'].replace('tex/','ktx2/').replace('.jpg','.ktx2'),import.meta.url)));}
}
assert(triangles.body<=12000);assert(triangles.blade<=2500);
const py=a(d.parts.body.p,Int16Array).filter((_,i)=>i%3===1);assert(Math.abs(Math.max(...py)/10000-1.75)<.001,'consistent game-scale height');
assert.deepEqual(Object.keys(d.clips),['Idle','IdleVariant','CombatIdle','Approach','Return','Attack','Special','Ultimate','Dodge','Parry','Hit','Death','Victory']);
for(const [name,c]of Object.entries(d.clips)){
 assert(c.duration>0);const targets=new Set();
 for(const t of c.tracks){
  assert(names.has(t.joint));assert(!targets.has(t.joint+':'+t.path));targets.add(t.joint+':'+t.path);
  const ts=a(t.times,Float32Array),vs=a(t.values,Float32Array);assert.equal(vs.length,ts.length*t.componentCount);assert.equal(ts[0],0);for(let i=1;i<ts.length;i++)assert(ts[i]>ts[i-1]);assert(Array.from(vs).every(Number.isFinite));
  if(t.path==='rotation')for(let i=0;i<vs.length;i+=4)assert(Math.abs(Math.hypot(...vs.slice(i,i+4))-1)<1e-4);
  if(t.path==='translation'&&t.joint==='hips')for(let i=0;i<vs.length;i+=3){assert.equal(vs[i],vs[0],name+' X drift');assert.equal(vs[i+2],vs[2],name+' Z drift');}
 }
}
console.log('PASS PAUL-3D: 28 joints, 13 clips, 1.75m body, rigid right blade, shared KTX2/JPEG',triangles);
