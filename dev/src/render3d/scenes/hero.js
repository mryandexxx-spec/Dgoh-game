// render3d/scenes/hero.js — строки 2427–2503 монолита (src/app.js прохода 1). Сгенерировано tools/modularize.mjs; дальше правится вручную.
import { prog } from '../../logic/progress.js';
import { TIER_COL } from '../../logic/gear.js';
import { Stage3D } from './base-scene.js';
import { gfx } from '../quality.js';
import { ENV_HDR } from '../../assets/env-hdr.js';
import { poseHuman } from '../characters/pose-generic.js';
import { makeHuman3 } from '../characters/procedural.js';
import { MB, bBox, bCyl, bPlane, glowTex, glowCanvas, groundCanvas, dynTex } from '../geometry.js';
import { V3, basic3, col3, mat3, mk } from '../materials.js';
import { CTX, withCtx } from '../ctx.js';
import { B3, HAS3D, HAS_GL, loadB3 } from '../base.js';
import { CH } from '../../data/chars.js';
import { assetUrl } from '../../assets/models.js';
import { buildEnv } from '../env/build-env.js';

// UI-10: presentation only. The primary visual faction is independent of
// combat synergies; explicit overrides document multi-faction characters.
const HERO_THEMES = Object.freeze({
  frem: { sky:'#846347', podium:'#80664d', top:'#ac8a63', hemi:'#e2c3a0', ground:'#443124', key:'#ffe2b8', rim:'#b8e5ff', fill:'#ffc58a', halo:'#bd9062' },
  hark: { sky:'#42464b', podium:'#31353a', top:'#686c71', hemi:'#d4d8e1', ground:'#20232a', key:'#f0f2f6', rim:'#bacce3', fill:'#f2a7a0', halo:'#7c828b' },
  atr:  { sky:'#526963', podium:'#414f49', top:'#75867b', hemi:'#c9dace', ground:'#253b35', key:'#e5f1eb', rim:'#b1dddc', fill:'#d6deab', halo:'#789c88' },
  cor:  { sky:'#645149', podium:'#463238', top:'#9d805a', hemi:'#e4cbae', ground:'#3a2635', key:'#ffe6c5', rim:'#e3c6ed', fill:'#f4c477', halo:'#b99567' },
  bg:   { sky:'#585060', podium:'#3f394a', top:'#777185', hemi:'#d9d1e3', ground:'#2e253a', key:'#f4eafa', rim:'#c5c4f0', fill:'#d5b9e9', halo:'#9585a9' },
  mach: { sky:'#36565c', podium:'#263b42', top:'#537982', hemi:'#b7d5df', ground:'#142c38', key:'#e3f8ff', rim:'#8ee8ef', fill:'#b9dce7', halo:'#5998a3' },
});
function heroThemeKey(def) {
  if (def?.id === 'muaddib') return 'frem';
  if (def?.id === 'jessica') return 'atr';
  if (def?.id === 'baron_legend') return 'hark';
  return (def?.f || []).find(f => Object.hasOwn(HERO_THEMES, f)) || 'frem';
}
// GFX-03/FIX: every published character and staged legend uses the shared showcase.
// Keep the historical exported name for existing UI/QA consumers.
function heroShowcasePilot(id) { return !!CH[id] || id === 'baron_legend'; }
function heroMotionPilot(id) { return id === 'duncan' || id === 'muaddib'; }
// Physical floor/edge material and geometry, independent of UI layout.
const HERO_WORLDS = Object.freeze({
  atr:  { floor:'#596361', rough:.78, metal:0, edge:'#343f3e', edgeRough:.86, edgeMetal:0, atlas:'tile', trim:'rail' },
  hark: { floor:'#4a4d52', rough:.48, metal:.55, edge:'#282c30', edgeRough:.62, edgeMetal:.35, atlas:'tile', trim:'rail' },
  frem: { floor:'#a27a50', rough:.90, metal:0, edge:'#775333', edgeRough:.86, edgeMetal:0, atlas:'sand', trim:'none' },
  cor:  { floor:'#716459', rough:.42, metal:0, edge:'#9e8053', edgeRough:.55, edgeMetal:.65, atlas:'tile', trim:'inlay' },
  bg:   { floor:'#514b59', rough:.82, metal:0, edge:'#38333f', edgeRough:.86, edgeMetal:0, atlas:'rock', trim:'none' },
  mach: { floor:'#3e5961', rough:.55, metal:.60, edge:'#274047', edgeRough:.50, edgeMetal:.70, atlas:'tile', trim:'inlay' },
});
function heroThemeUrl(key) { return assetUrl('img/hero-factions/' + key + '.webp'); }

// ---------- hero showcase (character window) ----------
class HeroStage extends Stage3D {
  look(options = {}) {
    super.look(options);
    // Showcase only: keep ACES highlights but lift dark clothing and backdrop.
    // Reapply after light-sleep recreates the pipeline; no new render passes.
    this.pipe.imageProcessing.contrast = 1.06;
    this.applyPilotLook();
    // The background sphere and radial backdrop are already self-lit/soft.
    // Rendering them into GlowLayer adds
    // its light over the opaque hero on MED/LOW, where glowOnly deliberately
    // omits non-emissive character meshes (and thus their depth occlusion).
    // Keep the backdrop in the normal scene, out of the extra glow pass.
    // Apply on every look(), including pipeline recreation after light sleep.
    if (this.glow) {
      if (this.bg) this.glow.addExcludedMesh(this.bg);
      if (this.halo) this.glow.addExcludedMesh(this.halo);
      if (this.backdrop) this.glow.addExcludedMesh(this.backdrop);
      // The podium is self-lit in the depth-tested main pass, not composited over the character.
      if (this.ring) this.glow.addExcludedMesh(this.ring);
    }
  }
  constructor() {
    super({ cls: 'stage3d hero3d', alpha: false, kind: 'hero' });
    const S = this.scene; let tx; withCtx({ scene: S, shadows: null }, () => { S._maxL = 5; // hemi + key + 2 rims + aura
    S.clearColor = new B3.Color4(.39, .33, .27, 1); S.ambientColor = B3.Color3.Black();
    // Neutral fallback sphere and reflection probe remain available while an
    // art plate loads. The plate is excluded from the glow pass.
    // backdrop: soft radial gradient sphere + floor podium
    const bg = MB().CreateSphere('bg', { diameter: 60, segments: 16, sideOrientation: B3.Mesh.BACKSIDE }, S); bg.material = basic3('#796958', { fog: false }); bg.isPickable = false; this.bg = bg;
    // StandardMaterial adds emissiveTexture RGB to the emissive tint, turning
    // the white radial sprite into a glaring white backdrop. Diffuse texture
    // modulates the existing warm emissive tint instead.
    const halo = mk(bPlane(7, 7), null, 0, 1.4, -3, false); const hm = basic3('#c9a477', { fog: false, add: true }); const htx = glowTex(); hm.diffuseTexture = htx; hm.opacityTexture = htx; hm.alpha = .20; hm.disableDepthWrite = true; halo.material = hm; this.halo = halo;
    // A single camera-facing art plate, shared by all six themes. No extra
    // engine, render target, light or post-processing pass on any gfx level.
    const plate = this.backdrop = mk(bPlane(1, 1), basic3('#000000', { fog:false, double:true }), 0, 1.4, -4, false);
    plate.billboardMode = B3.Mesh.BILLBOARDMODE_ALL; plate.receiveShadows = false; plate.setEnabled(false);
    const hemi = this.hemi = new B3.HemisphericLight('h', V3(0, 1, 0), S); hemi.intensity = .55; hemi.diffuse = col3('#c8b090'); hemi.groundColor = col3('#2a1a10'); hemi.specular = B3.Color3.Black();
    const key = this.key = new B3.DirectionalLight('key', V3(-.5, -.8, -.6), S); key.position = V3(4, 7, 6); key.intensity = 1.7; key.diffuse = col3('#ffe2b8');
    key.autoUpdateExtends = false; key.orthoLeft = -2; key.orthoRight = 2; key.orthoTop = 3; key.orthoBottom = -1; key.shadowMinZ = .5; key.shadowMaxZ = 20;
    const rim = this.rim = new B3.SpotLight('rim', V3(-2.5, 3.2, -2.5), V3(.6, -.5, .6), Math.PI / 3, 2, S); rim.intensity = 1.6; rim.diffuse = col3('#8fc0ff');
    const rim2 = this.rim2 = new B3.SpotLight('rim2', V3(2.6, 2.6, -2.2), V3(-.6, -.4, .6), Math.PI / 3, 2, S); rim2.intensity = 1.1; rim2.diffuse = col3('#ffa860');
    CTX.shadows = this.shadows = new B3.ShadowGenerator(gfx(this.small).heroShadow, key, undefined, undefined, true); CTX.shadows.bias = .0006; CTX.shadows.normalBias = .01; CTX.shadows.darkness = .2;
    CTX.shadows.usePercentageCloserFiltering = this.engine.webGLVersion >= 2; // perf step 5: PCF instead of PCSS (contact hardening)
    CTX.shadows.filteringQuality = gfx(this.small).shadowQ === 'low' ? B3.ShadowGenerator.QUALITY_LOW : B3.ShadowGenerator.QUALITY_MEDIUM;
    // podium: sand-stone disc with glowing tier ring
    const stone = this.podiumStone = mat3('#79604b', { roughness: .8 }), top = this.podiumTop = mat3('#a08261', { roughness: .65 });
    const podiumBase = mk(bCyl(1.05, 1.15, .22, 48), stone, 0, -.11, 0, false); const podiumTop = mk(bCyl(.98, .98, .02, 48), top, 0, -.01, 0, false); podiumTop.receiveShadows = true;
    this.ring = mk(MB().CreateTorus('ring', { diameter: 2.04, thickness: .018, tessellation: 64 }, S), basic3('#e8913f'), 0, -.006, 0, false);
    this.podiumMeshes = [podiumBase, podiumTop, this.ring];
    // The plate already supplies the monolithic architecture. Two physical
    // meshes supply the contact plane and low rear edge; avoid duplicate
    // untextured columns across the painted silhouette.
    this.terrace = withCtx({ pbr:true, shadows:null }, () => {
      const slate = mat3('#596361', { roughness:.78, noSheen:true });
      const stone = mat3('#343f3e', { roughness:.86, noSheen:true });
      // One scene-owned 256² tile atlas; keep fine seams at phone scale.
      const tileCanvas = groundCanvas('tile');
      const tiles = dynTex(groundCanvas('tile'), 2, false);
      this.floorAtlas = tiles;
      this.floorCanvases = new Map([['tile', tileCanvas]]);
      this.floorAtlasKind = 'tile';
      slate.albedoTexture = tiles;
      const floor = mk(bBox(8.4,.12,5.8), slate, 0,-.06,.85,false);
      const rail = mk(bBox(8.4,.22,.28), stone, 0,.11,-2.04,false);
      return [floor,rail];
    });
    this.terrace.forEach(m => m.setEnabled(false));
    // Legacy geometry is retained disabled in this migration for stable scene ownership.
    this.podiumMeshes.forEach(m => m.setEnabled(false));
    tx = glowTex();
    const dust = this.motes = new B3.ParticleSystem('motes', 160, S); dust.particleTexture = tx; dust.emitter = V3(0, 0, 0); dust.minEmitBox = V3(-1.6, 0, -1.2); dust.maxEmitBox = V3(1.6, 2.6, 1); dust.direction1 = V3(-.05, .05, -.05); dust.direction2 = V3(.05, .15, .05);
    dust.minLifeTime = 4; dust.maxLifeTime = 8; dust.minSize = .01; dust.maxSize = .03; dust.color1 = new B3.Color4(1, .85, .6, .7); dust.color2 = new B3.Color4(1, .7, .4, .5); dust.colorDead = new B3.Color4(1, .6, .3, 0); dust.emitRate = 20; dust.blendMode = B3.ParticleSystem.BLENDMODE_ADD; dust.preWarmCycles = 100; dust.start();
    const burst = this.burst = new B3.ParticleSystem('burst', 500, S); burst.particleTexture = tx; burst.emitter = V3(0, .1, 0); burst.minEmitBox = V3(-.6, 0, -.6); burst.maxEmitBox = V3(.6, .1, .6); burst.direction1 = V3(-.4, 2, -.4); burst.direction2 = V3(.4, 4, .4); burst.gravity = V3(0, -1.5, 0);
    burst.minLifeTime = .8; burst.maxLifeTime = 1.8; burst.minSize = .02; burst.maxSize = .06; burst.color1 = new B3.Color4(1, .85, .45, 1); burst.color2 = new B3.Color4(1, .65, .25, 1); burst.colorDead = new B3.Color4(1, .4, .1, 0); burst.blendMode = B3.ParticleSystem.BLENDMODE_ADD; burst.emitRate = 0; burst.manualEmitCount = 0; burst.start();
    const rp = new B3.ReflectionProbe('rp', gfx(this.small).probe.hero, S); rp.renderList.push(bg); rp.refreshRate = B3.RenderTargetTexture.REFRESHRATE_RENDER_ONCE; S.environmentTexture = rp.cubeTexture;
    if (ENV_HDR) try { const env = new B3.CubeTexture(ENV_HDR, S, null, false, null, () => { S.environmentTexture = env; S.environmentIntensity = .85; }, () => {}, undefined, true, '.env'); } catch (e) {}   // фаза 5, шаг 6: prefiltered .env (мипы + SH готовы, без префильтрации на устройстве); при ошибке — пробник rp, как раньше
    });
    // The matte artwork already contains depth and shadow. DoF/SSAO on HIGH
    // unnecessarily obscure this self-lit plate; use the same legible display
    // on all profiles without changing the arena/camp pipeline or adding passes.
    this.look({ exposure: 1.18, vig: .75, ssao: 0, bloomW: .35, bloomT: .85 });
    this.yaw = 0; this.yawV = 0; this.drag = null; this.auto = true; this.showcase = true;
    this.motionPreference = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
    this.motionElapsed = 0; this.motionLast = null;
    const dp = this.dustP = new B3.ParticleSystem('dust', 260, S); dp.particleTexture = tx; dp.emitter = V3(0, 1.2, 0); dp.minEmitBox = V3(-.08, -.05, -.05); dp.maxEmitBox = V3(.08, .05, .05);
    dp.direction1 = V3(-.4, .2, -.3); dp.direction2 = V3(.4, .7, .5); dp.gravity = V3(0, -.6, 0); dp.minLifeTime = .7; dp.maxLifeTime = 1.6; dp.minSize = .02; dp.maxSize = .07; dp.minEmitPower = .2; dp.maxEmitPower = .6;
    dp.color1 = new B3.Color4(.78, .64, .46, .7); dp.color2 = new B3.Color4(.6, .48, .34, .55); dp.colorDead = new B3.Color4(.5, .4, .3, 0); dp.blendMode = B3.ParticleSystem.BLENDMODE_STANDARD; dp.emitRate = 0; dp.manualEmitCount = 0; dp.start();
    const cv = this.cv;
    cv.addEventListener('pointerdown', e => { if (!this.isCur()) return; if (this.pilot) this.cancelCinematic(); this.drag = { x: e.clientX, y0: this.yaw }; this.auto = false; cv.setPointerCapture && cv.setPointerCapture(e.pointerId); });
    cv.addEventListener('pointermove', e => { if (!this.drag || !this.isCur()) return; const nx = this.yaw; this.yaw = this.drag.y0 + (e.clientX - this.drag.x) * .012; this.yawV = (this.yaw - nx) * 60; });
    const up = () => { if (this.drag) { this.drag = null; this.resumeT = performance.now() + 3000; } }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  }
  // The distant matte plate already provides atmospheric depth. The current
  // showcase look omits DoF entirely; retain safe handling of explicit look
  // options and pipeline recreation without changing other scenes.
  applyPilotLook() {
    if (!this.pipe) return;
    const Q = gfx(this.small);
    const dof = !!this._look?.dof && (Q.dof === true || Q.dof === 'hero');
    const enabled = dof && !(this.pilot && this.small && Q.level === 'med');
    if (this.pipe.depthOfFieldEnabled !== enabled) this.pipe.depthOfFieldEnabled = enabled;
  }
  attach(host, first) {
    if (!host) return;
    const Q = gfx(this.small);
    // Apply the pilot multiplier after clamping the device DPR. The normal
    // EngineHost mount restores the unscaled DPR for other heroes/scenes.
    const reference = this.def?.id === 'duncan' || this.def?.id === 'baron';
    const dpr = this.pilot
      ? Math.min(window.devicePixelRatio || 1, Q.dpr.hero) * (reference ? Q.heroPilotScale : Q.heroShowcaseScale)
      : Q.dpr.hero;
    this.wake(host, { cls: this.cls, dpr, first });
  }
  setTheme(def) {
    const k = heroThemeKey(def), t = HERO_THEMES[k];
    if (this.themeKey === k) return;
    this.themeKey = k;
    this.bg.material.emissiveColor.copyFrom(col3(t.sky));
    this.halo.material.emissiveColor.copyFrom(col3(t.halo));
    this.hemi.diffuse.copyFrom(col3(t.hemi)); this.hemi.groundColor.copyFrom(B3.Color3.Lerp(col3(t.ground), col3(t.hemi), .18));
    this.key.diffuse.copyFrom(col3(t.key)); this.rim.diffuse.copyFrom(col3(t.rim));
    for (const [m, c] of [[this.podiumStone,t.podium],[this.podiumTop,t.top]]) {
      if (m.albedoColor) m.albedoColor.copyFrom(col3(c).toLinearSpace());
      else m.diffuseColor.copyFrom(col3(c));
    }
    const tint = col3(t.fill);
    this.motes.color1.set(tint.r,tint.g,tint.b,.65);
    this.motes.color2.set(tint.r*.75,tint.g*.75,tint.b*.75,.45);
    this.motes.colorDead.set(tint.r,tint.g,tint.b,0);
    // Only the current plate owns a live texture. Late load callbacks must
    // never paint a previous faction after rapid navigation or disposal.
    this.backdrop.setEnabled(false); this.halo.setEnabled(true);
    const material = this.backdrop.material;
    const old = this.backdropTexture; this.backdropTexture = null;
    material.emissiveTexture = null; if (old) old.dispose();
    const url = heroThemeUrl(k); if (!url) return;
    let tex;
    const ready = () => {
      if (!this.alive || this.backdropTexture !== tex || this.themeKey !== k) return;
      this.backdrop.setEnabled(true); this.halo.setEnabled(false);
    };
    const fail = () => {
      if (!this.alive || this.backdropTexture !== tex) return;
      this.backdropTexture = null; material.emissiveTexture = null;
      this.backdrop.setEnabled(false); this.halo.setEnabled(true); tex.dispose();
    };
    tex = new B3.Texture(url, this.scene, false, true, B3.Texture.TRILINEAR_SAMPLINGMODE, ready, fail);
    tex.wrapU = tex.wrapV = B3.Texture.CLAMP_ADDRESSMODE;
    this.backdropTexture = tex; material.emissiveTexture = tex;
    if (tex.isReady()) ready();
  }
  // пакет 5: модели героев — пул (текущая + соседи ‹ ›). Смена — включение готовой модели; соседи строятся и прогреваются
  // в покое (шейдеры, тени, глубина компилируются заранее); остальное освобождается целиком.
  buildHero(def) {
    const S = this.scene, m0 = new Set(S.materials), k0 = new Set(S.skeletons), t0 = new Set(S.textures);
    const o = makeHuman3(def, { scene: S, shadows: this.shadows, pbr: true });
    o.own = { mats: S.materials.filter(m => !m0.has(m)), sks: S.skeletons.filter(x => !k0.has(x)), tex: S.textures.filter(x => !t0.has(x) && x !== S.environmentBRDFTexture && x !== S.environmentTexture) };
    o.base = V3(0, 0, 0); o.face = 0; o.side = 'A'; o.phase = 0; o.def = def; return o;
  }
  dropHero(o) {
    const S = this.scene; try { o.root.dispose(false, true); } catch (e) {}
    for (const m of o.own.mats) if (S.materials.includes(m)) m.dispose(false, true);
    for (const x of o.own.sks) if (S.skeletons.includes(x)) x.dispose();
    for (const x of o.own.tex) if (S.textures.includes(x)) x.dispose();
  }
  setWorld(key) {
    if (this.worldKey === key) return;
    const w = HERO_WORLDS[key] || HERO_WORLDS.frem;
    const [floor, edge] = this.terrace;
    floor.material.albedoColor.copyFrom(col3(w.floor).toLinearSpace());
    floor.material.metallic = w.metal; floor.material.roughness = w.rough;
    edge.material.albedoColor.copyFrom(col3(w.edge).toLinearSpace());
    edge.material.metallic = w.edgeMetal; edge.material.roughness = w.edgeRough;
    // One mutable GPU atlas; at most three small CPU source canvases per scene.
    // Never replace the material or texture on navigation, including same-world heroes.
    if (this.floorAtlasKind !== w.atlas) {
      let source = this.floorCanvases.get(w.atlas);
      if (!source) { source = groundCanvas(w.atlas); this.floorCanvases.set(w.atlas, source); }
      this.floorAtlas.getContext().drawImage(source, 0, 0);
      this.floorAtlas.update(true);
      this.floorAtlasKind = w.atlas;
    }
    floor.receiveShadows = true;
    floor.setEnabled(true);
    const inlay = w.trim === 'inlay';
    edge.scaling.set(1, inlay ? .05 : 1, inlay ? .23 : 1);
    edge.position.set(0, inlay ? .003 : .11, inlay ? -1.45 : -2.04);
    edge.setEnabled(w.trim !== 'none');
    this.motes.emitRate = 0;
    this.worldKey = key;
  }
  setHero(def, prog0, near) {
    this.pool = this.pool || new Map(); this.want = (near || []).filter(d => d && d !== def);
    this.setTheme(def);
    const pilot = heroShowcasePilot(def.id);
    if (this.pilot !== pilot) {
      this.pilot = pilot;
      this.applyPilotLook();
    }
    this.setWorld(this.themeKey);
    if (this.def !== def || !this.o) {
      if (this.pilot) this.cancelCinematic();
      this.restoreMotionHead();
      if (this.o) this.o.root.setEnabled(false);
      let o = this.pool.get(def.id); if (!o) { o = this.buildHero(def); this.pool.set(def.id, o); }
      this.warmEnd(o); o.root.setEnabled(true); this.o = o; this.def = def;
      this.motionHero = o.root._clipRest && (def.id === 'duncan' && o.root._clips?.Long_Breathe_and_Look_Around || def.id === 'muaddib' && o.root._clips?.Idle_11) ? def.id : null;
      this.motionElapsed = 0; this.motionLast = null; this.motionSettled = null; this.settledCameraActor = null;
      this.yaw = ['leto', 'jessica', 'paul'].includes(def.id) && o.root._clipRest ? 0 : this.motionHero === 'muaddib' ? .22 : def.id === 'duncan' && o.root._clipRest ? 0 : -.35;
      this.auto = !this.motionHero && !(['leto', 'jessica', 'paul'].includes(def.id) && o.root._clipRest); this.intro = performance.now();
      this.drag = null; this.yawV = 0; this.resumeT = 0; this.flashT = 0;
    }
    const keep = new Set([def.id, ...this.want.map(d => d.id)]);
    for (const [id, o] of this.pool) if (!keep.has(id)) { this.dropHero(o); this.pool.delete(id); }
    const tc = col3(TIER_COL[(prog0 || {}).gear || 1] || '#e8913f'); this.ring.material.emissiveColor = tc.scale(.65);
    this.rim.diffuse.copyFrom(col3(HERO_THEMES[this.themeKey].rim));
    // Meshy's textured armor is dark on its +Z (front) side. Reuse the
    // existing amber rim as a portrait fill for this one authored hero,
    // rather than raising the global key/hemi or adding a fifth GPU light.
    // Restore the original rim when navigating to any other hero in the pool.
    // Reduce additive backdrop haze only for Duncan. The single dark
    // textured armor mesh otherwise blends into the warm radial halo and
    // loses material contrast even with correctly oriented UVs.
    if (this.halo?.material) this.halo.material.alpha =
      def.id === 'duncan' && this.o?.root._clipRest ? .045 : .20;
    if (def.id === 'duncan' && this.o?.root._clipRest) {
      this.rim2.position.set(2.5, 3.0, 3.0);
      this.rim2.direction.set(-.55, -.46, -.70);
      this.rim2.diffuse.set(.96, .98, 1);
      this.rim2.intensity = 3.4;
    } else if (this.themeKey === 'hark') {
      // Hard silver key + restrained red edge; no extra light or glow.
      this.rim2.position.set(2.6, 2.6, -2.2);
      this.rim2.direction.set(-.6, -.4, .6);
      this.rim2.diffuse.copyFrom(col3('#c48079'));
      this.rim2.intensity = .85;
    } else {
      // Reuse the fourth light as front fill for all non-Harkonnen heroes,
      // including Muad'Dib: the previous rear-only fill hid the dark stillsuit.
      // Keep the remaining rim, faction tint and Duncan's dedicated profile.
      this.rim2.position.set(2.5, 3.0, 3.0);
      this.rim2.direction.set(-.55, -.46, -.70);
      this.rim2.diffuse.copyFrom(col3(HERO_THEMES[this.themeKey].fill));
      this.rim2.intensity = this.themeKey === 'bg' ? 1.65 : 2.0;
    }
  }
  quiet(now) { return !(this.drag || Math.abs(this.yawV) > .02 || now - (this.intro || 0) < (this.pilot ? 300 : 1400) || (this.flashT && now - this.flashT < 1900) || this.cinematic); }
  // прогрев соседа: два кадра на месте героя в масштабе 0,001 (тот же свет и тени → те же шейдеры, на экране не видно), затем выключить
  prefetch(now) {
    if (this.warm) { if (--this.warm.n <= 0) this.warmEnd(this.warm.o); return; }
    if (!this.want || !this.quiet(now) || now - (this.pfT || 0) < 300) return;
    const d = this.want.find(x => !this.pool.has(x.id)); if (!d) return;
    this.pfT = now; const o = this.buildHero(d); this.pool.set(d.id, o);
    o.sc0 = o.root.scaling.clone(); o.root.scaling.scaleInPlace(.001); o.root.getChildMeshes().forEach(m => { m.alwaysSelectAsActiveMesh = true; }); o.root.setEnabled(true); this.warm = { o, n: 2 };
  }
  warmEnd(o) { if (!this.warm || this.warm.o !== o) return; o.root.setEnabled(false); o.root.scaling.copyFrom(o.sc0); o.root.getChildMeshes().forEach(m => { m.alwaysSelectAsActiveMesh = false; }); this.warm = null; }
  pfIdle() { return !this.warm && !(this.want || []).some(x => !this.pool.has(x.id)); }
  // пакет 6: под полноэкранной «Другой памятью» фигура не видна — кадр не рисуем (режим paused)
  paused() { return HERO_HOLD || (super.paused() && !this._el?.closest('.lg-unlock')); }
  // пакет 5: в покое — профильная частота (MED idle 30, LOW idle 20); active — интро, вспышка, вращение пальцем и его инерция
  idleMode(now) { return this.quiet(now) && !this.warm ? gfx(this.small).heroIdle : 'active'; }
  cancelCinematic() {
    this.cinematic = null; this.intro = 0;
  }
  cinematicAllowed() { return !!(this.pilot && gfx(this.small).heroCharacterMotion && !this.motionPreference?.matches && !this.drag && !HERO_HOLD && this.awake && this.isCur()); }
  playCinematic(kind) {
    if (!this.cinematicAllowed() || !['up','star','relic'].includes(kind) || document.hidden || document.querySelector('#overlay2 .sheet, #celeb, #lvlup')) return false;
    this.intro = 0;
    this.cinematic = { kind, elapsed: 0, last: performance.now() };
    return true;
  }
  cinematicPulse(now) {
    const c = this.cinematic;
    if (!c) return 0;
    const dt = now - c.last;
    if (!this.cinematicAllowed() || dt < 0 || dt > 250 || document.hidden || document.querySelector('#overlay2 .sheet, #celeb, #lvlup')) { this.cancelCinematic(); return 0; }
    c.last = now; c.elapsed += dt;
    const duration = c.kind === 'up' ? 220 : c.kind === 'star' ? 420 : 600;
    if (c.elapsed >= duration) { this.cinematic = null; return 0; }
    return Math.sin(Math.PI * c.elapsed / duration) ** 2 * (c.kind === 'up' ? .24 : c.kind === 'star' ? .48 : .62);
  }
  celebrate(kind) { const b = this.burst; b.manualEmitCount = kind === 'star' ? 420 : 220; this.flashT = performance.now(); this.flashKind = kind; }
  restoreMotionHead() {
    const head = this.motionHead;
    if (head?.rotationQuaternion && this.motionHeadRaw) head.rotationQuaternion.copyFrom(this.motionHeadRaw);
    this.motionHead = null;
  }
  onSleep(options) { if (this.pilot) this.cancelCinematic(); this.motionLast = null; this.motionSettled = null; this.restoreMotionHead(); super.onSleep(options); }
  onWake() { this.settledCameraActor = null; if (this.pilot) { this.cinematic = null; this.intro = performance.now(); } this.motionLast = null; this.motionSettled = null; super.onWake(); }
  tick(now, t) {
    const o = this.o; if (!o) return; this.prefetch(now);
    const motion = this.motionHero, reduced = !!this.motionPreference?.matches;
    const cinematicMotion = this.pilot && !reduced && gfx(this.small).heroCharacterMotion;
    const fullMotion = motion && cinematicMotion;
    const settled = motion && !fullMotion && !o.act && !o.dead && !o.hitT && !o.rise;
    const reusePose = settled && this.motionSettled === o && o.root._lastClip === (motion === 'duncan' ? 'Long_Breathe_and_Look_Around' : 'Idle_11');
    const pulse = this.cinematic ? this.cinematicPulse(now) : 0;
    let sample = cinematicMotion ? t : 0;
    if (motion) {
      const dt = this.motionLast === null ? 0 : now - this.motionLast;
      this.motionLast = now;
      // Freeze across sleep/hold, drag and long suspension; no catch-up.
      if (fullMotion && !this.drag && dt >= 0 && dt <= 1000) this.motionElapsed += dt / 1000;
      sample = fullMotion ? this.motionElapsed * (motion === 'muaddib' ? .68 : 1) : 0;
    }
    if (cinematicMotion && this.auto && !this.drag && (!this.resumeT || now > this.resumeT)) this.yaw += Math.sin(t * .35) * .0025;
    if (!this.drag) {
      if (reduced) this.yawV = 0;
      else { this.yaw += this.yawV / 60; this.yawV *= .92; }
    }
    // Static LOW/reduced pose: do not resample the entire skeleton every frame.
    // Invalidate on actor/profile/lifecycle change; yaw and camera still update.
    if (!reusePose) {
      this.restoreMotionHead();
      // Per-call override; never mutate the shared model map.
      this.motionClip = motion === 'duncan' ? 'Long_Breathe_and_Look_Around' : null;
      try { poseHuman(this, o, now, sample, 1); } finally { this.motionClip = null; }
      // Meshy's relaxed Idle_11 nods the head toward the floor. A small
      // additive head lift makes the original face texture visible at 667px
      // without modifying the source clip, combat poses or other heroes.
      // poseModelClip restores the source quaternion each tick, so this does
      // not accumulate across frames.
      if (o.def?.id === 'duncan' && o.root._clipRest && o.head?.rotationQuaternion) {
        const lift = this._duncanHeadLift ||
          (this._duncanHeadLift = B3.Quaternion.RotationAxis(B3.Axis.X, -.24));
        o.head.rotationQuaternion.multiplyInPlace(lift);
        if (pulse) {
          const accent = this.motionAccent || (this.motionAccent = B3.Quaternion.Identity());
          accent.copyFromFloats(-Math.sin(pulse * .15), 0, 0, Math.cos(pulse * .15));
          o.head.rotationQuaternion.multiplyInPlace(accent);
        }
      }
      if (motion === 'muaddib' && o.head?.rotationQuaternion) {
        const head = this.motionHead = o.head, rotation = head.rotationQuaternion;
        const raw = this.motionHeadRaw || (this.motionHeadRaw = B3.Quaternion.Identity());
        raw.copyFrom(rotation);
        rotation.multiplyInPlace(this.motionLift || (this.motionLift = B3.Quaternion.RotationAxis(B3.Axis.X, -.17)));
        if (pulse) {
          const accent = this.motionAccent || (this.motionAccent = B3.Quaternion.Identity());
          accent.copyFromFloats(-Math.sin(pulse * .21), 0, 0, Math.cos(pulse * .21));
          rotation.multiplyInPlace(accent);
        }
        const duration = o.root._clips.Idle_11.duration, phase = this.motionElapsed % 16;
        if (fullMotion && phase < duration) {
          const angle = .23 * Math.sin(Math.PI * phase / duration) ** 2;
          const gaze = this.motionGaze || (this.motionGaze = B3.Quaternion.Identity());
          gaze.copyFromFloats(0, Math.sin(angle / 2), 0, Math.cos(angle / 2));
          rotation.multiplyInPlace(gaze);
        }
      }
      this.motionSettled = settled ? o : null;
    }
    // The Meshy Idle_11 face is in the stage's native forward orientation.
    // Do not apply the COMBAT-specific yaw correction here; the shader's
    // fixed UV orientation now shows the actual face/armor in this view.
    o.root.rotation.y = this.yaw;
    if (this.pilot && this.intro && (!cinematicMotion || this.drag || document.hidden || now - this.intro > 500 || document.querySelector('#overlay2 .sheet, #celeb, #lvlup'))) this.intro = 0;
    // The settled pilot camera and plate do not move with manual actor yaw.
    // Skip identical transforms only after a complete settled frame; invalidate
    // on actor, viewport, pipeline wake or a new entrance.
    const fixedCamera = !!(this.pilot && !this.intro);
    const cameraReady = fixedCamera && this.settledCameraActor === o && this.settledCameraW === this.w && this.settledCameraH === this.h && this.settledCameraPipe === this.pipe;
    if (!cameraReady) {
    const entrance = motion === 'muaddib' ? 300 : 260;
    const H = o.h, ik = !reduced && this.intro ? Math.min(1, Math.max(0, (now - this.intro) / entrance)) : 1, e = 1 - (1 - ik) ** 3;
    const push = .045, lift = .04;
    const asp = (this.w || 1) / (this.h || 1),
      // The single-piece Meshy skin is visibly slimmer in the portrait than
      // the other authored heroes. Only Duncan gets a small camera push-in.
      portraitScale = o.def?.id === 'duncan' && o.root._clipRest ? .77 : o.def?.id === 'baron' && o.root._authored ? .86 : o.def?.id === 'muaddib' ? 1 : this.themeKey === 'mach' ? .95 : .86,
      dist = (H * 1.35 + .6) / Math.min(1, asp * 1.9) * 1.14 * portraitScale;   // пакет 5: холст шире — запас под подиум
    this.camera.position.set(Math.sin(.25) * dist * (1 + push * (1 - e)), H * .62 + lift * (1 - e), Math.cos(.25) * dist * (1 + push * (1 - e))); this.camera.setTarget((this._tg || (this._tg = V3())).set(0, H * (o.def?.id === 'duncan' && o.root._clipRest ? .44 : o.def?.id === 'muaddib' ? .52 : .50), 0)); this.camera.fov = .75;
    // Fit the square plate to the larger frustum dimension (cover, not
    // stretch). Existing camera/character composition and safe areas stay.
    // Reuse vectors/scalars; no new allocations or DOM reads per frame.
    const cp = this.camera.position, target = this._tg;
    const dx = cp.x-target.x, dy = cp.y-target.y, dz = cp.z-target.z;
    const len = Math.hypot(dx,dy,dz), depth = 4;
    this.backdrop.position.set(target.x-dx*depth/len,target.y-dy*depth/len,target.z-dz*depth/len);
    const cover = 2*(len+depth)*Math.tan(this.camera.fov/2)*Math.max(1,asp)*1.035;
    this.backdrop.scaling.set(cover,cover,1);
    if (this.pipe.depthOfFieldEnabled) this.pipe.depthOfField.focusDistance = dist * 1000;
    this.settledCameraActor = fixedCamera ? o : null; this.settledCameraW = this.w; this.settledCameraH = this.h; this.settledCameraPipe = this.pipe;
    }
    const fk = this.pilot ? 0 : this.flashT ? Math.max(0, 1 - (now - this.flashT) / 900) : 0;
    this.key.intensity = (this.themeKey === 'hark' ? 1.9 : o.def?.id === 'muaddib' ? 1.7 : 1.65) + fk * 2 + pulse; this.ring.scaling.setAll(1); if (this.glow) this.glow.intensity = .6 + fk;
  }
  slashFX() {} muzzleFX() {} voiceFX() {} castFX() {}
  dustFX(o, where) { const H = o.h, r = o.root.rotation.y, off = where === 'shoulder' ? V3(.28, H * .74, .05) : where === 'cape' ? V3(-.1, H * .5, -.3) : V3(-.05, H * .66, .14); const c = Math.cos(r), s = Math.sin(r); this.dustP.emitter = V3(off.x * c + off.z * s, off.y, -off.x * s + off.z * c); this.dustP.manualEmitCount = where === 'cape' ? 140 : 40; }
}
let HERO_STAGE = null, HERO_SNAP = null, HERO_HOLD = false;
function heroHold(on) { const next = !!on; if (next !== HERO_HOLD && HERO_STAGE) { HERO_STAGE.motionLast = null; if (next && HERO_STAGE.pilot) HERO_STAGE.cancelCinematic(); } HERO_HOLD = next; }
function heroFeedback(id, kind) { return !!(heroShowcasePilot(id) && HERO_STAGE?.def?.id === id && HERO_STAGE.playCinematic(kind)); }
function mountHeroStage(id, near, staged = null, externalHost = null) {
  const host = externalHost || document.querySelector('#overlay .hcfig'); if (!host) return;
  if (!HAS3D) { if (HAS_GL) loadB3().then(ok => { if (ok && host.isConnected && (externalHost ? (host.closest('.lg-unlock')||!document.querySelector('#overlay .hc,#overlay .battle,#overlay #sq-art')) : host.closest('.hc')?.dataset.cid === id)) mountHeroStage(id, near, staged, externalHost); }); return; }   // фаза 4: пока грузится чанк — 2D-фигура
  try {
    if (!HERO_STAGE || !HERO_STAGE.alive) HERO_STAGE = new HeroStage();
    const p = staged?.progress || prog(id), d = staged?.def || CH[id];
    host.classList.add('has3d'); HERO_STAGE.setHero(d, p, (near || []).map(x => CH[x])); HERO_STAGE.attach(host);
    const snap = { id, stars: p.stars, gear: p.gear, eq: p.eq.filter(Boolean).length, lvl: p.lvl, sk: JSON.stringify(p.sk) };
    if (!heroShowcasePilot(id) && HERO_SNAP && HERO_SNAP.id === id) { if (snap.stars > HERO_SNAP.stars || snap.gear > HERO_SNAP.gear) HERO_STAGE.celebrate('star'); else if (snap.eq > HERO_SNAP.eq || snap.lvl > HERO_SNAP.lvl || snap.sk !== HERO_SNAP.sk) HERO_STAGE.celebrate('up'); }
    HERO_SNAP = snap;
  } catch (e) { console.warn('hero stage', e); }
}



 // SQUAD-03/R7.1: shared engine, isolated scene and no gameplay authority.
const SQUAD_POSITIONS=[[0,1.02],[-1.05,-1.34],[1.05,-1.34],[-2.20,-.20],[2.20,-.20]], SQUAD_VISUAL_ORDER=[3,1,0,2,4];
let SQUAD_ART_STAGE=null, SQUAD_ART_REQUEST=0;
class SquadArtStage extends Stage3D{
 constructor(){
  super({cls:'sq-art-canvas',kind:'hero'});this.actors=new Map();this.ids=[];this.showcase=true;this.motionClip='Long_Breathe_and_Look_Around';this.motionElapsed=0;this.motionLast=null;this.reduce=typeof matchMedia==='function'?matchMedia('(prefers-reduced-motion: reduce)'):null;const S=this.scene;try{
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
  this.camera.minZ=.08;
  if(this.small)for(const ps of this.parts)ps.emitRate*=.35;
  // Resolve the real visible mesh when the finger first touches it, not after
  // an animated hero has moved during the gesture. Commit on a short tap only.
  const cv=this.cv;let tap=null;this.tapHandlers=[];const listen=(type,fn)=>{cv.addEventListener(type,fn);this.tapHandlers.push([type,fn]);};
  listen('pointerdown',e=>{if(!this.isCur()||!e.isPrimary||e.button!==0)return;const r=cv.getBoundingClientRect();const hit=S.pick(e.clientX-r.left,e.clientY-r.top,m=>!!m.metadata?.squadId&&m.isEnabled());tap=hit?.hit?{pointer:e.pointerId,id:hit.pickedMesh.metadata.squadId,x:e.clientX,y:e.clientY}:null;if(tap){try{cv.setPointerCapture(e.pointerId);}catch{}}});
  listen('pointermove',e=>{if(tap?.pointer===e.pointerId&&Math.hypot(e.clientX-tap.x,e.clientY-tap.y)>10)tap=null;});
  listen('pointercancel',e=>{if(tap?.pointer===e.pointerId)tap=null;});
  listen('lostpointercapture',e=>{if(tap?.pointer===e.pointerId)tap=null;});
  listen('pointerup',e=>{if(tap?.pointer!==e.pointerId)return;const picked=tap;tap=null;if(this.isCur()&&Math.hypot(e.clientX-picked.x,e.clientY-picked.y)<=10)this.removeHero?.(picked.id);});
 }catch(e){this.dispose();throw e;}
 }
 onDetach(){this.dispose();}
 contextLost(){const r=this.rootEl;this.dispose();if(r?.isConnected){r.classList.remove('has3d');r.classList.add('sq-fallback');const msg=r.querySelector('.sq-placeholder');if(msg)msg.textContent='3D недоступно · выбор отряда сохранён';}}
 onDispose(){for(const [type,fn] of this.tapHandlers||[])this.cv.removeEventListener(type,fn);this.observer?.disconnect();if(SQUAD_ART_STAGE===this)SQUAD_ART_STAGE=null;}
 bind(root,ids,remove){this.rootEl=root;this.ids=[...ids];this.removeHero=remove;this.motionLast=null;if(!this.observer&&typeof MutationObserver!=='undefined'){this.observer=new MutationObserver(()=>{if(!this.rootEl?.isConnected)this.dispose();});this.observer.observe(root.parentNode,{childList:true});}this.sync();this.attach(root.querySelector('.scene'),true);this.layout();root.classList.add('has3d');root.classList.remove('sq-fallback');}
 dropActor(id,a){const S=this.scene;for(const m of a.root.getChildMeshes())this.shadows?.removeShadowCaster(m,false);a.root.dispose(false,false);a.contact?.dispose(false,false);for(const m of a.own.mats)if(S.materials.includes(m))m.dispose(false,true);for(const s of a.own.sks)if(S.skeletons.includes(s))s.dispose();for(const t of a.own.tex)if(S.textures.includes(t))t.dispose();this.actors.delete(id);}
 sync(){
  for(const [id,a] of this.actors)if(!this.ids.includes(id))this.dropActor(id,a);
  this.ids.forEach((id,i)=>{
   let a=this.actors.get(id);
   if(!a){const S=this.scene,m0=new Set(S.materials),k0=new Set(S.skeletons),t0=new Set(S.textures);a=makeHuman3(CH[id],{scene:S,shadows:this.shadows,pbr:true});a.own={mats:S.materials.filter(m=>!m0.has(m)),sks:S.skeletons.filter(s=>!k0.has(s)),tex:S.textures.filter(t=>!t0.has(t)&&t!==S.environmentBRDFTexture&&t!==S.environmentTexture)};a.def=CH[id];a.side='A';a.phase=i*.8;a.base=V3();a.face=0;this.actors.set(id,a);withCtx({scene:this.scene,shadows:null,pbr:false},()=>{a.contact=mk(bPlane(id==='baron_legend'?1.72:1.04,.78),this.contactMat,0,.012,0,false);a.contact.rotation.x=Math.PI/2;a.contact.isPickable=false;});
    for(const m of a.root.getChildMeshes()){m.metadata={...m.metadata,squadId:id};m.isPickable=true;}}
   a.root.setEnabled(true);if(!a.extent){a.base.set(0,0,0);a.face=0;poseHuman(this,a,performance.now(),0,1);const bb=a.root.getHierarchyBoundingVectors(true,m=>typeof m.getTotalVertices==='function'&&m.getTotalVertices()>0&&m.isEnabled());const dx=bb.max.x-bb.min.x,dy=bb.max.y-bb.min.y;const ok=Number.isFinite(dx)&&dx>.1&&dx<5&&Number.isFinite(dy)&&dy>.5&&dy<5;a.extent=ok?{width:dx,height:dy,center:(bb.max.x+bb.min.x)/2,source:'mesh'}:{width:id==='baron_legend'?1.9:1.05,height:a.h||2,center:0,source:'fallback'};}
  });this.layout();
 }
 paused(){return false;}
 idleMode(){return gfx(this.small).heroCharacterMotion?'idle':'idleLow';}
 onResize(){this.layout();}
 layout(){const E=this.engine,w=Math.max(1,this.cv.clientWidth||E.getRenderWidth()),h=Math.max(1,this.cv.clientHeight||E.getRenderHeight()),ar=w/h,fold=this.rootEl?.classList.contains('fold'),tan=Math.tan(this.camera.fov/2);const order=SQUAD_VISUAL_ORDER.filter(i=>i<this.ids.length),actors=order.map(i=>({i,a:this.actors.get(this.ids[i])})).filter(v=>v.a?.extent);if(!actors.length){this.camera.position.set(0,1.4,5.3);this.camera.setTarget(V3(0,1,0));this.layoutInfo=null;return;}const target=fold?.89:.91;const depth=i=>SQUAD_POSITIONS[i][1]-(i>0&&this.actors.get(this.ids[i])?.extent.width>1.45?.50:0);const widthAt=(v,d)=>{const ex=v.a.extent;const dynamicPad=ex.width>1.45?1.26:1.06;return Math.max((ex.width*dynamicPad+.09)/(2*tan*ar*Math.max(1,d-depth(v.i)-.15)),Math.min(.16,58/w));};const total=d=>actors.reduce((s,v)=>s+widthAt(v,d),0)+Math.max(0,actors.length-1)*.018;let dist=fold?3.9:4.7;const maxHeight= Math.max(...actors.map(v=>v.a.extent.height));dist=Math.max(dist,maxHeight/(2*tan*(fold?.79:.70))+.65);for(let n=0;n<100&&total(dist)>target;n++)dist+=.10;this.camera.position.set(0,1.34,dist);this.camera.setTarget(V3(0,1.04,0));const span=total(dist);let edge=.5-span/2;for(const v of actors){const width=widthAt(v,dist),cx=edge+width/2;edge+=width+.018;const x=(cx-.5)*2*tan*ar*(dist-depth(v.i))-v.a.extent.center;v.a.base.set(x,.045,depth(v.i));v.a.face=0;v.a.root.position.copyFrom(v.a.base);v.a.settled=false;v.a.labelX=cx;v.a.labelWidth=Math.max(42,width*w-5);if(v.a.contact){v.a.contact.position.set(x,.052,depth(v.i));v.a.contact.setEnabled(true);}}this.layoutInfo={distance:dist,span,fold,width:w,height:h,actors:actors.map(v=>({id:v.a.def.id,extent:v.a.extent,center:v.a.labelX,width:v.a.labelWidth}))};}
 tick(now,t){if(!this.camera)return;
  const motion=!this.reduce?.matches&&gfx(this.small).heroCharacterMotion&&!document.hidden&&!this.rootEl?.querySelector('dialog[open]');const dt=this.motionLast===null?0:now-this.motionLast;this.motionLast=now;if(motion&&dt>=0&&dt<250)this.motionElapsed+=dt/1000;for(const id of this.ids){const a=this.actors.get(id);if(a&&(motion||!a.settled)){poseHuman(this,a,now,this.motionElapsed,1);a.settled=true;}}
 }
 post(){const E=this.engine,S=this.scene,vp=this.camera.viewport.toGlobal(E.getRenderWidth(),E.getRenderHeight());if(!this.rootEl?.isConnected)return;
  for(const node of this.rootEl.querySelector('.labels').children){const a=this.actors.get(node.dataset.sqActor);if(!a)continue;const p=B3.Vector3.Project(a.base.add(V3(0,-.055,0)),B3.Matrix.Identity(),S.getTransformMatrix(),vp);node.style.left=(100*a.labelX)+'%';node.style.width=a.labelWidth+'px';node.style.top=Math.min(.82,(p.y/E.getRenderHeight())+.012)*100+'%';}
 }
}
function mountSquadArt(root,ids,remove){
 const serial=++SQUAD_ART_REQUEST;
 if(!root?.isConnected)return;
 const fallback=()=>{if(root.isConnected){root.classList.remove('has3d');root.classList.add('sq-fallback');const msg=root.querySelector('.sq-placeholder');if(msg)msg.textContent='3D недоступно · выбор отряда сохранён';}};
 const apply=()=>{if(serial!==SQUAD_ART_REQUEST||!root.isConnected)return;try{if(!SQUAD_ART_STAGE?.alive)SQUAD_ART_STAGE=new SquadArtStage();SQUAD_ART_STAGE.bind(root,ids,remove);}catch(e){console.warn('squad art stage',e);SQUAD_ART_STAGE?.dispose();fallback();}};
 if(HAS3D)apply();else if(HAS_GL)loadB3().then(ok=>{if(serial!==SQUAD_ART_REQUEST)return;if(ok)apply();else fallback();});else fallback();
}
function disposeSquadArt(){SQUAD_ART_REQUEST++;SQUAD_ART_STAGE?.dispose();}

function set_HERO_STAGE(v) { return HERO_STAGE = v; }
function set_HERO_SNAP(v) { return HERO_SNAP = v; }
export { HeroStage, HERO_STAGE, HERO_SNAP, mountHeroStage, heroHold, set_HERO_STAGE, set_HERO_SNAP, heroThemeKey, heroThemeUrl, heroShowcasePilot, heroMotionPilot, heroFeedback, SquadArtStage, SQUAD_ART_STAGE, mountSquadArt, disposeSquadArt };
