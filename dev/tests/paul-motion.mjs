import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as B from '@babylonjs/core/index.js';
import {loadGame} from './lib/load.mjs';
const g=loadGame(process.argv[2]||'dist/pwa/index.html');g.set('B3',B);g.set('tex3',()=>{});
g.ctx.bytes=new Uint8Array(fs.readFileSync('assets/models/paul-meshy.dgm'));
g.run('for(const f of B3_SUBS)f();MODEL_DATA.paul=null;modelData("paul");MODEL_DATA.paul=parseDgm(bytes);');
assert(g.run('!!modelData("paul")'),'retry cached procedural fallback after model recovery');
const engine=new B.NullEngine(),scene=new B.Scene(engine);g.ctx.scene=scene;
try{
 g.run(`const paul=makeHuman3(CH.paul,{scene,shadows:null,pbr:false});
 const peer=makeHuman3(CH.paul,{scene,shadows:null,pbr:false});
 for(const o of [paul,peer])Object.assign(o,{def:CH.paul,base:V3(),face:0});
 const stage={units:{},slashFX(){},castFX(){},voiceFX(){}};
 const random0=Math.random;Math.random=()=>{throw Error('presentation consumed RNG');};`);
 const used=new Set(),peerStates=new Set();
 for(let i=0;i<1800;i++){
  g.ctx.time=10000+i*20;
  g.run('poseHuman(stage,paul,time,time/1000,1);poseHuman(stage,peer,time,time/1000,1);');
  used.add(g.run('paul.root._lastClip'));peerStates.add(g.run('paul.root._lastClip+":"+peer.root._lastClip'));
  assert.equal(g.run('paul.root.position.length()'),0,'idle actor drift');
 }
 assert.deepEqual([...used].sort(),['CombatIdle','Idle','IdleVariant']);
 assert([...peerStates].some(s=>{const [a,b]=s.split(':');return a!==b;}),'separate actor phases');
 g.run(`paul.act={key:'basic',ab:CH.paul.basic,kind:'melee',t0:time,dur:2000,dir:V3(1,0,0),to:V3(2,0,0),fx:1};poseHuman(stage,paul,time,time/1000,1);`);
 assert.equal(g.run('paul.root._clip'),'Approach','same-frame interruption');
 assert(g.run('paul.root._clipBlend.duration<=100'),'idle blending cannot delay action');
 for(const speed of [1,2,4])for(const key of ['basic','special','ult']){
  g.ctx.speed=speed;g.ctx.key=key;
  g.run(`paul.act={key,ab:CH.paul[key],kind:'melee',t0:50000,dur:3000/speed,dir:V3(1,0,0),to:V3(2,0,0),fx:1};`);
  for(const [k,name]of [[.1,'Approach'],[.47,key==='basic'?'Attack':key==='ult'?'ult':'special'],[.8,'Return'],[1.1,'Idle']]){
   g.ctx.now=50000+k*3000/speed;g.run('poseHuman(stage,paul,now,now/1000,speed);');assert.equal(g.run('paul.root._clip'),name);
  }
  assert.equal(g.run('paul.act'),null);
 }
 // No catch-up after background suspension or animation on a static LOW clock.
 g.run('poseHuman(stage,paul,60000,60,1);const before=paul.root._paulIdle.elapsed;poseHuman(stage,paul,120000,120,1);');
 assert.equal(g.run('paul.root._paulIdle.elapsed'),g.run('before'));
 g.run('poseHuman(stage,paul,120100,120,1);');assert.equal(g.run('paul.root._paulIdle.elapsed'),g.run('before'));
 g.run('Math.random=random0;');
 console.log('PASS Paul three idle clips, independent phases, no RNG/drift/catchup, immediate x1/x2/x4 actions');
}finally{scene.dispose();engine.dispose();}
