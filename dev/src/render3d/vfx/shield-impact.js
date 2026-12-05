// R3 optical shield film, integrated in the actor's existing material pass.
// Mesh-keyed binding prevents tint transfer even if two actors share a material.
// The Babylon chunk is lazy; construct the plugin class only after B3 is ready.
import { B3 } from '../base.js';
import { createShieldState, recordShieldState, sampleShieldState, clearShieldState } from './shield-rules.js';

const shieldMeshState = new WeakMap(), shieldMaterialPlugins = new WeakMap();
const OFF = createShieldState(0,false);
let ShieldFilmPlugin, motionPreference;
function reducedShieldMotion() {
  if (motionPreference === undefined) motionPreference = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
  return !!motionPreference?.matches;
}
function shieldPluginClass() {
  if (ShieldFilmPlugin) return ShieldFilmPlugin;
  ShieldFilmPlugin = class extends B3.MaterialPluginBase {
    constructor(material) {
      super(material,'DgohShieldFilm',210,{},true,false);
      this.doNotSerialize = true;
      this.registerForExtraEvents = true;
      this._enable(true);
    }
    getClassName() { return 'DgohShieldFilm'; }
    getUniforms() {
      return { ubo: [{name:'dghFieldParams',size:4,type:'vec4'},
        {name:'dghFieldPoint',size:4,type:'vec4'}, {name:'dghFieldArt',size:4,type:'vec4'},
        {name:'dghFieldFilm',size:4,type:'vec4'}],
        fragment:'uniform vec4 dghFieldParams;\nuniform vec4 dghFieldPoint;\nuniform vec4 dghFieldArt;\nuniform vec4 dghFieldFilm;' };
    }
    // Babylon 9.30 calls hardBind for each submesh, including cached material binds.
    hardBindForSubMesh(ubo, scene, engine, subMesh) {
      const s = shieldMeshState.get(subMesh.getMesh()) || OFF;
      ubo.updateFloat4('dghFieldParams',...s.params);
      ubo.updateFloat4('dghFieldPoint',...s.point);
      ubo.updateFloat4('dghFieldArt',...s.art);
      ubo.updateFloat4('dghFieldFilm',...s.film);
    }
    getCustomCode(kind) {
      if (kind !== 'fragment') return null;
      const c = this._material instanceof B3.PBRMaterial ? 'finalColor' : 'color';
      // Approved R3: geometric rather than perturbed shading normals.
      // Keep original alpha, textures, lighting and front-facing color.
      return { CUSTOM_FRAGMENT_BEFORE_FRAGCOLOR:
        'if(dghFieldParams.x>0.0 || dghFieldParams.y>0.0 || dghFieldArt.y>0.0){'+
        'vec3 dgGeomNormal=normalW;\n#ifdef NORMAL\n dgGeomNormal=normalize(vNormalW);\n#endif\n'+
        'float dgGrazing=clamp(1.0-abs(dot(normalize(dgGeomNormal),normalize(viewDirectionW))),0.0,1.0);'+
        'float dgCrest=smoothstep(0.53,0.93,dgGrazing);'+
        'float dgShoulder=max(0.0,smoothstep(0.19,0.70,dgGrazing)-0.78*dgCrest);'+
        'float dgY=clamp((vPositionW.y-dghFieldPoint.w)/max(dghFieldArt.w,0.1),0.0,1.0);'+
        'float dgLocal=(vPositionW.x-dghFieldPoint.x)/max(dghFieldArt.w,0.1);'+
        'float dgBand=smoothstep(-0.45,0.65,sin(11.0*dgY+2.2*dgLocal+dghFieldFilm.z));'+
        'float dgIntegrity=mix(0.32+0.68*dgBand,0.90+0.10*dgBand,smoothstep(0.13,0.75,dghFieldFilm.y));'+
        'float dgCoat=dghFieldParams.x*dgIntegrity;'+
        'float dgSilver=clamp(dgCrest*dgCoat*0.78,0.0,0.8);'+
        c+'.rgb=mix('+c+'.rgb,max('+c+'.rgb,vec3(0.87,0.95,1.0)),dgSilver);'+
        c+'.rgb+=vec3(0.08,0.23,0.36)*dgShoulder*dgCoat*(0.62+0.38*dgBand);'+
        'float dgDelta=(length(vPositionW-dghFieldPoint.xyz)-dghFieldParams.z)*8.0;'+
        'float dgWave=exp(-dgDelta*dgDelta);'+
        c+'.rgb+=vec3(0.37,0.73,1.0)*dgWave*dghFieldParams.y*(0.45+0.55*dgCrest);'+
        'float dgSweep=1.0-smoothstep(0.03,0.18,abs(dgY-dghFieldArt.z));'+
        'vec3 dgFilmEvent=mix(vec3(0.32,0.68,0.94),vec3(1.0,0.31,0.12),step(0.5,dghFieldParams.w));'+
        c+'.rgb+=dgFilmEvent*dgSweep*dghFieldArt.y*(0.25+0.75*dgCrest);}' };
    }
  };
  return ShieldFilmPlugin;
}
export function attachShieldField(unit, ratio, alive, now) {
  if (!unit?.root || unit.boss || unit.def?.boss || !B3?.MaterialPluginBase) return false;
  const meshes = unit.root.getChildMeshes().filter(m => m.material?._lit &&
    (m.material instanceof B3.StandardMaterial || m.material instanceof B3.PBRMaterial) &&
    m.getTotalVertices()>0 && m.isVerticesDataPresent(B3.VertexBuffer.NormalKind));
  if (!meshes.length) return false;
  const state = createShieldState(ratio,alive), bound = [];
  try {
    for (const mesh of meshes) {
      const m = mesh.material;
      if (!shieldMaterialPlugins.has(m)) shieldMaterialPlugins.set(m,new (shieldPluginClass())(m));
      shieldMeshState.set(mesh,state); bound.push(mesh);
    }
  } catch (e) {
    for (const mesh of bound) shieldMeshState.delete(mesh);
    // The existing HUD remains authoritative if a material path is unsupported.
    console.warn('Shield film unavailable; retain shield HUD',e);
    return false;
  }
  unit.shieldField = {state,meshes:bound};
  updateShieldField(unit,now);
  return true;
}
export function observeShieldField(unit, now, hitAt = now, contact = false) {
  const s = unit?.shieldField?.state;
  if (!s) return;
  const dir = unit.hitDir;
  recordShieldState(s,unit.shieldK,!unit.dead&&!unit.root.isDisposed()&&unit.root.isEnabled(),now,hitAt,contact,
    dir ? -dir.x : (unit.side==='A'?-1:1),dir ? -dir.z : 0,reducedShieldMotion());
}
export function updateShieldField(unit, now) {
  const s = unit?.shieldField?.state;
  if (!s) return false;
  const root = unit.root, live = !unit.dead&&!root.isDisposed()&&root.isEnabled();
  if (!live || !s.alive || s.ratio!==unit.shieldK) observeShieldField(unit,now);
  if (!live) clearShieldState(s);
  const p=root.position;
  return sampleShieldState(s,now,p.x,p.y,p.z,unit.h,unit.phase,reducedShieldMotion());
}
export function detachShieldField(unit) {
  const field = unit?.shieldField;
  if (!field) return;
  clearShieldState(field.state);
  for (const mesh of field.meshes) shieldMeshState.delete(mesh);
  unit.shieldField = null;
}
