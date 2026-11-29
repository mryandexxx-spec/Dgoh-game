import fs from 'node:fs';
import {spawnSync} from 'node:child_process';
const boot='src/boot.js',main='src/main.js',temp='src/squad-lab.js';
const orig=fs.readFileSync(boot,'utf8'), entry=fs.readFileSync(main,'utf8');
const start="window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? {});";
if(!orig.includes(start)||fs.existsSync(temp))throw Error('Lab isolation guard: boot changed');
try{
 fs.writeFileSync(boot,orig.replace(start,'// LAB ONLY: do not start game, read or write saves.'));
 fs.copyFileSync('labs/squad-03/entry.js',temp);
 fs.appendFileSync(main,"\nimport './squad-lab.js';\n");
 const p=spawnSync(process.execPath,['tools/build.mjs','--target','artifact','--out','dist/squad-lab'],{stdio:'inherit'});
 if(p.status!==0)throw Error('lab build failed: '+p.status);
}finally{fs.writeFileSync(boot,orig);fs.writeFileSync(main,entry);fs.rmSync(temp,{force:true});}
