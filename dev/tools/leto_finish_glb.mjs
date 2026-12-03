// Offline authoring only; uses glTF-Transform + MikkTSpace, never a game dependency.
// node dev/tools/leto_finish_glb.mjs /tmp/leto-tools dev/assets-src/leto/leto-mobile.glb
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const root=path.resolve(process.argv[2]),file=path.resolve(process.argv[3]);
const {NodeIO}=await import(pathToFileURL(path.join(root,'node_modules/@gltf-transform/core/dist/index.js')));
const {unweld,tangents,weld}=await import(pathToFileURL(path.join(root,'node_modules/@gltf-transform/functions/dist/index.js')));
const {generateTangents}=await import(pathToFileURL(path.join(root,'node_modules/mikktspace/dist/main/mikktspace_main.js')));
const io=new NodeIO(),doc=await io.read(file);await doc.transform(unweld(),tangents({generateTangents}),weld());
// Some retained shoulder triangles have collapsed source UVs. MikkTSpace
// cannot derive a direction there; use a stable orthogonal tangent instead
// of exporting a zero vector. Geometry, UVs and the source skin stay intact.
let repaired=0;
for(const mesh of doc.getRoot().listMeshes())for(const p of mesh.listPrimitives()){
 const t=p.getAttribute('TANGENT')?.getArray(),n=p.getAttribute('NORMAL')?.getArray();if(!t||!n)continue;
 for(let i=0;i<t.length;i+=4)if(Math.hypot(t[i],t[i+1],t[i+2])<.5){
  const j=i/4*3,x=n[j],y=n[j+1],z=n[j+2];
  const v=Math.abs(x)>.9?[-z,0,x]:[0,z,-y],len=Math.hypot(...v);if(len<1e-8)throw Error('Invalid source normal');
  t[i]=v[0]/len;t[i+1]=v[1]/len;t[i+2]=v[2]/len;t[i+3]=t[i+3]||1;repaired++;
 }
}
await io.write(file,doc);
const bytes=fs.readFileSync(file),vf=path.join(path.dirname(file),'validation.json'),report=JSON.parse(fs.readFileSync(vf));
report.glb_bytes=bytes.length;report.glb_sha256=createHash('sha256').update(bytes).digest('hex');
report.glb_finish='glTF-Transform unweld → MikkTSpace tangents → weld';fs.writeFileSync(vf,JSON.stringify(report,null,2)+'\n');
if(repaired){report.degenerate_uv_tangent_repairs=repaired;fs.writeFileSync(vf,JSON.stringify(report,null,2)+'\n');}
