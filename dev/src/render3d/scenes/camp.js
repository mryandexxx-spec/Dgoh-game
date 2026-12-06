// render3d/scenes/camp.js — строки 2504–2585 монолита (src/app.js прохода 1). Сгенерировано tools/modularize.mjs; дальше правится вручную.
import { BT, S } from '../../core/state.js';
import { HERO_STAGE } from './hero.js';
import { Stage3D } from './base-scene.js';
import { gfx } from '../quality.js';
import { poseHuman } from '../characters/pose-generic.js';
import { makeHuman3 } from '../characters/procedural.js';
import { bakeStatic, buildEnv, staticNoCast } from '../env/build-env.js';
import { bCyl, bSph } from '../geometry.js';
import { V3, basic3, col3, mat3, mk } from '../materials.js';
import { CTX, withCtx } from '../ctx.js';
import { B3, HAS3D, HAS_GL, loadB3 } from '../base.js';
import '../worm.js'; // retain existing execution order for the shared raid asset
import '../../assets/models.js'; // preserve the existing asset bootstrap order
import { hostKick } from '../engine-host.js';
import { CH } from '../../data/chars.js';
import { CAMP_LAYOUT, CAMP_SQUAD_SLOTS } from '../../data/camp-layout.js';
import { buildCampLandmarks, styleCampEnvironment } from './camp-landmarks.js';

// ---------- 3D camp lobby ----------
class CampStage extends Stage3D {
  constructor() {
    super({ cls: 'stage3d camp3d', kind: 'camp' });
    this.raid = false; this.units = {}; this.campTwinSuns = true;
    withCtx({ scene: this.scene, shadows: null }, () => { buildEnv(this, 'desert'); CTX.shadows = this.shadows;
    const S = this.scene; S.fogStart = 65; S.fogEnd = 190;
    // A single 16x128 emissive sky gradient is stable on mobile Safari.
    // The previous vertex-color-only sky rendered near-black in real phone
    // screenshots; do not use the overexposed white emissive dome from v81.
    const oldSkyMat = this.sky.material;
    const skyMat = new B3.StandardMaterial('camp-sky-warm', S);
    skyMat.disableLighting = true; skyMat.diffuseColor = B3.Color3.Black();
    skyMat.emissiveColor = B3.Color3.White(); skyMat.specularColor = B3.Color3.Black();
    skyMat.fogEnabled = false; skyMat.disableDepthWrite = true;
    skyMat.backFaceCulling = false;
    const grad = new B3.DynamicTexture('camp-sky-gradient', { width: 16, height: 128 }, S, false);
    const cx = grad.getContext(), gr = cx.createLinearGradient(0, 0, 0, 128);
    gr.addColorStop(0, '#77817c'); gr.addColorStop(.45, '#aa9c83');
    gr.addColorStop(1, '#c8b18b'); cx.fillStyle = gr; cx.fillRect(0, 0, 16, 128);
    grad.update(false); skyMat.emissiveTexture = grad;
    this.sky.material = skyMat; oldSkyMat.dispose();
    styleCampEnvironment(this);
    // Arrakis daylight: two distant emissive sun discs; only the existing sun casts shadows.
    // Distant spheres are never shadow casters, and do not introduce new render targets.
    const sunA = mk(bSph(4.1, 12), basic3('#ead0a1', { fog: false }), -9, 12, -90, false);
    const sunB = mk(bSph(3.0, 10), basic3('#f2e0b6', { fog: false }), 3, 14, -103, false);
    sunA.isPickable = sunB.isPickable = false;
    const rp = new B3.ReflectionProbe('rp', gfx(this.small).probe.camp, S); rp.renderList.push(this.sky, this.ground); rp.position = V3(0, 2, 0); rp.refreshRate = B3.RenderTargetTexture.REFRESHRATE_RENDER_ONCE; S.environmentTexture = rp.cubeTexture;
    // Daylight headquarters: five heroes on open sand. No campfire, flame,
    // logs, smoke, sparks, or pulsing point light; this also saves phone GPU work.
    this.fire = V3(0, this.heightAt(0, 1.2), 1.2);
    this.fireL = null; this.fireShadow = null;
    const plaza = mat3('#746a56', { roughness: .98, noSheen: 1 });
    plaza.diffuseTexture = this.ground.material.diffuseTexture;
    const ring = mk(bCyl(2.7, 2.9, .085, 16), plaza, 0, this.heightAt(0, 0) + .045, 0, false);
    const plazaUV = ring.getVerticesData(B3.VertexBuffer.UVKind);
    ring.setVerticesData(B3.VertexBuffer.UVKind, plazaUV.map(v => v * 1.4 / plaza.diffuseTexture.uScale));
    ring.isPickable = false;
    const { staticMeshes } = withCtx({ pbr: true }, () => buildCampLandmarks(this));
    // The seven original camp objects are fully available without a prop
    // download or a hidden replacement by the legacy GLBs. Hero assets retain
    // their established authored loader and fallback independently.
    this.campAssetFiles = [];
    this.campLandmarkKeys = Object.keys(CAMP_LAYOUT).filter(key => key !== 'squad');
    staticMeshes.push(...(this.shadows.getShadowMap().renderList || []));
    this.campAssetsReady = false;
    // Defer the single static bake until setSquad has installed its casters.
    // The animated characters stay outside the ground's static shadow bake.
    Promise.resolve().then(() => {
      if (!this.alive) return;
      // Merge per landmark/material/attribute set so each spatial object keeps
      // independent frustum bounds across the approved continuous panorama.
      const groups = new Map();
      for (const mesh of new Set(staticMeshes)) {
        if (mesh.isDisposed() || !mesh.metadata?.campLandmark || mesh.parent) continue;
        const key = mesh.metadata.campLandmark + ':' + mesh.material.uniqueId + ':' + mesh.getVerticesDataKinds().sort().join(',');
        if (!groups.has(key)) groups.set(key, []); groups.get(key).push(mesh);
      }
      for (const group of groups.values()) if (group.length > 1) {
        const key = group[0].metadata.campLandmark, merged = B3.Mesh.MergeMeshes(group, true, true);
        if (merged) { merged.name = 'camp-' + key + '-static'; merged.metadata = { campLandmark: key }; merged.receiveShadows = true; staticMeshes.push(merged); }
      }
      const sm = this.shadows.getShadowMap(), alive = [...new Set(staticMeshes.filter(m => !m.isDisposed()))];
      const set = new Set(alive), dynamic = (sm.renderList || []).filter(m => !m.isDisposed() && !set.has(m));
      sm.renderList = alive;
      bakeStatic(this);
      sm.renderList = gfx(this.small).bake ? dynamic : [...dynamic, ...alive];
      this.campAssetsReady = true; hostKick();
    });
    staticNoCast(this);
    });
    this.look({ dof: { f: 50, stop: 2.4, d: 9000 }, exposure: 1.05, ssao: .55, bloomT: .96, bloomW: .12, glow: .2, vig: 1.1 });
    this.slots = CAMP_SQUAD_SLOTS;
  }
  setSquad(ids) {
    const key = ids.join(','); if (key === this.key0) return; this.key0 = key;
    for (const o of Object.values(this.units)) o.root.dispose(false, true); this.units = {};
    withCtx({ scene: this.scene, shadows: this.shadows }, () => {
    ids.forEach((id, k) => { const o = makeHuman3(CH[id], { pbr: true }); const [x, z] = this.slots[k] || [0, 0], y = this.heightAt(x, z);
      // Staging only: existing model/rig, with the leader given a modest
      // foreground emphasis and legacy procedural proportions kept in scale.
      const stagingScale = o.root._authored ? (k === 0 ? 1.2 : 1.1) : .9;
      o.root.scaling.scaleInPlace(stagingScale); o.h *= stagingScale;
      o.base = V3(x, y, z); o.face = -x * .065; o.side = 'A'; o.phase = k * 1.7; o.def = CH[id]; o.id = id; this.units[id] = o; if (this.fireShadow) for (const m of o.root.getChildMeshes()) this.fireShadow.addShadowCaster(m, false); });
    });
  }
  tick(now, t) {
    // Daylight has no flickering campfire.
    for (const o of Object.values(this.units)) poseHuman(this, o, now, t, 1);
    // Native scroll already supplies easing/inertia. Do not apply a second
    // low-pass filter: it would make the world lag behind the finger.
    this.railX = this.railTarget();
    this.camera.position.set(this.railX, 2.6, this.fire.z + 7);
    if (!this._tg) this._tg = V3(0, 1.1, .3);
    this._tg.set(this.railX, 1.62, .3); this.camera.setTarget(this._tg); this.camera.fov = .82;
    if (this.flag) this.flag.forEach((fl, i) => { fl.rotation.y = Math.sin(t * 1.3 + i) * .25; });
  }
  railTarget() {
    const rail = Number(this.cv.parentElement?.dataset.lrail ?? 1);
    return (Number.isFinite(rail) ? Math.max(0, Math.min(2, rail)) - 1 : 0) * 7.5;
  }
  post() {
    // keep the HTML squad labels over the 3D heroes (perf step 9: rects measured on rebuild / every 0.5 s, transform instead of left/top, height only on >1 px change)
    const now = performance.now(); let view = this._lv;
    if (!view || !view.isConnected) { view = this._lv = document.querySelector('.lobby'); this._lm = 0; this._lf = null; if (!view) return; }
    if (this._lf && this._lf.length && !this._lf[0].isConnected) this._lm = 0;
    if (this._mw !== this.w || this._mh !== this.h) { this._mw = this.w; this._mh = this.h; this._lm = 0; }
    if (!this._lm || now - this._lm > 500) { const vr = view.getBoundingClientRect(), cr = this.cv.getBoundingClientRect(); this._ldx = cr.left - vr.left; this._ldy = cr.top - vr.top; this._lm = now; this._lf = view.querySelectorAll('.lfig[data-hid]'); this._spots = view.querySelectorAll('.spot[data-wx]'); for (const el of this._spots) el._labelHalf=el.offsetWidth/2; }
    const M = this.scene.getTransformMatrix(), vp = this._vp || (this._vp = new B3.Viewport(0, 0, 1, 1)), T = this._pt || (this._pt = V3()), pa = this._pa || (this._pa = V3()), pb = this._pb || (this._pb = V3());
    vp.width = this.w; vp.height = this.h;
    // Project menu buttons from world-space bases, like the A2 world HUD.
    // Cache offsets on resize/rebuild; transforms are the only per-frame layout writes.
    const markers = this._spots || [];
    for (const el of markers) {
      const xw = Number(el.dataset.wx), zw = Number(el.dataset.wz);
      T.set(xw, this.heightAt(xw, zw) + Number(el.dataset.wy ?? .23), zw);
      B3.Vector3.ProjectToRef(T, B3.Matrix.IdentityReadOnly, M, vp, pa);
      const x = this._ldx + pa.x, y = this._ldy + pa.y;
      if (!el._world) { el._world = true; el.style.left = '0px'; el.style.top = '0px'; el.dataset.projected = '1'; }
      const visible = x > -80 && x < this.w + 80 && y > -60 && y < this.h + 60 && pa.z >= 0 && pa.z <= 1;
      if (el._visible !== visible) { el._visible = visible; el.style.visibility = visible ? 'visible' : 'hidden'; }
      // A caption leaves as a complete phrase. It never clamps into another
      // landmark or shows a clipped half-word at the viewport edge.
      const opacity = Math.max(0,Math.min(1,Math.min(x-el._labelHalf-4,this.w-el._labelHalf-4-x)/16));
      if (Math.abs(opacity-(el._edgeOpacity??-1))>.02) {
        el._edgeOpacity=opacity;el.style.opacity=opacity.toFixed(2);
        el.style.pointerEvents=opacity>.2?'auto':'none';el.tabIndex=opacity>.2?0:-1;
      }
      if (!(Math.abs(x - el._wx) < .25 && Math.abs(y - el._wy) < .25)) {
        el._wx = x; el._wy = y;
        el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%)`;
      }
      const layout = CAMP_LAYOUT[el.dataset.mode], hit = el._modelHit || (el._modelHit = el.querySelector('.camp-model-hit'));
      if (layout && hit && visible) {
        const base = this.heightAt(layout.x, layout.z);
        T.set(layout.x-layout.hitW/2, base+layout.hitH, layout.z);
        B3.Vector3.ProjectToRef(T, B3.Matrix.IdentityReadOnly, M, vp, pa);
        T.set(layout.x+layout.hitW/2, base+.02, layout.z);
        B3.Vector3.ProjectToRef(T, B3.Matrix.IdentityReadOnly, M, vp, pb);
        const hw = Math.max(44,pb.x-pa.x), hh = Math.max(44,pb.y-pa.y);
        const hx = this._ldx+pa.x-x, hy = this._ldy+pa.y-y;
        if (!(Math.abs(hw-el._hitW)<.5 && Math.abs(hh-el._hitH)<.5)) {
          el._hitW=hw;el._hitH=hh;hit.style.width=hw.toFixed(1)+'px';hit.style.height=hh.toFixed(1)+'px';
        }
        if (!(Math.abs(hx-el._hitX)<.25 && Math.abs(hy-el._hitY)<.25)) {
          el._hitX=hx;el._hitY=hy;
          hit.style.transform=`translate3d(${hx.toFixed(1)}px,${hy.toFixed(1)}px,0)`;
        }
      }
    }
    for (const el of this._lf) { const o = this.units[el.dataset.hid]; if (!o) continue; const p = o.root.position;
      B3.Vector3.ProjectToRef(p, B3.Matrix.IdentityReadOnly, M, vp, pa); T.set(p.x, p.y + o.h, p.z); B3.Vector3.ProjectToRef(T, B3.Matrix.IdentityReadOnly, M, vp, pb);
      const x = this._ldx + pa.x, y = this._ldy + pa.y, h = Math.max(20, pa.y - pb.y);
      if (!el._hp) { el._hp = 1; el.style.left = '0px'; el.style.top = '0px'; el._hx = el._hy = el._hh = NaN; el.dataset.projected = '1'; }
      const visible = x > -40 && x < this.w + 40 && y > -20 && y - h < this.h && pa.z >= 0 && pa.z <= 1;
      if (el._visible !== visible) { el._visible = visible; el.style.visibility = visible ? 'visible' : 'hidden'; }
      if (!(Math.abs(x - el._hx) < .25 && Math.abs(y - el._hy) < .25)) { el._hx = x; el._hy = y; el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -100%)`; }
      if (!(Math.abs(h - el._hh) <= 1)) { el._hh = h; el.style.height = h + 'px'; } }
  }
  paused() { return !!(BT && BT.B) || !!document.querySelector('#overlay .detail, #overlay .sqsel'); }
  // шаг 6: лагерь — фоновая сцена, 30 fps (20 в упрощённой графике); флаг перечитывается раз в секунду
  idleMode(now) { if (Math.abs((this.railX || 0) - this.railTarget()) > .001) { this._panActiveAt = now; return 'active'; } if (now - (this._panActiveAt || 0) < 120) return 'active'; if (!(now - this._lowAt < 1000)) { this._low = gfx(this.small).campIdle; this._lowAt = now; } return this._low; }
  slashFX() {} muzzleFX() {} voiceFX() {} castFX() {}
}
const S_FLAG = () => '#4c6b4e';
const cols4 = (arr, c) => arr.push(c.r, c.g, c.b, 1);
let CAMP_STAGE = null;
// Фаза 4: чанк Babylon ещё не загружен → лобби уже интерактивно; если загрузка длится дольше B3_WAIT, запускается
// 2D-лагерь (fallback) с плашкой «Загрузка 3D-лагеря»; по готовности 3D проявляется поверх 2D, 2D-канвас удаляется.
// Хост лобби пересоздаётся при каждой отрисовке — монтируется только тот, что ещё в DOM (без гонок).
const B3_WAIT = 250, B3_FADE = 320;
function mountCampStage(fallback) {
  const host = document.querySelector('.lobby'); if (!host) return false;
  if (!HAS3D) {
    if (!HAS_GL) return false;
    let shown = false;
    const t = setTimeout(() => { if (!host.isConnected || HAS3D) return; shown = true; if (fallback) fallback(); host.classList.add('b3wait'); }, B3_WAIT);
    loadB3().then(ok => {
      clearTimeout(t); host.classList.remove('b3wait');
      if (!host.isConnected) return;
      if (!ok || !campMount(host)) { if (!shown && fallback) fallback(); return; }
      if (!shown) return;
      host.classList.add('b3fade');
      setTimeout(() => { host.classList.remove('b3fade'); const bg = host.querySelector('#lobbybg'); if (bg) bg.remove(); }, B3_FADE);
    });
    return true;
  }
  return campMount(host);
}
function campMount(host) {
  try { if (!CAMP_STAGE || !CAMP_STAGE.alive) CAMP_STAGE = new CampStage(); CAMP_STAGE.setSquad(S.squad.slice(0, 5)); host.classList.add('has3d'); CAMP_STAGE.attach(host, true); return true; } // asleep → wake
  catch (e) { console.warn('camp stage', e); return false; }
}
// phase 3b, step 4: before a battle the lobby and hero stages go to sleep (were disposed on phones by freeStages) —
// scenes, meshes and textures stay; the next mountCampStage / mountHeroStage wakes them
function sleepStages() { try { if (HERO_STAGE) HERO_STAGE.sleep({ light: true }); if (CAMP_STAGE) CAMP_STAGE.sleep({ light: true }); } catch (e) { console.warn('sleep stages', e); } }
// resume paused stages when overlays close
setInterval(() => hostKick(), 400); // phase 3b: one render loop in EngineHost


function set_CAMP_STAGE(v) { return CAMP_STAGE = v; }
export { CampStage, S_FLAG, cols4, CAMP_STAGE, mountCampStage, set_CAMP_STAGE, sleepStages };
