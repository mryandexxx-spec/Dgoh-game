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
const io=new NodeIO(),doc=await io.read(file);await doc.transform(unweld(),tangents({generateTangents}),weld());await io.write(file,doc);
const bytes=fs.readFileSync(file),vf=path.join(path.dirname(file),'validation.json'),report=JSON.parse(fs.readFileSync(vf));
report.glb_bytes=bytes.length;report.glb_sha256=createHash('sha256').update(bytes).digest('hex');
report.glb_finish='glTF-Transform unweld → MikkTSpace tangents → weld';fs.writeFileSync(vf,JSON.stringify(report,null,2)+'\n');
