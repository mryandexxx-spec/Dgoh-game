// Isolated visual lab; copied into src only in the disposable CI build.
import { B3, loadB3 } from './render3d/base.js';
import { buildEnv } from './render3d/env/build-env.js';
import { Stage3D } from './render3d/scenes/base-scene.js';
import { makeHuman3 } from './render3d/characters/procedural.js';
import { poseHuman } from './render3d/characters/pose-generic.js';
import { V3, col3, mat3, mk, basic3 } from './render3d/materials.js';
import { MB, bBox, bPlane, groundCanvas, glowCanvas, dynTex } from './render3d/geometry.js';
import { withCtx } from './render3d/ctx.js';
import { CH } from './data/chars.js';
import { MODEL_DATA, assetUrl } from './assets/models.js';
import { ENV_HDR } from './assets/env-hdr.js';
import { ptRound } from './ui/portrait.js';
import { unitPower } from './logic/battle/stats.js';

(() => {
const initial=['muaddib','duncan','baron','jessica','baron_legend'];
const pool=[...initial,'leto','paul','stilgar','chani','gurney','mohiam','feyd'].filter(id=>CH[id]);
const selected=initial.filter(id=>CH[id]);
const positions=[[0,1.02],[-1.05,-1.34],[1.05,-1.34],[-2.20,-.20],[2.20,-.20]];
const visualOrder=[3,1,0,2,4];
const css=`
#squad-lab{position:fixed;inset:0;z-index:99999;background:#201e19;color:#f7f1e8;font:400 12px 'Dune Inter',Arial,sans-serif;display:grid;grid-template-rows:44px minmax(0,1fr);overflow:hidden;padding:0;box-sizing:border-box}
#squad-lab *{box-sizing:border-box}#squad-lab button{font:inherit;color:#f3e4ca;cursor:pointer;touch-action:manipulation;min-width:0;background:linear-gradient(180deg,#454035,#28241d);border:1px solid #806a47;border-radius:3px}
#squad-lab header{display:flex;align-items:center;gap:12px;padding:0 10px;background:linear-gradient(90deg,#22231e,#2e2a21);border-bottom:1px solid #806a47}
#squad-lab h1{font:400 24px/1 Georgia,serif;margin:0;color:#f3e4ca;white-space:nowrap}#squad-lab .stamp{margin-left:auto;font-size:9px;color:#c4beb2;white-space:nowrap}
#squad-lab .body{display:grid;grid-template-columns:clamp(166px,25%,250px) minmax(0,1fr);min-height:0;overflow:hidden}#squad-lab.fold .body{grid-template-columns:1fr}#squad-lab.fold aside{display:none}
#squad-lab aside{display:grid;grid-template-rows:44px 35px minmax(0,1fr);min-height:0;min-width:0;padding:0 8px 8px;background:linear-gradient(120deg,#514a39,#24231e 35%,#5e5440 87%,#282820);border-right:1px solid #806a47}
#squad-lab .catalog-head{display:flex;align-items:center;justify-content:space-between;font-size:15px;color:#f3e4ca;border-bottom:1px solid #806a47}#squad-lab .catalog-head button{width:44px;height:36px;font-size:23px}
#squad-lab .search{width:100%;margin:4px 0;background:#201e19;color:#f7f1e8;border:1px solid #806a47;border-radius:3px;padding:0 7px;font:inherit}
#squad-lab .rgrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));grid-auto-rows:102px;align-content:start;gap:0;overflow:auto;min-height:0;background:#201e19;border-block:1px solid #806a47}
#squad-lab .rgrid button.hc{position:relative;display:block;width:100%;height:100%;background:var(--lab-niche) center/100% 100% no-repeat;border:0;border-radius:0;padding:0;--s:51px;overflow:hidden}
#squad-lab .rgrid button.hc:disabled{opacity:1;cursor:default}#squad-lab .rgrid .hpt{position:absolute;inset:2px 0 17px;width:100%;height:auto;--s:76px}#squad-lab .rgrid .hpt .stars{top:0;left:8%;width:84%}#squad-lab .rgrid .hpt :is(.gear,.lvl){bottom:8%}#squad-lab .rgrid .hc::before{height:17%}#squad-lab .rgrid .nm{position:absolute;bottom:2px;left:2px;right:2px;text-align:center;color:#f7f1e8;font-size:10px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#squad-lab .scene{position:relative;isolation:isolate;min-width:0;min-height:0;overflow:hidden;background:#584b3d}
#squad-lab .scene canvas{position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:manipulation}
#squad-lab .shade{position:absolute;inset:0;pointer-events:none;background:linear-gradient(180deg,#171811bb 0%,transparent 23%,transparent 77%,#171811bb 100%)}
#squad-lab .topline,#squad-lab .bottomline{position:absolute;left:9px;right:9px;display:flex;align-items:center;gap:8px;z-index:2;pointer-events:none}
#squad-lab .topline{top:7px;align-items:flex-start}#squad-lab .bottomline{bottom:8px}#squad-lab .topline button,#squad-lab .bottomline button{pointer-events:auto;min-height:42px;padding:0 11px}
#squad-lab .open{display:none}#squad-lab.fold .open{display:block}
#squad-lab .pow{display:grid;color:#d8cbb5;font-size:10px;text-shadow:0 1px 3px #000}#squad-lab .pow b{color:#f3e4ca;font-size:22px;font-weight:650}#squad-lab .spacer{flex:1}
#squad-lab .go{background:var(--lab-primary) center/100% 100% no-repeat;color:#211d16;font-weight:650;font-size:15px;min-width:116px;border:0}#squad-lab .go:disabled{opacity:1;cursor:default}#squad-lab .metric{display:grid;min-width:0;gap:1px;color:#c4beb2;font-size:9px;white-space:nowrap}#squad-lab .metric b{font:650 17px/1 'Dune Inter',Arial,sans-serif;color:#f3e4ca;font-variant-numeric:tabular-nums}#squad-lab .metric.enemy b{color:#e4b7a1}#squad-lab .metric+.metric{border-left:1px solid #806a4777;padding-left:9px}#squad-lab .metrics{margin-left:auto;display:flex;gap:10px;align-items:center}#squad-lab .metrics button{min-height:36px;padding:0 10px}#squad-lab .stamp{margin-left:0}#squad-lab .leader-action{display:grid;gap:1px;text-align:left;max-width:145px;min-width:0;overflow:hidden}#squad-lab .leader-action small{color:#c4beb2;font-size:9px}#squad-lab .leader-action b{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:11px;color:#f3e4ca}#squad-lab .count-chip{font-size:10px;color:#f3e4ca;align-self:center;text-shadow:0 1px 3px #000}
#squad-lab .labels{position:absolute;inset:0;pointer-events:none;z-index:1}#squad-lab .tag{position:absolute;transform:translate(-50%,-50%);pointer-events:auto;font-size:10px;white-space:normal;line-height:1.12;max-width:115px;min-height:23px;overflow:hidden;text-align:center;padding:3px 4px;background:linear-gradient(90deg,transparent,#201e19e0 15%,#201e19e0 85%,transparent);border:0;border-bottom:1px solid #806a4799;border-radius:0;text-shadow:0 1px 2px #000}
#squad-lab .tag{letter-spacing:0;text-transform:none;font-family:'Dune Inter',Arial,sans-serif;overflow-wrap:anywhere;max-width:none}#squad-lab .tag.lead{color:#f3d9a6;border-color:#d7b57d;font-weight:650;background:linear-gradient(90deg,transparent,#564530e6 12%,#564530e6 88%,transparent)}
#squad-lab .status[hidden]{display:none!important}#squad-lab .status{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);padding:12px;background:#201e19;color:#f3e4ca;z-index:4}
#squad-lab dialog{color:#f7f1e8;background:linear-gradient(120deg,#514a39,#24231e 35%,#3b3427 87%,#282820);border:1px solid #ad9262;border-radius:7px;width:min(560px,92%);max-height:90%;padding:0;box-shadow:inset 0 0 0 3px #201e19,0 8px 22px #0009;overflow:auto}#squad-lab .dhead{display:flex;align-items:center;justify-content:space-between;background:linear-gradient(90deg,#22231e,#2e2a21);border-bottom:1px solid #806a47;padding:10px 14px;gap:8px}#squad-lab .dhead h2{margin:0}#squad-lab .dhead button{font-size:23px;margin:0;width:40px;padding:0}#squad-lab .dbody{padding:10px 14px;display:grid;gap:8px}#squad-lab .dbody p{margin:0;line-height:1.4}#squad-lab .dfoot{display:flex;justify-content:flex-end;border-top:1px solid #806a47;padding:6px 12px}#squad-lab .dfoot button{background:var(--lab-primary) center/100% 100% no-repeat;border:0;color:#211d16;min-width:100px;font-weight:650}#squad-lab .dossier{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:2px;background:#201e19;border-block:1px solid #806a47}#squad-lab .dossier .hero-cell{position:relative;display:grid;grid-template-rows:80px auto auto;gap:2px;text-align:center;min-width:0;padding:4px 2px;background:var(--lab-niche) center/100% 100% no-repeat;--r5-s:68px}#squad-lab .dossier .hero-cell .hpt{position:absolute;inset:4px 0 auto;height:76px;width:100%;--s:66px}#squad-lab .dossier .hero-cell .nm{grid-row:2;font-size:11px;line-height:1.1}#squad-lab .dossier .hero-cell .value{grid-row:3;color:#e0c49b;font-size:11px;font-weight:650}#squad-lab .ability{padding:10px 12px;background:#201e19;border-left:3px solid #b29b6e}#squad-lab .ability h3{margin:0 0 6px;color:#f3e4ca;font-size:15px}#squad-lab .lead-options{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:4px}#squad-lab .lead-options button{margin:0;padding:5px 3px;white-space:normal;font-size:10px}#squad-lab .lead-options button[aria-pressed=true]{border-color:#d7b57d;background:#655538}
#squad-lab dialog::backdrop{background:#14130eaa}#squad-lab dialog button{min-height:42px;padding:0 10px;margin:3px}#squad-lab dialog h2{font:400 23px/1 Georgia,serif;margin:0 0 12px;color:#f3e4ca}
@media(max-width:740px){#squad-lab header{gap:7px;padding:0 7px}#squad-lab h1{font-size:20px}#squad-lab .stamp{display:none}#squad-lab .metrics{gap:7px}#squad-lab .metric b{font-size:15px}#squad-lab .metrics button{padding:0 6px}#squad-lab .leader-action{max-width:118px}#squad-lab{--r5-s:65px!important}#squad-lab .rgrid{grid-template-columns:repeat(2,minmax(0,1fr));grid-auto-rows:90px}#squad-lab .pow b{font-size:19px}}
`;
const root=document.createElement('main');root.id='squad-lab';
root.style.setProperty('--r5-s','76px');root.style.setProperty('--r5-frame','url("'+assetUrl('ui/roster/frame-H.svg')+'")');root.style.setProperty('--r5-legend','url("'+assetUrl('ui/roster/frame-legend.svg')+'")');
root.style.setProperty('--lab-niche','url("'+assetUrl('ui/roster/r5-niche.png')+'")');
root.style.setProperty('--lab-primary','url("'+assetUrl('ui/shop/button-primary.png')+'")');
root.innerHTML='<style>'+css+'</style><header><h1>Подготовка к бою</h1><div class="metrics"><div class="metric">Мощь отряда<b id="lab-power">—</b></div><div class="metric enemy">Мощь противника<b id="lab-enemy-power">—</b></div><button id="lab-enemy">Противник ›</button></div><span class="stamp">3D LAB</span></header><div class="body"><aside class="roster-art"><div class="catalog-head">Герои <button id="lab-fold" aria-label="Свернуть ростер">‹</button></div><input class="search" placeholder="Поиск героя" aria-label="Поиск героя"><div class="rgrid"></div></aside><div class="scene"><div class="shade"></div><div class="topline"><button class="open" id="lab-open">Герои ›</button><div class="count-chip">Герои <b id="lab-count"></b></div><div class="spacer"></div></div><div class="labels"></div><div class="bottomline"><button id="lab-clear">Распустить</button><button id="lab-leader" class="leader-action"><small>Лидерская способность</small><b id="lab-leader-name">—</b></button><div class="spacer"></div><button class="go" disabled title="Лабораторный экран не запускает бой">В бой</button></div><div class="status">Загрузка игровых моделей…</div></div></div><dialog></dialog>';
document.body.appendChild(root);
const q=s=>root.querySelector(s), host=q('.scene'), dialog=q('dialog');
let stage=null, search='';
const p={stars:7,gear:13,lvl:85,relic:0,shards:0};
const enemyIds=['rabban','feyd','piter','trooper','baron'];const power=ids=>ids.reduce((sum,id)=>sum+unitPower(CH[id],p),0);const num=n=>n.toLocaleString('ru-RU');const shortName=id=>id==='baron_legend'?'Барон Владимир':id==='baron'?'Молодой Барон':CH[id].sn;
function render(){
 q('#lab-count').textContent=selected.length+' / 5';q('#lab-power').textContent=num(power(selected));q('#lab-enemy-power').textContent=num(power(enemyIds));q('#lab-leader-name').textContent=CH[selected[0]]?.leader?.n||'Нет способности';
 q('.rgrid').innerHTML=pool.filter(id=>!selected.includes(id)&&CH[id].n.toLowerCase().includes(search)).map(id=>'<button class="hc" data-lab-add="'+id+'" '+(selected.length===5?'disabled':'')+'>'+ptRound(CH[id],p,{registry:true})+'<span class="nm">'+CH[id].sn+'</span></button>').join('');
 q('#lab-leader').disabled=!selected.length;q('#lab-clear').disabled=!selected.length;
 q('.labels').innerHTML=selected.map((id,i)=>'<button class="tag '+(i===0?'lead':'')+'" data-lab-remove="'+id+'">'+(i===0?'Л · ':'')+shortName(id)+'</button>').join('');
 if(stage)stage.sync();
}
function remove(id){const i=selected.indexOf(id);if(i>=0){selected.splice(i,1);render();}}
function add(id){if(pool.includes(id)&&!selected.includes(id)&&selected.length<5){selected.push(id);render();}}
function show(title,body){dialog.innerHTML='<div class="dhead"><h2>'+title+'</h2><button aria-label="Закрыть" data-lab-close>×</button></div><div class="dbody">'+body+'</div><div class="dfoot"><button data-lab-close>Готово</button></div>';dialog.showModal();}
root.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.dataset.labAdd)add(b.dataset.labAdd);
 if(b.dataset.labRemove)remove(b.dataset.labRemove);
 if(b.id==='lab-fold'||b.id==='lab-open')root.classList.toggle('fold');
 if(b.id==='lab-clear')show('Распустить отряд?','<p>Герои вернутся в ростер.</p><button data-lab-confirm>Распустить</button>');
 if(b.id==='lab-leader')show('Лидер отряда','<section class="ability"><h3>'+ (CH[selected[0]]?.leader?.n||'Нет способности')+'</h3><p>'+ (CH[selected[0]]?.leader?.d||'Выберите героя с лидерской способностью.')+'</p></section><div class="lead-options">'+selected.map(id=>'<button aria-pressed="'+(id===selected[0])+'" data-lab-lead="'+id+'">'+shortName(id)+'</button>').join('')+'</div>');
 if(b.id==='lab-enemy')show('Противник · '+num(power(enemyIds)),'<p>Демонстрационный состав</p><div class="dossier roster-art">'+enemyIds.map(id=>'<div class="hero-cell">'+ptRound(CH[id],p,{registry:true})+'<span class="nm">'+shortName(id)+'</span><span class="value">'+num(unitPower(CH[id],p))+'</span></div>').join('')+'</div><p>Боевой узел не подключён.</p>');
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
  // Reuse the production terrain, sky, rock props and sunlight, not an image plane.
  buildEnv(this,'desert',true,{scene:S,shadows:null,pbr:false});
  // Regrade the existing terrain/sky vertex colors to the approved warm stone palette.
  const grade=(mesh,amount,light)=>{const src=mesh.getVerticesData(B3.VertexBuffer.ColorKind);if(!src)return;const rgb=new Float32Array(src);for(let i=0;i<rgb.length;i+=4){const y=.2126*rgb[i]+.7152*rgb[i+1]+.0722*rgb[i+2];for(let k=0;k<3;k++)rgb[i+k]=(rgb[i+k]*(1-amount)+y*amount)*light;}mesh.setVerticesData(B3.VertexBuffer.ColorKind,rgb);};grade(this.sky,.40,.91);grade(this.ground,.52,.86);S.fogColor=col3('#bba489');S.fogStart=18;S.fogEnd=105;
  if(this.ground.material.diffuseTexture){this.ground.material.diffuseTexture.uScale=12;this.ground.material.diffuseTexture.vScale=12;}
  const hemi=S.lights.find(l=>l instanceof B3.HemisphericLight);hemi.intensity=.53;hemi.diffuse=col3('#e2c3a0');hemi.groundColor=col3('#443124');
  const key=this.sun;key.direction=V3(-.60,-.65,-.48).normalize();key.position=V3(7,8,6);key.intensity=2.45;key.diffuse=col3('#ffe2b8');key.orthoLeft=-8;key.orthoRight=8;key.orthoTop=7;key.orthoBottom=-7;key.shadowMinZ=.1;key.shadowMaxZ=30;
  const rim=new B3.DirectionalLight('rim',V3(.35,-.3,1),S);rim.intensity=1.9;rim.diffuse=col3('#f2d4ab');
  this.shadows.bias=.0007;this.shadows.normalBias=.018;
  withCtx({scene:S,shadows:null,pbr:true},()=>{
   const stone=mat3('#82715a',{roughness:.88,noSheen:true});stone.albedoTexture=dynTex(groundCanvas('rock'),2,false);
   const floor=mk(bBox(16,.20,12),stone,0,-.055,0,false);floor.receiveShadows=true;floor.isPickable=false;
   const walls=mat3('#6e523b',{roughness:.94,noSheen:true});walls.albedoTexture=stone.albedoTexture;
   const trim=mat3('#514135',{roughness:.85,noSheen:true});
   // Low physical terrace edge; keep the horizon open.
   mk(bBox(16,.28,.8),walls,0,-.07,-6.25,false);mk(bBox(16,.10,.9),trim,0,.12,-6.25,false);
   // Distant stone pylons frame the vista without painting over the horizon.
   for(const x of [-7.8,7.8]){const base=mk(bBox(1.7,.45,1.5),trim,x,.22,-7.2,false);const col=mk(bBox(1.25,5.6,1.3),walls,x,2.8,-7.2,false);col.rotation.z=x<0?-.045:.045;mk(bBox(1.55,.25,1.6),trim,x,5.5,-7.2,false);}
   for(const x of [-4.6,4.6]){mk(bBox(3.2,.045,.045),trim,x,.046,-2.8,false);}
   const shadowTex=dynTex(glowCanvas(),0,true);const shadowMat=this.contactMat=basic3('#000000',{alpha:.48,double:true});shadowMat.opacityTexture=shadowTex;shadowMat.disableDepthWrite=true;shadowMat.zOffset=-2;
   // No billboard/image foreground or background: existing terrain provides depth.
  });
  this.look({bloomW:.04,bloomT:1.4,exposure:1.14,vig:.65,glow:0});if(this.glow){this.glow.addExcludedMesh(this.sky);this.glow.addExcludedMesh(this.ground);}
  this.camera.fov=.65;
  this.attach(host,true);
  // Resolve the real visible mesh when the finger first touches it, not after
  // an animated hero has moved during the gesture. Commit on a short tap only.
  const cv=this.cv;let tap=null;
  cv.addEventListener('pointerdown',e=>{if(!this.isCur()||!e.isPrimary||e.button!==0)return;const r=cv.getBoundingClientRect();const hit=S.pick(e.clientX-r.left,e.clientY-r.top,m=>!!m.metadata?.labId&&m.isEnabled());tap=hit?.hit?{pointer:e.pointerId,id:hit.pickedMesh.metadata.labId,x:e.clientX,y:e.clientY}:null;if(tap){try{cv.setPointerCapture(e.pointerId);}catch{}}});
  cv.addEventListener('pointermove',e=>{if(tap?.pointer===e.pointerId&&Math.hypot(e.clientX-tap.x,e.clientY-tap.y)>10)tap=null;});
  cv.addEventListener('pointercancel',e=>{if(tap?.pointer===e.pointerId)tap=null;});
  cv.addEventListener('lostpointercapture',e=>{if(tap?.pointer===e.pointerId)tap=null;});
  cv.addEventListener('pointerup',e=>{if(tap?.pointer!==e.pointerId)return;const picked=tap;tap=null;if(this.isCur()&&Math.hypot(e.clientX-picked.x,e.clientY-picked.y)<=10)remove(picked.id);});
 }
 sync(){
  for(const a of this.actors.values()){a.root.setEnabled(false);a.contact?.setEnabled(false);}
  selected.forEach((id,i)=>{
   let a=this.actors.get(id);
   if(!a){a=makeHuman3(CH[id],{scene:this.scene,shadows:this.shadows,pbr:true});a.def=CH[id];a.side='A';a.phase=i*.8;a.base=V3();a.face=0;this.actors.set(id,a);withCtx({scene:this.scene,shadows:null,pbr:false},()=>{a.contact=mk(bPlane(id==='baron_legend'?1.72:1.04,.78),this.contactMat,0,.012,0,false);a.contact.rotation.x=Math.PI/2;a.contact.isPickable=false;});
    for(const m of a.root.getChildMeshes()){m.metadata={...m.metadata,labId:id};m.isPickable=true;}}
   a.root.setEnabled(true);if(!a.extent){a.base.set(0,0,0);a.face=0;poseHuman(this,a,performance.now(),0,1);const bb=a.root.getHierarchyBoundingVectors(true,m=>typeof m.getTotalVertices==='function'&&m.getTotalVertices()>0&&m.isEnabled());const dx=bb.max.x-bb.min.x,dy=bb.max.y-bb.min.y;const ok=Number.isFinite(dx)&&dx>.1&&dx<5&&Number.isFinite(dy)&&dy>.5&&dy<5;a.extent=ok?{width:dx,height:dy,center:(bb.max.x+bb.min.x)/2,source:'mesh'}:{width:id==='baron_legend'?1.9:1.05,height:a.h||2,center:0,source:'fallback'};}
  });this.layout();
 }
 paused(){return document.hidden;}
 idleMode(){return 'idle';}
 onResize(){this.layout();}
 layout(){const E=this.engine,w=Math.max(1,E.getRenderWidth()),h=Math.max(1,E.getRenderHeight()),ar=w/h,fold=root.classList.contains('fold'),tan=Math.tan(this.camera.fov/2);const order=visualOrder.filter(i=>i<selected.length),actors=order.map(i=>({i,a:this.actors.get(selected[i])})).filter(v=>v.a?.extent);if(!actors.length){this.camera.position.set(0,1.4,5.3);this.camera.setTarget(V3(0,1,0));return;}const target=fold?.89:.91;const depth=i=>positions[i][1]-(i>0&&this.actors.get(selected[i])?.extent.width>1.45?.50:0);const widthAt=(v,d)=>{const ex=v.a.extent;const dynamicPad=ex.width>1.45?1.26:1.06;return Math.max((ex.width*dynamicPad+.09)/(2*tan*ar*Math.max(1,d-depth(v.i)-.15)),Math.min(.16,58/w));};const total=d=>actors.reduce((s,v)=>s+widthAt(v,d),0)+Math.max(0,actors.length-1)*.018;let dist=fold?3.9:4.7;const maxHeight= Math.max(...actors.map(v=>v.a.extent.height));dist=Math.max(dist,maxHeight/(2*tan*(fold?.79:.70))+.65);for(let n=0;n<100&&total(dist)>target;n++)dist+=.10;this.camera.position.set(0,1.34,dist);this.camera.setTarget(V3(0,1.04,0));const span=total(dist);let edge=.5-span/2;for(const v of actors){const width=widthAt(v,dist),cx=edge+width/2;edge+=width+.018;const x=(cx-.5)*2*tan*ar*(dist-depth(v.i))-v.a.extent.center;v.a.base.set(x,.045,depth(v.i));v.a.face=0;v.a.root.position.copyFrom(v.a.base);v.a.labelX=cx;v.a.labelWidth=Math.max(42,width*w-5);if(v.a.contact){v.a.contact.position.set(x,.052,depth(v.i));v.a.contact.setEnabled(true);}}this.layoutInfo={distance:dist,span,fold,width:w,height:h,actors:actors.map(v=>({id:v.a.def.id,extent:v.a.extent,center:v.a.labelX,width:v.a.labelWidth}))};}
 tick(now,t){if(!this.camera)return;
  selected.forEach(id=>{const a=this.actors.get(id);if(a)poseHuman(this,a,now,(now-this.labStart)/1000,1);});
 }
 post(){const E=this.engine,S=this.scene,vp=this.camera.viewport.toGlobal(E.getRenderWidth(),E.getRenderHeight());
  for(const node of q('.labels').children){const a=this.actors.get(node.dataset.labRemove);if(!a)continue;const p=B3.Vector3.Project(a.base.add(V3(0,-.055,0)),B3.Matrix.Identity(),S.getTransformMatrix(),vp);node.style.left=(100*a.labelX)+'%';node.style.width=a.labelWidth+'px';node.style.top=Math.min(E.getRenderHeight()-60,p.y+5)/E.getRenderHeight()*100+'%';}
 }
}
render();
(async()=>{if(!await loadB3())throw Error('WebGL/Babylon unavailable');for(let i=0;i<80&&!MODEL_DATA.muaddib;i++)await new Promise(r=>setTimeout(r,150));stage=new SquadLabStage();render();await stage.scene.whenReadyAsync();const loadingNode=root.querySelector('.status');if(!loadingNode||!loadingNode.parentNode)throw Error('Missing lab loading node');loadingNode.parentNode.removeChild(loadingNode);window.__squadLab={selected,stage,initial,positions,add,remove,inspect:()=>({selected:[...selected],actors:selected.map(id=>({id,authored:!!stage.actors.get(id)?.root._authored,meshes:stage.actors.get(id)?.root.getChildMeshes().length,position:stage.actors.get(id)?.base.asArray()})),layout:stage.layoutInfo,frames:stage.host.frames,canvas:root.querySelectorAll('canvas').length,fold:root.classList.contains('fold')})};})().catch(e=>{const loadingNode=root.querySelector('.status');if(loadingNode)loadingNode.textContent='Ошибка 3D: '+e.message;window.__squadLabError=String(e);console.error(e);});
})();
