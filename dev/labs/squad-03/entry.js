// Isolated visual lab; copied into src only in the disposable CI build.
import { B3, loadB3 } from './render3d/base.js';
import { Stage3D } from './render3d/scenes/base-scene.js';
import { makeHuman3 } from './render3d/characters/procedural.js';
import { poseHuman } from './render3d/characters/pose-generic.js';
import { V3, col3, mat3, mk, basic3 } from './render3d/materials.js';
import { MB, bBox, bPlane, groundCanvas, dynTex } from './render3d/geometry.js';
import { withCtx } from './render3d/ctx.js';
import { CH } from './data/chars.js';
import { MODEL_DATA, assetUrl } from './assets/models.js';
import { ENV_HDR } from './assets/env-hdr.js';
import { ptRound } from './ui/portrait.js';

(() => {
const initial=['muaddib','duncan','baron','jessica','baron_legend'];
const pool=[...initial,'leto','paul','stilgar','chani','gurney','mohiam','feyd'].filter(id=>CH[id]);
const selected=initial.filter(id=>CH[id]);
const positions=[[0,.78],[-1.15,-1.15],[1.08,-1.24],[-2.25,-.06],[2.42,-.50]];
const css=`
#squad-lab{position:fixed;inset:0;z-index:99999;background:#201e19;color:#f7f1e8;font:400 12px 'Dune Inter',Arial,sans-serif;display:grid;grid-template-rows:44px minmax(0,1fr);overflow:hidden;padding:0;box-sizing:border-box}
#squad-lab *{box-sizing:border-box}#squad-lab button{font:inherit;color:#f3e4ca;cursor:pointer;touch-action:manipulation;min-width:0;background:linear-gradient(180deg,#454035,#28241d);border:1px solid #806a47;border-radius:3px}
#squad-lab header{display:flex;align-items:center;gap:12px;padding:0 10px;background:linear-gradient(90deg,#22231e,#2e2a21);border-bottom:1px solid #806a47}
#squad-lab h1{font:400 24px/1 Georgia,serif;margin:0;color:#f3e4ca;white-space:nowrap}#squad-lab .stamp{margin-left:auto;font-size:10px;color:#c4beb2}
#squad-lab .body{display:grid;grid-template-columns:clamp(170px,27%,258px) minmax(0,1fr);min-height:0;overflow:hidden}#squad-lab.fold .body{grid-template-columns:1fr}#squad-lab.fold aside{display:none}
#squad-lab aside{display:grid;grid-template-rows:44px 35px minmax(0,1fr);min-height:0;min-width:0;padding:0 8px 8px;background:linear-gradient(120deg,#514a39,#24231e 35%,#5e5440 87%,#282820);border-right:1px solid #806a47}
#squad-lab .catalog-head{display:flex;align-items:center;justify-content:space-between;font-size:15px;color:#f3e4ca;border-bottom:1px solid #806a47}#squad-lab .catalog-head button{width:44px;height:36px;font-size:23px}
#squad-lab .search{width:100%;margin:4px 0;background:#201e19;color:#f7f1e8;border:1px solid #806a47;border-radius:3px;padding:0 7px;font:inherit}
#squad-lab .rgrid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));grid-auto-rows:87px;align-content:start;gap:0;overflow:auto;min-height:0;background:#201e19;border-block:1px solid #806a47}
#squad-lab .rgrid button.hc{position:relative;display:block;width:100%;height:100%;background:var(--lab-niche) center/100% 100% no-repeat;border:0;border-radius:0;padding:0;--s:51px;overflow:hidden}
#squad-lab .rgrid button.hc:disabled{opacity:1;cursor:default}#squad-lab .rgrid .hpt{position:absolute;inset:2px 0 17px;width:100%;height:auto;--s:51px}#squad-lab .rgrid .nm{position:absolute;bottom:2px;left:2px;right:2px;text-align:center;color:#f7f1e8;font-size:10px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#squad-lab .scene{position:relative;isolation:isolate;min-width:0;min-height:0;overflow:hidden;background:#584b3d}
#squad-lab .scene canvas{position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:manipulation}
#squad-lab .shade{position:absolute;inset:0;pointer-events:none;background:linear-gradient(180deg,#171811bb 0%,transparent 23%,transparent 77%,#171811bb 100%)}
#squad-lab .topline,#squad-lab .bottomline{position:absolute;left:9px;right:9px;display:flex;align-items:center;gap:8px;z-index:2;pointer-events:none}
#squad-lab .topline{top:7px;align-items:flex-start}#squad-lab .bottomline{bottom:8px}#squad-lab .topline button,#squad-lab .bottomline button{pointer-events:auto;min-height:42px;padding:0 11px}
#squad-lab .open{display:none}#squad-lab.fold .open{display:block}
#squad-lab .pow{display:grid;color:#d8cbb5;font-size:10px;text-shadow:0 1px 3px #000}#squad-lab .pow b{color:#f3e4ca;font-size:22px;font-weight:650}#squad-lab .spacer{flex:1}
#squad-lab .go{background:var(--lab-primary) center/100% 100% no-repeat;color:#211d16;font-weight:650;font-size:15px;min-width:116px;border:0}#squad-lab .go:disabled{opacity:1;cursor:default}
#squad-lab .labels{position:absolute;inset:0;pointer-events:none;z-index:1}#squad-lab .tag{position:absolute;transform:translate(-50%,-50%);pointer-events:auto;font-size:10px;white-space:nowrap;max-width:100px;overflow:hidden;text-overflow:ellipsis;padding:3px 6px;background:#201e19b8;border:1px solid #806a4788;border-radius:2px;text-shadow:0 1px 2px #000}
#squad-lab .tag.lead{color:#f3d9a6;border-color:#d7b57d;font-weight:650;background:linear-gradient(180deg,#564530e6,#201e19e6)}
#squad-lab .status[hidden]{display:none!important}#squad-lab .status{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);padding:12px;background:#201e19;color:#f3e4ca;z-index:4}
#squad-lab dialog{color:#f7f1e8;background:linear-gradient(120deg,#302c22,#1a1b18);border:1px solid #ad9262;border-radius:7px;width:min(410px,90%);max-height:90%;padding:14px;box-shadow:0 8px 22px #0009}
#squad-lab dialog::backdrop{background:#14130eaa}#squad-lab dialog button{min-height:42px;padding:0 10px;margin:3px}#squad-lab dialog h2{font:400 23px/1 Georgia,serif;margin:0 0 12px;color:#f3e4ca}
@media(max-width:740px){#squad-lab h1{font-size:21px}#squad-lab .rgrid{grid-template-columns:repeat(2,minmax(0,1fr))}#squad-lab .pow b{font-size:19px}}
`;
const root=document.createElement('main');root.id='squad-lab';
root.style.setProperty('--r5-s','55px');root.style.setProperty('--r5-frame','url("'+assetUrl('ui/roster/frame-H.svg')+'")');root.style.setProperty('--r5-legend','url("'+assetUrl('ui/roster/frame-legend.svg')+'")');
root.style.setProperty('--lab-niche','url("'+assetUrl('ui/roster/r5-niche.png')+'")');
root.style.setProperty('--lab-primary','url("'+assetUrl('ui/shop/button-primary.png')+'")');
root.innerHTML='<style>'+css+'</style><header><h1>Подготовка к бою</h1><span class="stamp">SQUAD-03 · 3D LAB</span></header><div class="body"><aside class="roster-art"><div class="catalog-head">Герои <button id="lab-fold" aria-label="Свернуть ростер">‹</button></div><input class="search" placeholder="Поиск героя" aria-label="Поиск героя"><div class="rgrid"></div></aside><div class="scene"><div class="shade"></div><div class="topline"><button class="open" id="lab-open">Герои ›</button><div class="pow">Состав отряда <b id="lab-count"></b></div><div class="spacer"></div><button id="lab-enemy">Противник ⓘ</button></div><div class="labels"></div><div class="bottomline"><button id="lab-clear">Распустить</button><button id="lab-leader">Лидер</button><div class="spacer"></div><button class="go" disabled title="Лабораторный экран не запускает бой">В бой</button></div><div class="status">Загрузка игровых моделей…</div></div></div><dialog></dialog>';
document.body.appendChild(root);
const q=s=>root.querySelector(s), host=q('.scene'), dialog=q('dialog');
let stage=null, search='';
const p={stars:7,gear:13,lvl:85,relic:0,shards:0};
function render(){
 q('#lab-count').textContent=selected.length+' / 5';
 q('.rgrid').innerHTML=pool.filter(id=>!selected.includes(id)&&CH[id].n.toLowerCase().includes(search)).map(id=>'<button class="hc" data-lab-add="'+id+'" '+(selected.length===5?'disabled':'')+'>'+ptRound(CH[id],p,{registry:true})+'<span class="nm">'+CH[id].sn+'</span></button>').join('');
 q('#lab-leader').disabled=!selected.length;q('#lab-clear').disabled=!selected.length;
 q('.labels').innerHTML=selected.map((id,i)=>'<button class="tag '+(i===0?'lead':'')+'" data-lab-remove="'+id+'">'+(i===0?'Л · ':'')+CH[id].sn+'</button>').join('');
 if(stage)stage.sync();
}
function remove(id){const i=selected.indexOf(id);if(i>=0){selected.splice(i,1);render();}}
function add(id){if(pool.includes(id)&&!selected.includes(id)&&selected.length<5){selected.push(id);render();}}
function show(title,body){dialog.innerHTML='<h2>'+title+'</h2>'+body+'<button data-lab-close>Закрыть</button>';dialog.showModal();}
root.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.dataset.labAdd)add(b.dataset.labAdd);
 if(b.dataset.labRemove)remove(b.dataset.labRemove);
 if(b.id==='lab-fold'||b.id==='lab-open')root.classList.toggle('fold');
 if(b.id==='lab-clear')show('Распустить отряд?','<p>Герои вернутся в ростер.</p><button data-lab-confirm>Распустить</button>');
 if(b.id==='lab-leader')show('Лидер отряда',selected.map(id=>'<button data-lab-lead="'+id+'">'+CH[id].sn+'</button>').join(''));
 if(b.id==='lab-enemy')show('Противник','<p>В этом изолированном прототипе нет боевого узла. Проверяется 3D-постановка, а не механики боя.</p>');
 if(b.hasAttribute('data-lab-close'))dialog.close();
 if(b.hasAttribute('data-lab-confirm')){selected.length=0;dialog.close();render();}
 if(b.dataset.labLead){const i=selected.indexOf(b.dataset.labLead);if(i>=0){selected.unshift(...selected.splice(i,1));render();}dialog.close();}
});
q('.search').addEventListener('input',e=>{search=e.target.value.toLowerCase();render();});
class SquadLabStage extends Stage3D{
 constructor(){
  super({cls:'lab-canvas',kind:'hero'});this.actors=new Map();this.showcase=true;this.motionClip='Long_Breathe_and_Look_Around';this.labStart=performance.now();const S=this.scene;
  S.clearColor=new B3.Color4(.48,.40,.31,1);S._maxL=4;
  if(ENV_HDR){try{S.environmentTexture=B3.CubeTexture.CreateFromPrefilteredData(ENV_HDR,S);S.environmentIntensity=.45;}catch(e){console.warn(e);}}
  const hemi=new B3.HemisphericLight('fill',V3(0,1,0),S);hemi.intensity=.92;hemi.diffuse=col3('#d5c4aa');hemi.groundColor=col3('#40332a');
  const key=new B3.DirectionalLight('key',V3(-.5,-.8,-.6),S);key.position=V3(5,8,7);key.intensity=2.35;key.diffuse=col3('#ffe2b8');
  key.autoUpdateExtends=false;key.orthoLeft=-7;key.orthoRight=7;key.orthoTop=6;key.orthoBottom=-6;key.shadowMinZ=.5;key.shadowMaxZ=25;
  const rim=new B3.DirectionalLight('rim',V3(.35,-.3,1),S);rim.intensity=1.35;rim.diffuse=col3('#b9c9e5');
  this.shadows=new B3.ShadowGenerator(1024,key);this.shadows.bias=.0007;this.shadows.normalBias=.018;this.shadows.usePercentageCloserFiltering=this.engine.webGLVersion>=2;
  withCtx({scene:S,shadows:null,pbr:true},()=>{
   const stone=mat3('#a38c70',{roughness:.88});stone.albedoTexture=dynTex(groundCanvas('rock'),4,false);
   const floor=mk(bBox(20,.14,18),stone,0,-.08,-1,false);floor.receiveShadows=true;floor.isPickable=false;
   const walls=mat3('#77634b',{roughness:.9});
   mk(bBox(18,.16,.55),walls,0,.06,-4.7,false).isPickable=false;
   const art=basic3('#000000',{fog:false,double:true});const url=assetUrl('img/hero-factions/frem.webp');if(!url)throw Error('Missing approved background');
   const plate=this.plate=mk(bPlane(1,1),art,0,2.5,-6,false);plate.isPickable=false;plate.billboardMode=B3.Mesh.BILLBOARDMODE_ALL;
   const tex=this.plateTex=new B3.Texture(url,S,false,true,B3.Texture.TRILINEAR_SAMPLINGMODE);tex.wrapU=tex.wrapV=B3.Texture.CLAMP_ADDRESSMODE;art.emissiveTexture=tex;
  });
  this.look({bloomW:.04,bloomT:1.4,exposure:1.20,vig:.50,glow:0});if(this.glow&&this.plate)this.glow.addExcludedMesh(this.plate);
  this.camera.fov=.65;
  this.attach(host,true);
  this.cv.addEventListener('click',e=>{if(!this.isCur())return;const r=this.cv.getBoundingClientRect();const hit=S.pick(e.clientX-r.left,e.clientY-r.top,m=>!!m.metadata?.labId&&m.isEnabled());if(hit?.hit)remove(hit.pickedMesh.metadata.labId);});
 }
 sync(){
  for(const a of this.actors.values())a.root.setEnabled(false);
  selected.forEach((id,i)=>{
   let a=this.actors.get(id);
   if(!a){a=makeHuman3(CH[id],{scene:this.scene,shadows:this.shadows,pbr:true});a.def=CH[id];a.side='A';a.phase=i*.8;a.base=V3();a.face=0;this.actors.set(id,a);
    for(const m of a.root.getChildMeshes()){m.metadata={...m.metadata,labId:id};m.isPickable=true;}}
   a.base.set(positions[i][0],0,positions[i][1]);a.face=positions[i][0]*-.065;a.root.position.copyFrom(a.base);a.root.setEnabled(true);
  });
 }
 paused(){return document.hidden;}
 idleMode(){return 'idle';}
 onResize(){const ar=this.engine.getRenderWidth()/Math.max(1,this.engine.getRenderHeight());const dist=Math.max(4.95,3.10/(Math.tan(this.camera.fov/2)*ar));this.camera.position.set(.04,1.31,dist);this.camera.setTarget(V3(0,1.00,0));this.fitPlate();}
 fitPlate(){if(!this.plate)return;const ar=this.engine.getRenderWidth()/Math.max(1,this.engine.getRenderHeight()), h=2*(this.camera.position.z+6)*Math.tan(this.camera.fov/2)*1.13, size=this.plateTex.getSize(), texAr=size.width/Math.max(1,size.height)||1;const height=Math.max(h,h*ar/texAr);this.plate.scaling.set(height*texAr,height,1);this.plate.position.y=2.05;}
 tick(now,t){if(!this.camera)return;this.fitPlate();
  selected.forEach(id=>{const a=this.actors.get(id);if(a)poseHuman(this,a,now,(now-this.labStart)/1000,1);});
 }
 post(){const E=this.engine,S=this.scene,vp=this.camera.viewport.toGlobal(E.getRenderWidth(),E.getRenderHeight());
  for(const node of q('.labels').children){const a=this.actors.get(node.dataset.labRemove);if(!a)continue;const p=B3.Vector3.Project(a.base.add(V3(0,-.055,0)),B3.Matrix.Identity(),S.getTransformMatrix(),vp);node.style.left=(100*p.x/E.getRenderWidth())+'%';node.style.top=(100*p.y/E.getRenderHeight())+'%';}
 }
}
render();
(async()=>{if(!await loadB3())throw Error('WebGL/Babylon unavailable');for(let i=0;i<80&&!MODEL_DATA.muaddib;i++)await new Promise(r=>setTimeout(r,150));stage=new SquadLabStage();render();await stage.scene.whenReadyAsync();const loadingNode=root.querySelector('.status');if(!loadingNode||!loadingNode.parentNode)throw Error('Missing lab loading node');loadingNode.parentNode.removeChild(loadingNode);window.__squadLab={selected,stage,initial,positions,add,remove,inspect:()=>({selected:[...selected],actors:selected.map(id=>({id,authored:!!stage.actors.get(id)?.root._authored,meshes:stage.actors.get(id)?.root.getChildMeshes().length,position:stage.actors.get(id)?.base.asArray()})),frames:stage.host.frames,canvas:root.querySelectorAll('canvas').length,fold:root.classList.contains('fold')})};})().catch(e=>{const loadingNode=root.querySelector('.status');if(loadingNode)loadingNode.textContent='Ошибка 3D: '+e.message;window.__squadLabError=String(e);console.error(e);});
})();
