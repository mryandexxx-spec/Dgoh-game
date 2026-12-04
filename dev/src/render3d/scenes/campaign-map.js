// Campaign 2.0 · C2/C4 — Каладан, Гиеди, Арракин, Заговор на общем EngineHost.
// Нет собственного Engine, render loop, rAF, таймера или DOM-измерений в update().
import { B3, HAS_GL, HAS3D, loadB3, cvSize } from '../base.js';
import { engineHost } from '../engine-host.js';
import { GameScene } from '../game-scene.js';
import { gfx } from '../quality.js';
import { campaignPanDelta, campaignPinch, campaignTwist } from '../campaign-gestures.js';
import { buildGiediPrime } from './campaign-giedi.js';
import { buildArrakeen } from './campaign-arrakeen.js';
import { buildConspiracy } from './campaign-conspiracy.js';
import { buildAtreidesChronicles } from './campaign-atreides-chronicles.js';
import { buildHarkonnenChronicles } from './campaign-harkonnen-chronicles.js';
import { buildCorrinoChronicles } from './campaign-corrino-chronicles.js';
import { buildButlerianJihad } from './campaign-butlerian-jihad.js';
import { buildMachineCrusade } from './campaign-machine-crusade.js';
import { buildCorrinBattle } from './campaign-corrin-battle.js';
import { buildSandworms } from './campaign-sandworms.js';
import { buildEscapeRift } from './campaign-escape.js';
import { buildSietchTabr } from './campaign-sietch.js';
import { buildEmptyHarvestRing } from './campaign-empty-harvest.js';
import { buildImperialSaltMirror } from './campaign-imperial-salt.js';
import { buildShieldWallScar } from './campaign-shield-wall-scar.js';
import { buildFadingCrown } from './campaign-fading-crown.js';
import { buildIronQuota } from './campaign-iron-quota.js';
import { buildHeirCrown } from './campaign-heir-crown.js';
import { buildSalusaWindMarch } from './campaign-salusa-legions.js';
import { buildBrokenSeal } from './campaign-broken-seal.js';

let ACTIVE = null;
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
// C4.10: closer overhead framing for three tight turns in the route.
// Keeps consecutive real world pins separated even on short phone viewports.
const sandwormTightFocus = id => id === 203 || id === 204 || id === 208;
// Preserve the established camera except at turns where the compact map
// viewport merges adjacent real mission pins. All angles remain in preset bounds.
const crownFocusAlpha = (id, alpha) => id === 95 ? -1.38 : id === 96 || id === 97 ? -1.42 : alpha;
const lowFocus = small => ['low','low30'].includes(gfx(small).level);
class CampaignMapScene extends GameScene {
  constructor(map, select) {
    super(engineHost());
    this.map = map; this.select = select;
    this.small = Math.min(innerWidth, innerHeight) < 600;
    this.scene = new B3.Scene(this.engine);
    this.scene.useRightHandedSystem = true;
    this.scene.clearColor = map.preset.theme === 'broken-seal'
      ? new B3.Color4(.40,.38,.34,1) : map.preset.theme === 'salusa-wind-march'
      ? new B3.Color4(.43,.38,.30,1) : map.preset.theme === 'heir-crown'
      ? new B3.Color4(.19,.17,.21,1) : map.preset.theme === 'iron-quota'
      ? new B3.Color4(.47,.36,.25,1) : map.preset.theme === 'fading-crown'
      ? new B3.Color4(.065,.096,.14,1) : map.preset.theme === 'shield-wall-scar'
      ? new B3.Color4(.33,.29,.30,1) : map.preset.theme === 'imperial-salt'
      ? new B3.Color4(.37,.36,.40,1) : map.preset.theme === 'empty-harvest'
      ? new B3.Color4(.31,.29,.26,1) : map.preset.theme === 'sietch-water'
      ? new B3.Color4(.083,.125,.14,1) : map.preset.theme === 'escape-rift'
      ? new B3.Color4(.045,.091,.132,1) : map.preset.theme === 'sandworms-rebirth'
      ? new B3.Color4(.21,.19,.24,1) : map.preset.theme === 'corrin-siege'
      ? new B3.Color4(.063,.094,.125,1) : map.preset.theme === 'machine-crusade'
      ? new B3.Color4(.047,.086,.141,1) : map.preset.theme === 'butlerian-jihad'
      ? new B3.Color4(.10,.14,.19,1) : map.preset.theme === 'corrino-chronicles'
      ? new B3.Color4(.105,.12,.17,1) : map.preset.theme === 'harkonnen-chronicles'
      ? new B3.Color4(.105,.14,.16,1) : map.preset.theme === 'atreides-chronicles'
      ? new B3.Color4(.10,.14,.19,1) : map.preset.theme === 'conspiracy'
      ? new B3.Color4(.075,.103,.14,1) : map.preset.theme === 'giedi'
      ? new B3.Color4(.14,.17,.17,1) : map.preset.theme === 'arrakeen'
        ? new B3.Color4(.71,.57,.40,1) : new B3.Color4(.12,.18,.16,1);
    this.scene.skipPointerMovePicking = true;
    const c = map.preset.camera;
    const current=map.nodes.find(n=>n.open&&!n.stars) || map.nodes.filter(n=>n.open).at(-1);
    this.selectedId=current?.id ?? map.nodes[0]?.id;
    // Arrakeen opens as a geographic panorama; selected mission stays selected.
    // Caladan/Giedi retain their established current-node framing and v101 controls.
    this.cx=map.preset.overview ? c.target[0] : (current?.x ?? c.target[0]);
    this.cz=map.preset.overview ? c.target[2] : (current?.z ?? c.target[2]);
    this.alpha = c.alpha; this.beta = c.beta; this.radius = c.radius;
    if(['iron-quota','heir-crown','salusa-wind-march','broken-seal'].includes(map.preset.theme)){
      const f=map.preset.focuses?.[map.nodes.findIndex(n=>n.id===this.selectedId)];
      if(f){
        this.alpha=f.alpha;this.beta=f.beta;
        const level=gfx(this.small).level;
        this.radius=(level==='low'||level==='low30')&&f.lowRadius?f.lowRadius:f.radius;
      }
    }
    // C4.10 final tableau is deep in Z: the normal near-view shows only #10.
    // Widen ONLY the boss framing so #9 and #10 plus the opposing silhouettes
    // remain visible on both phone viewports. Earlier chapters are untouched.
    if(map.preset.theme==='sandworms-rebirth'){
      if(current?.boss){ this.beta=1.1;this.radius=44; }
      else if(sandwormTightFocus(current?.id)){ this.beta=.76;this.radius=24; }
    }
    if(map.preset.theme==='sietch-water' && current?.boss){
      this.beta=1.06;this.radius=38;
    }
    if(map.preset.theme==='fading-crown'){
      this.alpha=crownFocusAlpha(current?.id,c.alpha);
      if(current?.boss){this.beta=1.04;this.radius=38;}
    }
    if(map.preset.theme==='shield-wall-scar' && current?.boss){
      this.beta=1.04;this.radius=38;
    }
    if(map.preset.theme==='imperial-salt'){
      if(current?.boss){this.alpha=c.alpha-.14;this.beta=1.06;this.radius=38;}
      else if(current?.id===57&&lowFocus(this.small))this.radius=35;
    }
    if(map.preset.theme==='empty-harvest' && current?.boss){
      // Last two mission markers need separated X projections on phone.
      // The controlled oblique angle stays inside the original twist limit.
      const low=lowFocus(this.small);
      this.alpha=low?-1.52:c.alpha-.21;
      this.beta=1.06;this.radius=low?30:34;
    }
    if(map.preset.theme==='escape-rift' && current?.boss){
      this.beta=1.03;this.radius=38;
    }
    this.t0 = performance.now(); this.dirty = true; this.pointers = new Map();
    this.cameraTween = null;
    this.cam = new B3.UniversalCamera('campaign-camera', new B3.Vector3(0, 30, 30), this.scene);
    this.cam.minZ = .1; this.cam.maxZ = 250; this.cam.inputs.clear();
    this.scene.activeCamera = this.cam;
    const hemi = new B3.HemisphericLight('caladan-sky', new B3.Vector3(0, 1, 0), this.scene);
    hemi.intensity = map.preset.theme === 'broken-seal' ? .91 : map.preset.theme === 'salusa-wind-march' ? .95 : map.preset.theme === 'heir-crown' ? .89 : map.preset.theme === 'iron-quota' ? .96 : map.preset.theme === 'fading-crown' ? .64 : map.preset.theme === 'shield-wall-scar' ? .94 : map.preset.theme === 'imperial-salt' ? .92 : map.preset.theme === 'empty-harvest' ? .94 : map.preset.theme === 'sietch-water' ? .99 : map.preset.theme === 'escape-rift' ? .97 : map.preset.theme === 'conspiracy' ? .85 : map.preset.theme === 'giedi' ? .79 : .88;
    const sun = new B3.DirectionalLight('caladan-sun', new B3.Vector3(-.65,-1,-.45), this.scene);
    sun.intensity = map.preset.theme === 'broken-seal' ? .56 : map.preset.theme === 'salusa-wind-march' ? .59 : map.preset.theme === 'heir-crown' ? .52 : map.preset.theme === 'iron-quota' ? .61 : map.preset.theme === 'fading-crown' ? .38 : map.preset.theme === 'shield-wall-scar' ? .56 : map.preset.theme === 'imperial-salt' ? .54 : map.preset.theme === 'empty-harvest' ? .56 : map.preset.theme === 'sietch-water' ? .48 : map.preset.theme === 'escape-rift' ? .46 : map.preset.theme === 'conspiracy' ? .54 : map.preset.theme === 'giedi' ? .48 : .62;
    this.makeGeometry();
    this.applyCamera();
  }
  material(name, color) {
    const m = new B3.StandardMaterial(name, this.scene);
    m.diffuseColor = B3.Color3.FromHexString(color);
    m.specularColor = new B3.Color3(.035,.04,.04);
    return m;
  }
  makeGeometry() {
    const M = B3.MeshBuilder, S = this.scene, P = this.map.preset;
    if(P.theme==='broken-seal') {
      buildBrokenSeal(B3,S,(name,color)=>this.material(name,color),
        gfx(this.small).level!=='low' && gfx(this.small).level!=='low30');
      this.makeMissionGeometry();
      return;
    }
    if(P.theme==='salusa-wind-march') {
      buildSalusaWindMarch(B3,S,(name,color)=>this.material(name,color),
        gfx(this.small).level!=='low' && gfx(this.small).level!=='low30');
      this.makeMissionGeometry();
      return;
    }
    if(P.theme==='heir-crown') {
      buildHeirCrown(B3,S,(name,color)=>this.material(name,color),
        gfx(this.small).level!=='low' && gfx(this.small).level!=='low30');
      this.makeMissionGeometry();
      return;
    }
    if(P.theme==='iron-quota') {
      buildIronQuota(B3,S,(name,color)=>this.material(name,color),
        gfx(this.small).level!=='low' && gfx(this.small).level!=='low30');
      this.makeMissionGeometry();
      return;
    }
    if(P.theme==='fading-crown') {
      buildFadingCrown(B3,S,(name,color)=>this.material(name,color),
        gfx(this.small).level!=='low' && gfx(this.small).level!=='low30');
      this.makeMissionGeometry();
      return;
    }
    if(P.theme==='shield-wall-scar') {
      buildShieldWallScar(B3,S,(name,color)=>this.material(name,color),
        gfx(this.small).level!=='low' && gfx(this.small).level!=='low30');
      this.makeMissionGeometry();
      return;
    }
    if(P.theme==='imperial-salt') {
      buildImperialSaltMirror(B3,S,(name,color)=>this.material(name,color),
        gfx(this.small).level!=='low' && gfx(this.small).level!=='low30');
      this.makeMissionGeometry();
      return;
    }
    if(P.theme==='empty-harvest') {
      buildEmptyHarvestRing(B3,S,(name,color)=>this.material(name,color),
        gfx(this.small).level!=='low' && gfx(this.small).level!=='low30');
      this.makeMissionGeometry();
      return;
    }
    if(P.theme==='sietch-water') {
      buildSietchTabr(B3,S,(name,color)=>this.material(name,color),
        gfx(this.small).level!=='low' && gfx(this.small).level!=='low30');
      this.makeMissionGeometry();
      return;
    }
    if(P.theme==='escape-rift') {
      buildEscapeRift(B3,S,(name,color)=>this.material(name,color),
        gfx(this.small).level!=='low' && gfx(this.small).level!=='low30');
      this.makeMissionGeometry();
      return;
    }
    if(P.theme==='sandworms-rebirth') {
      buildSandworms(B3,S,(name,color)=>this.material(name,color),
        gfx(this.small).level!=='low' && gfx(this.small).level!=='low30');
      this.makeMissionGeometry();
      return;
    }
    if(P.theme==='corrin-siege') {
      buildCorrinBattle(B3,S,(name,color)=>this.material(name,color),gfx(this.small).level!=='low' && gfx(this.small).level!=='low30');
      this.makeMissionGeometry();
      return;
    }
    if(P.theme==='machine-crusade') {
      buildMachineCrusade(B3,S,(name,color)=>this.material(name,color),gfx(this.small).level!=='low' && gfx(this.small).level!=='low30');
      this.makeMissionGeometry();
      return;
    }
    if(P.theme==='butlerian-jihad') {
      buildButlerianJihad(B3,S,(name,color)=>this.material(name,color));
      this.makeMissionGeometry();
      return;
    }
    if(P.theme==='corrino-chronicles') {
      buildCorrinoChronicles(B3,S,(name,color)=>this.material(name,color));
      this.makeMissionGeometry();
      return;
    }
    if(P.theme==='harkonnen-chronicles') {
      buildHarkonnenChronicles(B3,S,(name,color)=>this.material(name,color));
      this.makeMissionGeometry();
      return;
    }
    if(P.theme==='atreides-chronicles') {
      buildAtreidesChronicles(B3,S,(name,color)=>this.material(name,color));
      this.makeMissionGeometry();
      return;
    }
    if(P.theme==='conspiracy') {
      buildConspiracy(B3,S,(name,color)=>this.material(name,color));
      this.makeMissionGeometry();
      return;
    }
    if(P.theme==='giedi') {
      buildGiediPrime(B3,S,(name,color)=>this.material(name,color));
      this.makeMissionGeometry();
      return;
    }
    if(P.theme==='arrakeen') {
      buildArrakeen(B3,S,(name,color)=>this.material(name,color));
      this.makeMissionGeometry();
      return;
    }
    const grass = this.material('grass', '#4a6044');
    const coast = this.material('rock', '#9a8d6c');
    const sea = this.material('sea', '#184c5a');
    const stone = this.material('stone', '#b6a17a');
    const roof = this.material('roof', '#554e3f');
    const road = this.material('route', '#d7ad69');
    // Caladan: a continuous low-poly shoreline, not intersecting rectangular land/sea planes.
    // Terrain vertex elevations encode grass hills, coves and a steep waterline.
    // No dynamic shadows, height textures, RTT or procedural work in the frame loop.
    const water = M.CreateGround('Caladan ocean', {width: 130, height: 120}, S);
    water.position.set(7, -.83, 11); water.material = sea; water.isPickable = false;
    const ground = M.CreateGround('Caladan coastal highlands',
      {width: 74, height: 51, subdivisions: 34, updatable: true}, S);
    ground.position.set(-6, 0, -3); ground.material = grass; ground.isPickable = false;
    const verts = ground.getVerticesData(B3.VertexBuffer.PositionKind);
    const indices = ground.getIndices();
    const coastAt = x => 5.8 - .12 * x + 1.5 * Math.sin((x + 4) * .24);
    for (let i = 0; i < verts.length; i += 3) {
      const x = verts[i] - 6, z = verts[i+2] - 3, inland = coastAt(x) - z;
      const hills = .22 * Math.sin(x * .23) * Math.cos(z * .31)
        + .28 * Math.sin((x + z) * .18);
      const cliff = inland < -2 ? -1.6 : inland < 1.8 ? -.2 + inland * .53 : .75;
      verts[i+1] = cliff + hills * Math.max(0, Math.min(1, (inland + 3) / 5));
    }
    ground.updateVerticesData(B3.VertexBuffer.PositionKind, verts);
    const normals = [];
    B3.VertexData.ComputeNormals(verts, indices, normals);
    ground.updateVerticesData(B3.VertexBuffer.NormalKind, normals);
    // Лёгкая архитектура без runtime shadow maps / RTT.
    const makeBox=(name,x,y,z,w,h,d,mat)=>{
      const b=M.CreateBox(name,{width:w,height:h,depth:d},S);
      b.position.set(x,y,z); b.material=mat; return b;
    };
    makeBox('Atreides citadel',-12,2.3,-10,9,4.7,7,stone);
    makeBox('castle keep',-14,5.4,-10,3.7,5.7,3.8,stone);
    for(const [dx,dz] of [[-17,-14],[-7,-14],[-17,-6],[-7,-6]]) {
      makeBox('castle tower',dx,3.7,dz,1.9,7.5,1.9,stone);
      makeBox('tower cap',dx,7.5,dz,2.4,.45,2.4,roof);
    }
    makeBox('harbour breakwater',12,.25,4,12,.8,2,stone);
    makeBox('harbour warehouse',16,1.7,2,4,3.3,3,roof);
    makeBox('spaceport deck',23,.15,11,9,.7,7,stone);
    makeBox('spaceport terminal',23,1.7,14,5,3,2,roof);
    // The landing pad stands on a coastal causeway rather than floating on the sea.
    makeBox('spaceport causeway',23,-.09,7.1,3.2,.95,9.5,stone);
    for(const [x,z] of [[20,8],[26,8],[20,13],[26,13]]) {
      makeBox('landing support',x,-.58,z,.9,.6,.9,coast);
    }
    makeBox('airfield control tower',26.7,2.35,11,1.45,4.2,1.45,roof);
    const bollard=this.material('coastal beacon','#c9b07d');
    for(const z of [5.2,7.8,10.3]) for(const x of [21.3,24.7]) {
      makeBox('runway signal',x,.65,z,.3,.45,.3,bollard);
    }
    // Architectural landmarks: stepped castle parapets, harbour piers and a
    // raised circular landing beacon remain readable when zoomed out on phones.
    for(const [x,z] of [[-17,-10],[-12,-14],[-7,-10],[-12,-6]]) {
      makeBox('Atreides buttress',x,1.1,z,1.1,2.2,1.1,coast);
    }
    for(const z of [1.4,4.1,6.8]) {
      makeBox('Caladan pier',15,-.06,z,7,.4,.55,stone);
    }
    const landing=M.CreateCylinder('landing pad', {diameter:7.5,height:.5,tessellation:18}, S);
    landing.position.set(23,.45,11); landing.material=coast;landing.isPickable=false;
    const beacon=M.CreateCylinder('landing signal',{diameter:.72,height:2,tessellation:8},S);
    beacon.position.set(26,1.5,13);beacon.material=road;beacon.isPickable=false;
    const foliage=this.material('woodland','#354e3b'),trunk=this.material('trunks','#514333');
    const base=M.CreateCylinder('caladan-tree-trunk',{diameterTop:.11,diameterBottom:.28,height:1.35,tessellation:5},S);
    base.material=trunk;base.isPickable=false;base.setEnabled(false);
    const crown=M.CreateCylinder('caladan-crown',{diameterTop:.12,diameterBottom:1.25,height:2.5,tessellation:6},S);
    crown.material=foliage;crown.isPickable=false;crown.setEnabled(false);
    // Instancing instead of dozens of independent draw calls.
    for(let k=0;k<22;k++) {
      const x=-29+(k*13%43),z=-19+(k*17%21);
      if ((x > -19 && x < -5 && z > -16 && z < -4) || Math.hypot(x+22,z+11)<4) continue;
      const tree=base.createInstance('woodland-trunk-'+k);
      tree.position.set(x,1.5,z);
      const leaves=crown.createInstance('woodland-canopy-'+k);
      leaves.position.set(x,3.3,z);
      const scale=.66+(k%4)*.13;
      tree.scaling.setAll(scale);leaves.scaling.setAll(scale);
    }
    this.makeMissionGeometry();
  }
  makeMissionGeometry() {
    const M=B3.MeshBuilder,S=this.scene,P=this.map.preset;
    const road=this.material('route',P.theme==='salusa-wind-march'?'#d9c29d':P.theme==='heir-crown'?'#dbc3a1':P.theme==='iron-quota'?'#e0bd84':P.theme==='fading-crown'?'#bf986d':P.theme==='shield-wall-scar'?'#dbb07e':P.theme==='imperial-salt'?'#e0bd89':P.theme==='empty-harvest'?'#e4c18a':P.theme==='sietch-water'?'#d1b58a':P.theme==='escape-rift'?'#bb9e79':P.theme==='sandworms-rebirth'?'#e1c38b':P.theme==='corrin-siege'?'#d7b78a':P.theme==='machine-crusade'?'#d5c19b':P.theme==='butlerian-jihad'?'#9aaab0':P.theme==='conspiracy'?'#d8b37e':P.theme==='giedi'?'#aa8458':P.theme==='arrakeen'?'#efd098':'#d7ad69');
    const clear=this.material('cleared','#507f57');
    const ready=this.material('ready','#d9a74d');
    const locked=this.material('locked','#514b43');
    const boss=this.material('boss','#b45138');
    // Both chapters reuse the same mission-path and 3D marker contract.
    P.nodes.slice(1).forEach(([x,z],k)=>{
      const [px,pz]=P.nodes[k], dx=x-px, dz=z-pz, len=Math.hypot(dx,dz);
      const path=M.CreateBox('mission-route',{width:.26,height:.05,depth:len},S);
      path.position.set((x+px)/2,.16,(z+pz)/2);
      path.rotation.y=Math.atan2(-dx,dz);
      path.material=road; path.isPickable=false;
    });
    this.markerMeshes = [];
    for(const node of this.map.nodes) {
      const ring = M.CreateCylinder('mission-'+node.number, {diameter:node.boss?2.65:2.15,height:.45,tessellation:12},S);
      ring.position.set(node.x,.43,node.z);
      ring.material=node.boss?boss:node.stars?clear:node.open?ready:locked;
      ring.metadata={campaignNodeId:node.id};
      const core=M.CreateSphere('mission-core-'+node.number,{diameter:node.boss?1.35:1.05,segments:10},S);
      core.position.set(node.x,.99,node.z);
      core.material=ring.material; core.metadata={campaignNodeId:node.id};
      this.markerMeshes.push(ring,core);
    }
  }
  applyCamera() {
    const c=this.map.preset.camera;
    this.alpha=clamp(this.alpha,c.alpha-c.turnLimit,c.alpha+c.turnLimit);
    this.beta=clamp(this.beta,.76,1.12); this.radius=clamp(this.radius,c.minRadius,c.maxRadius);
    const [xmin,xmax,zmin,zmax]=['iron-quota','heir-crown','salusa-wind-march','broken-seal'].includes(this.map.preset.theme)
      ? this.map.preset.bounds : this.map.preset.theme==='fading-crown'
      ? this.map.preset.bounds : this.map.preset.theme==='shield-wall-scar'
      ? this.map.preset.bounds : this.map.preset.theme==='imperial-salt'
      ? this.map.preset.bounds : this.map.preset.theme==='empty-harvest'
      ? [-70,78,-38,36] : this.map.preset.theme==='sietch-water'
      ? [-63,78,-36,30] : this.map.preset.theme==='escape-rift'
      ? [-64,64,-25,31] : this.map.preset.theme==='sandworms-rebirth'
      ? [-60,56,-38,40] : this.map.preset.theme==='arrakeen'
      ? [-34,40,-22,22] : this.map.preset.theme==='conspiracy'
        ? [-44,44,-22,25] : this.map.preset.theme==='atreides-chronicles'
          ? [-45,49,-22,23] : this.map.preset.theme==='harkonnen-chronicles'
          ? [-46,49,-22,23] : this.map.preset.theme==='corrino-chronicles'
          ? [-54,54,-24,30] : this.map.preset.theme==='butlerian-jihad'
            ? [-61,62,-23,31] : this.map.preset.theme==='machine-crusade'
              ? [-70,70,-23,30] : this.map.preset.theme==='corrin-siege'
               ? [-66,70,-28,40] : [-21,21,-12,13];
    this.cx=clamp(this.cx,xmin,xmax); this.cz=clamp(this.cz,zmin,zmax);
    const q=this.radius*Math.sin(this.beta);
    this.cam.position.set(this.cx+q*Math.cos(this.alpha),
      this.radius*Math.cos(this.beta)+1.6,
      this.cz+q*Math.sin(this.alpha));
    // Raise Arrakeen's gaze so the palace crown stays inside short iPhone viewports.
    const focalNode=this.map.nodes.find(n=>n.id===this.selectedId);
    const ironFocus=['iron-quota','heir-crown','salusa-wind-march','broken-seal'].includes(this.map.preset.theme)
      ? this.map.preset.focuses?.[this.map.nodes.findIndex(n=>n.id===this.selectedId)] : null;
    if(ironFocus&&focalNode)this.cam.setTarget(new B3.Vector3(
      this.cx+ironFocus.target[0]-focalNode.x,ironFocus.target[1],
      this.cz+ironFocus.target[2]-focalNode.z));
    else this.cam.setTarget(new B3.Vector3(this.cx,this.map.preset.theme==='fading-crown'?3.2:this.map.preset.theme==='shield-wall-scar'?3.6:this.map.preset.theme==='imperial-salt'?3.8:this.map.preset.theme==='empty-harvest'?3.4:this.map.preset.theme==='sietch-water'?2.2:this.map.preset.theme==='escape-rift'?3.2:this.map.preset.theme==='arrakeen'?4.2:this.map.preset.theme==='corrino-chronicles'?3.5:this.map.preset.theme==='butlerian-jihad'?6:this.map.preset.theme==='sandworms-rebirth'?(this.selectedId===209?5:4.6):this.map.preset.theme==='corrin-siege'?5.8:this.map.preset.theme==='machine-crusade'?5.7:this.map.preset.theme==='conspiracy'||this.map.preset.theme==='harkonnen-chronicles'?2.1:0,this.cz+(this.map.preset.theme==='fading-crown'?3:this.map.preset.theme==='shield-wall-scar'?(this.selectedId===69?2:4):this.map.preset.theme==='imperial-salt'?(this.selectedId===59?-2:-4):this.map.preset.theme==='empty-harvest'?(this.selectedId===49?3:-6):this.map.preset.theme==='sietch-water'?2:this.map.preset.theme==='escape-rift'?3.5:this.map.preset.theme==='corrino-chronicles'?3:this.map.preset.theme==='butlerian-jihad'?4:this.map.preset.theme==='sandworms-rebirth'?(this.selectedId===209?-15:3.5):this.map.preset.theme==='corrin-siege'?4:this.map.preset.theme==='machine-crusade'?3:0)));
    this.t0=performance.now(); this.dirty=true;
  }
  center(node, animate = true) {
    if(node)this.selectedId=node.id;
    if(['iron-quota','heir-crown','salusa-wind-march','broken-seal'].includes(this.map.preset.theme) && node){
      const f=this.map.preset.focuses?.[this.map.nodes.findIndex(n=>n.id===node.id)];
      if(f){
        this.alpha=f.alpha;this.beta=f.beta;
        const level=gfx(this.small).level;
        this.radius=(level==='low'||level==='low30')&&f.lowRadius?f.lowRadius:f.radius;
      }
    }
    if(this.map.preset.theme==='fading-crown' && node){
      this.alpha=crownFocusAlpha(node.id,this.map.preset.camera.alpha);
      this.radius=node.boss?38:this.map.preset.camera.radius;
      this.beta=node.boss?1.04:this.map.preset.camera.beta;
    }
    if(this.map.preset.theme==='shield-wall-scar' && node){
      this.alpha=this.map.preset.camera.alpha;
      this.radius=node.boss?38:this.map.preset.camera.radius;
      this.beta=node.boss?1.04:this.map.preset.camera.beta;
    }
    if(this.map.preset.theme==='sandworms-rebirth' && node){
      this.radius=node.boss?44:sandwormTightFocus(node.id)?24:this.map.preset.camera.radius;
      this.beta=node.boss?1.1:sandwormTightFocus(node.id) ? .76 : this.map.preset.camera.beta;
    }
    if(this.map.preset.theme==='sietch-water' && node){
      this.radius=node.boss?38:this.map.preset.camera.radius;
      this.beta=node.boss?1.06:this.map.preset.camera.beta;
    }
    if(this.map.preset.theme==='imperial-salt' && node){
      this.alpha=node.boss?this.map.preset.camera.alpha-.14:this.map.preset.camera.alpha;
      this.radius=node.boss?38:node.id===57&&lowFocus(this.small)?35:this.map.preset.camera.radius;
      this.beta=node.boss?1.06:this.map.preset.camera.beta;
    }
    if(this.map.preset.theme==='empty-harvest' && node){
      const compactBoss=node.boss&&lowFocus(this.small);
      if(node.boss)this.alpha=compactBoss?-1.52:this.map.preset.camera.alpha-.21;
      this.radius=node.boss?(compactBoss?30:34):this.map.preset.camera.radius;
      this.beta=node.boss?1.06:this.map.preset.camera.beta;
    }
    if(this.map.preset.theme==='escape-rift' && node){
      this.radius=node.boss?38:this.map.preset.camera.radius;
      this.beta=node.boss?1.03:this.map.preset.camera.beta;
    }
    const x = node?.x ?? this.map.preset.camera.target[0];
    const z = node?.z ?? this.map.preset.camera.target[2];
    if (!animate) { this.cameraTween=null;this.cx=x;this.cz=z;this.applyCamera();return; }
    this.cameraTween={sx:this.cx,sz:this.cz,x,z,t0:performance.now(),duration:380};
    this.t0=performance.now();this.dirty=true;
  }
  // The camera's screen-right/screen-up axes determine the pan, not world X/Z.
  // Per-pixel calibration uses the ACTUAL canvas CSS height and camera FOV;
  // otherwise the same finger movement differs wildly between iPhone sizes.
  panPixels(dx,dy) {
    // Physical iPhone feedback v99: reverse the delivered drag behavior on both
    // axes at the gesture boundary. Keep the existing pan speed and camera math.
    const delta=campaignPanDelta(-dx,-dy,{
      alpha:this.alpha,beta:this.beta,radius:this.radius,
      fov:this.cam.fov,height:this.stageHeight||this.cv.clientHeight||1,
    });
    this.cx+=delta.x;this.cz+=delta.z;
  }
  pointerDown=e=>{
    if(e.target.closest?.('.c20-recenter'))return;
    this.cameraTween=null;
    const fromPin=!!e.target.closest?.('[data-c20node]');
    this.pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY,moved:false,fromPin});
    if(this.pointers.size===2) {
      const [a,b]=[...this.pointers.values()];
      this._pinchD=Math.hypot(a.x-b.x,a.y-b.y);
      this._pinchA=Math.atan2(a.y-b.y,a.x-b.x);
      // A two-finger gesture never selects an underlying 3D mission.
      for(const p of this.pointers.values())p.moved=true;
    }
    // Leave ordinary pin taps uncaptured, so the native button click selects
    // the mission. Capture terrain drags to keep them responsive at the edges.
    if(!fromPin)try{this.screenEl.setPointerCapture(e.pointerId);}catch(_){}
  };
  pointerMove=e=>{
    const p=this.pointers.get(e.pointerId);if(!p)return;
    const dx=e.clientX-p.x,dy=e.clientY-p.y;
    if(dx===0&&dy===0)return;
    p.x=e.clientX;p.y=e.clientY;
    if(Math.hypot(p.x-p.sx,p.y-p.sy)>7) {
      p.moved=true;
      if(p.fromPin)try{this.screenEl.setPointerCapture(e.pointerId);}catch(_){}
    }
    this.cameraTween=null;
    if(this.pointers.size===1){
      if(e.altKey || e.buttons===2) this.alpha+=dx*.006;
      else this.panPixels(dx,dy);
    }else if(this.pointers.size===2){
      const [a,b]=[...this.pointers.values()];
      // Midpoint translation and pinch zoom work together (as in native maps).
      this.panPixels(dx*.5,dy*.5);
      const distance=Math.hypot(a.x-b.x,a.y-b.y);
      const angle=Math.atan2(a.y-b.y,a.x-b.x);
      this.radius=campaignPinch(this._pinchD,distance,this.radius);
      this.alpha+=campaignTwist(this._pinchA,angle)*.65;
      this._pinchD=distance;this._pinchA=angle;
    }
    this.applyCamera();
  };
  pointerUp=e=>{
    const p=this.pointers.get(e.pointerId);
    this.pointers.delete(e.pointerId);
    this._pinchD=null;this._pinchA=undefined;
    if(this.pointers.size===1) {
      // No jump on the first move after lifting a second finger.
      const left=[...this.pointers.values()][0];left.moved=true;
    }
    if(!p || p.moved || p.fromPin || Math.hypot(e.clientX-p.sx,e.clientY-p.sy)>9 || this.pointers.size)return;
    const rect=this.cv.getBoundingClientRect();
    const hit=this.scene.pick(e.clientX-rect.left,e.clientY-rect.top);
    const id=hit?.pickedMesh?.metadata?.campaignNodeId;
    if(Number.isInteger(id))this.select(id);
  };
  wheel=e=>{
    if(e.cancelable)e.preventDefault();
    this.radius*=e.deltaY>0?1.08:.92;this.applyCamera();
  };
  // Limited rotate: two-finger twist is not used for selection; a small deliberate horizontal
  // shift with Alt/mouse drag is supported by the same input without additional frames.
  bind() {
    this.cv.style.touchAction='none';
    const surface=this.screenEl||this.cv;
    surface.style.touchAction='none';
    surface.addEventListener('pointerdown',this.pointerDown);
    surface.addEventListener('pointermove',this.pointerMove);
    surface.addEventListener('pointerup',this.pointerUp);
    surface.addEventListener('pointercancel',this.pointerUp);
    surface.addEventListener('wheel',this.wheel,{passive:false});
  }
  unbind(){
    const surface=this.screenEl||this.cv;
    for(const [name,fn] of [['pointerdown',this.pointerDown],['pointermove',this.pointerMove],
      ['pointerup',this.pointerUp],['pointercancel',this.pointerUp],['wheel',this.wheel]])
      surface.removeEventListener(name,fn);
    this.pointers.clear();this._pinchD=null;this._pinchA=undefined;
  }
  projectLabels(){
    if(!this.labels?.length)return;
    // UI viewport is cached at mount/resize, no DOM layout reads in the render loop.
    const w=this.stageWidth||1,h=this.stageHeight||1;
    const vp=new B3.Viewport(0,0,w,h);
    const matrix=this.scene.getTransformMatrix();
    const entries=this.map.nodes.map((node,k)=>{
      const p=B3.Vector3.Project(new B3.Vector3(node.x,1.15,node.z),
        B3.Matrix.IdentityReadOnly,matrix,vp);
      const diameter=node.boss?60:50;
      // Arrakeen's route spans the desert and palace. At the normal zoom,
      // only nearby mission markers are shown; distant but technically
      // projectable labels would otherwise mix unrelated chapter numbers.
      // This is a world-space distance gate, never a fixed screen-grid.
      const local=!['arrakeen','conspiracy','atreides-chronicles','harkonnen-chronicles','butlerian-jihad','machine-crusade','corrin-siege','sandworms-rebirth','escape-rift','sietch-water','empty-harvest','imperial-salt','shield-wall-scar','fading-crown','iron-quota','heir-crown','salusa-wind-march','broken-seal'].includes(this.map.preset.theme)
        || Math.hypot(node.x-this.cx,node.z-this.cz)<=
          (['escape-rift','sietch-water','empty-harvest','imperial-salt','shield-wall-scar','fading-crown','iron-quota','heir-crown','salusa-wind-march','broken-seal'].includes(this.map.preset.theme)?Math.min(25,this.radius*.84):Math.min(30,this.radius*.96));
      const visible=local&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.z>0&&p.z<1
        &&p.x>diameter/2+3&&p.y>diameter/2+3
        &&p.x<w-diameter/2-3&&p.y<h-diameter/2-3;
      return {node,el:this.labels[k],x:p.x,y:p.y,diameter,visible};
    });
    // Never allow 50/60px buttons to overlap. Give the selected node first
    // claim, followed by open nodes nearest the focus. Farther missions become
    // visible when the player moves/zooms the map.
    const focus=this.map.nodes.find(n=>n.id===this.selectedId);
    entries.sort((a,b)=>{
      const weight=e=> (e.node.id===this.selectedId?1000:0)
        +(e.node.open?100:0)
        -Math.hypot(e.node.x-(focus?.x??this.cx),e.node.z-(focus?.z??this.cz));
      return weight(b)-weight(a);
    });
    const shown=[];
    for(const e of entries){
      if(!e.el)continue;
      const collides=shown.some(p=>
        Math.abs(e.x-p.x)<(e.diameter+p.diameter)/2+5 &&
        Math.abs(e.y-p.y)<(e.diameter+p.diameter)/2+5);
      e.el.style.visibility=e.visible&&!collides?'visible':'hidden';
      if(e.visible&&!collides){
        e.el.style.transform=`translate3d(${e.x.toFixed(1)}px,${e.y.toFixed(1)}px,0) translate(-50%,-50%)`;
        shown.push(e);
      }
    }
    // Chronicles spans different historical places. On narrow phone screens
    // collision culling may hide mission 8 while retaining 7,9,10. Show only
    // one contiguous run of the actual world-projected pins, never an
    // artificial screen-space grid; scrolling reveals the other segments.
    if(['atreides-chronicles','harkonnen-chronicles','butlerian-jihad','machine-crusade','corrin-siege','sandworms-rebirth','escape-rift','sietch-water','empty-harvest','imperial-salt','shield-wall-scar','fading-crown','iron-quota','heir-crown','salusa-wind-march','broken-seal'].includes(this.map.preset.theme)&&shown.length>1){
      const ordered=[...shown].sort((a,b)=>a.node.number-b.node.number);
      const runs=[];
      for(const e of ordered){
        const last=runs.at(-1);
        if(last&&last.at(-1).node.number+1===e.node.number)last.push(e);
        else runs.push([e]);
      }
      const selectedNumber=focus?.number??1;
      runs.sort((a,b)=>(['empty-harvest','imperial-salt','shield-wall-scar','fading-crown','iron-quota','heir-crown','salusa-wind-march','broken-seal'].includes(this.map.preset.theme)
        ? Number(b.some(e=>e.node.id===this.selectedId))-Number(a.some(e=>e.node.id===this.selectedId)) : 0)
        || b.length-a.length
        ||Math.min(...a.map(e=>Math.abs(e.node.number-selectedNumber)))
          -Math.min(...b.map(e=>Math.abs(e.node.number-selectedNumber))));
      // At most four local markers in the narrow Escape Rift, retaining a
      // contiguous subset nearest the selected node. Other chapters unchanged.
      const selectedRun=['escape-rift','sietch-water','empty-harvest','imperial-salt','shield-wall-scar','fading-crown','iron-quota','heir-crown','salusa-wind-march','broken-seal'].includes(this.map.preset.theme)&&runs[0].length>4
        ? [...runs[0]].sort((a,b)=>Math.abs(a.node.number-selectedNumber)
          -Math.abs(b.node.number-selectedNumber)).slice(0,4)
        :runs[0];
      const keep=new Set(selectedRun);
      for(const e of shown)if(!keep.has(e))e.el.style.visibility='hidden';
    }
  }
  onWake(){this.bind();this.engine.resize();this.applyCamera();}
  onSleep(){this.unbind();}
  onDispose(){this.unbind();}
  contextLost(){this.dispose();}
  mode(now){return this.cameraTween||this.dirty||now-this.t0<700?'active':'static';}
  update(now){
    if(this.cameraTween){
      const t=this.cameraTween, k=clamp((now-t.t0)/t.duration,0,1);
      const ease=k*k*(3-2*k);
      this.cx=t.sx+(t.x-t.sx)*ease;this.cz=t.sz+(t.z-t.sz)*ease;
      if(k>=1)this.cameraTween=null;
      this.applyCamera();
    }
    const sz=cvSize(this.cv);
    if(sz.w!==this.w||sz.h!==this.h){
      this.w=sz.w;this.h=sz.h;this.engine.resize();
      this.stageWidth=this.screenEl?.clientWidth||this.stageWidth;
      this.stageHeight=this.screenEl?.clientHeight||this.stageHeight;
    }
    this.scene.render();this.projectLabels();this.dirty=false;
  }
  mount(el){
    this.labels=Array.from(el.querySelectorAll('[data-c20node]'));
    this.screenEl=el;
    this.stageWidth=el.clientWidth;this.stageHeight=el.clientHeight;
    const dpr=gfx(this.small).dpr.camp;
    this.wake(el,{cls:'campaign20-canvas',first:true,dpr});
    this.dirty=true;this.t0=performance.now();
  }
}
export function mountCampaignMap(el,map,onSelect,onFallback){
  if(!el||!map||!HAS_GL){onFallback?.();return;}
  const attach=()=>{
    if(!el.isConnected)return;
    try{
      if(ACTIVE && (ACTIVE.map.preset.id!==map.preset.id || !ACTIVE.alive)){
        ACTIVE.dispose();ACTIVE=null;
      }
      if(!ACTIVE) ACTIVE=new CampaignMapScene(map,onSelect);
      else {ACTIVE.select=onSelect;ACTIVE.map=map;}
      ACTIVE.mount(el);
      el.classList.add('campaign20-3d-ready');
    }catch(e){console.warn('campaign 3d',e);onFallback?.();}
  };
  if(HAS3D)attach();else loadB3().then(ok=>ok?attach():onFallback?.());
}
export function focusCampaignNode(id){
  const node=ACTIVE?.map?.nodes.find(p=>p.id===id);
  if(node && ACTIVE.awake) ACTIVE.center(node,true);
}
export function closeCampaignMap(){
  if(ACTIVE){ACTIVE.sleep();ACTIVE.dispose();ACTIVE=null;}
}
