// Optional arena maps. Each battle owns its bindings, requests and textures.
import { B3 } from '../base.js';
import { assetUrl } from '../../assets/models.js';
import { ktx2Cfg } from '../characters/authored.js';

// Authored UV repeats, not a physical metre calibration. LOW/low30 use colour only.
const ARENA_SURFACES = Object.freeze({
  canyonRock: Object.freeze({ stem: 'arena-rock-2', repeat: 3, normalLevel: .40,
    normalProfiles: Object.freeze(['high', 'med']), source: 'Poly Haven rock_2 (CC0)' }),
  rockyGround: Object.freeze({ stem: 'arena-rocky-ground', repeat: 22, normalLevel: .30,
    normalProfiles: Object.freeze(['high', 'med']), source: 'Poly Haven dry_ground_rocks (CC0)' }),
  layeredRock: Object.freeze({ stem: 'arena-layered-rock', repeat: 3, normalLevel: .38,
    normalProfiles: Object.freeze(['high', 'med']), source: 'Poly Haven cliff_side (CC0)' }),
  industrialConcrete: Object.freeze({ stem: 'arena-industrial-concrete', repeat: 12, normalLevel: .32,
    normalProfiles: Object.freeze(['high', 'med']), source: 'Poly Haven concrete_floor_02 (CC0)' }),
  industrialPanel: Object.freeze({ stem: 'arena-industrial-panel', repeat: 1, normalLevel: .35,
    normalProfiles: Object.freeze(['high', 'med']), tint: '#64564e', source: 'Poly Haven concrete_panels (CC0)' }),
});
const ARENA_SURFACE_BINDINGS = Object.freeze({
  canyon: Object.freeze([Object.freeze({ id: 'canyonRock', target: 'rocks' })]),
  cave: Object.freeze([Object.freeze({ id: 'rockyGround', target: 'ground' })]),
  caladan: Object.freeze([Object.freeze({ id: 'rockyGround', target: 'ground', normalLevel: .28 })]),
  sietch: Object.freeze([Object.freeze({ id: 'layeredRock', target: 'mesas' })]),
  arrakeen: Object.freeze([Object.freeze({ id: 'layeredRock', target: 'mesas' })]),
  giedi: Object.freeze([Object.freeze({ id: 'industrialConcrete', target: 'ground' }),
    Object.freeze({ id: 'industrialPanel', target: 'towers' })]),
});
// Each attempt has a deadline and is cancelled by the owning battle.
// A pending optional texture never replaces the ready base surface.
function arenaTextureAttempt(scene, url, compressed, role, repeat, signal, attempts) {
  return new Promise(resolve => {
    if (!url || signal.aborted || scene.isDisposed) { resolve(null); return; }
    const controller = new AbortController(), started = performance.now();
    let texture = null, objectUrl = null, done = false;
    const releaseUrl = () => { if (objectUrl) { URL.revokeObjectURL(objectUrl); objectUrl = null; } };
    const finish = (ok, reason) => {
      if (done) return; done = true;
      clearTimeout(timer); signal.removeEventListener('abort', cancel); controller.abort();
      const size = texture?.getSize(), ready = !!texture?.isReady();
      const valid = ok && !signal.aborted && !scene.isDisposed && ready && !texture.loadingError &&
        size?.width === 512 && size?.height === 512;
      attempts.push({ role, format: compressed ? 'ktx2' : 'jpg', result: valid ? 'ready' : (ok ? 'invalid-loaded-texture' : reason),
        ms: Math.round(performance.now() - started), ready, width: size?.width || 0, height: size?.height || 0 });
      if (!valid) {
        if (texture && !scene.isDisposed) texture.dispose(); releaseUrl(); resolve(null); return;
      }
      texture.uScale = texture.vScale = repeat;
      texture.wrapU = texture.wrapV = B3.Texture.WRAP_ADDRESSMODE;
      texture.anisotropicFilteringLevel = 4;
      texture.gammaSpace = role === 'alb';
      resolve(texture);
    };
    const cancel = () => finish(false, 'cancelled');
    // Match the existing authored KTX2 decoder's bounded 30s allowance.
    // The base rock remains visible even while the single worker is busy.
    const timer = setTimeout(() => finish(false, 'deadline'), compressed ? 30000 : 12000);
    signal.addEventListener('abort', cancel, { once: true });
    void (async () => {
      const options = { noMipmap: false, invertY: true, samplingMode: B3.Texture.TRILINEAR_SAMPLINGMODE,
        onLoad: () => queueMicrotask(() => finish(true, 'onLoad')),
        onError: (message, error) => queueMicrotask(() => finish(false, 'decode: ' + String(message || error || 'unknown').slice(0, 180))) };
      // Both formats use an explicit cancellable request. A cached image in the
      // browser's image decoder cannot masquerade as a successful failed fetch.
      const response = await fetch(url, { signal: controller.signal });
      if (!response.ok) throw Error('Arena map HTTP ' + response.status);
      if (compressed) {
        if (url.endsWith('.txt')) {
          const raw = atob((await response.text()).trim()), bytes = new Uint8Array(raw.length);
          for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
          options.buffer = bytes;
        } else options.buffer = new Uint8Array(await response.arrayBuffer());
        options.forcedExtension = '.ktx2';
      } else {
        const bytes = await response.arrayBuffer();
        if (done || signal.aborted || scene.isDisposed) { cancel(); return; }
        objectUrl = URL.createObjectURL(new Blob([bytes], { type: 'image/jpeg' }));
        options.forcedExtension = '.jpg';
      }
      if (done || signal.aborted || scene.isDisposed) { releaseUrl(); cancel(); return; }
      texture = new B3.Texture(objectUrl || url, scene, options);
      texture.name = url;
      if (objectUrl) texture.onDisposeObservable.addOnce(releaseUrl);
      texture.isBlocking = false;
      // The pinned Babylon Texture constructor calls onLoad for both a
      // decoded texture and a ready cache hit. Do not settle on an early probe.
    })().catch(error => finish(false, 'fetch/create: ' + String(error?.message || error).slice(0, 180)));
  });
}
async function arenaSurfaceMap(scene, spec, role, signal, attempts) {
  const name = spec.stem + '-' + role;
  const compressed = assetUrl('ktx2/' + name + '.ktx2');
  if (compressed && !signal.aborted && ktx2Cfg()) {
    const ready = await arenaTextureAttempt(scene, compressed, true, role, spec.repeat, signal, attempts);
    if (ready) return ready;
  } else if (compressed && !signal.aborted) {
    attempts.push({ role, format: 'ktx2', result: 'decoder-unavailable' });
  }
  return arenaTextureAttempt(scene, assetUrl('tex/' + name + '.jpg'), false, role, spec.repeat, signal, attempts);
}

function applyArenaSurfaces(arena, quality) {
  const plan = ARENA_SURFACE_BINDINGS[arena.key], scene = arena.scene;
  if (!arena.isArena || arena.raid || !arena.alive || !scene || scene.isDisposed || !plan) return;
  if (arena._arenaMaterialTask) return arena._arenaMaterialTask;
  const controller = new AbortController(), signal = controller.signal;
  const attempts = arena._arenaMaterialAttempts = [];
  const handles = { ground: arena.ground?.material, rocks: arena._arenaRockMaterial,
    mesas: arena._arenaMesaMaterial, towers: arena._arenaTowerMaterial };
  const bindings = arena._arenaMaterialBindings = plan.map(entry => {
    const material = handles[entry.target], base = ARENA_SURFACES[entry.id];
    const spec = entry.normalLevel === undefined ? base : Object.freeze({ ...base, normalLevel: entry.normalLevel });
    const valid = material instanceof B3.StandardMaterial && material.getScene() === scene;
    return { id: entry.id, target: entry.target, material, spec, status: valid ? 'pending' : 'fallback',
      original: valid ? { diffuseTexture: material.diffuseTexture, bumpTexture: material.bumpTexture,
        diffuseColor: material.diffuseColor.clone(), invertNormalMapX: material.invertNormalMapX,
        invertNormalMapY: material.invertNormalMapY } : null,
      albedo: null, normal: null };
  });
  // This Map is scoped to one scene. A normal's level is a Texture property,
  // so variants with different UV scales or normal strengths cannot alias.
  const maps = new Map(), loaded = new Set(), bound = new Set();
  const map = (binding, role) => {
    const spec = binding.spec, key = [spec.stem, role, spec.repeat, role === 'nrm' ? spec.normalLevel : ''].join('|');
    if (!maps.has(key)) {
      const records = { push(record) { attempts.push({ id: binding.id, target: binding.target, stem: spec.stem, ...record }); } };
      maps.set(key, arenaSurfaceMap(scene, spec, role, signal, records).then(texture => {
        if (texture) loaded.add(texture); return texture;
      }));
    }
    return maps.get(key);
  };
  arena._arenaMaterialCancel = () => controller.abort();
  arena._arenaMaterialTask = (async () => {
    try {
      // Only this scene's one or two groups load: at most four maps, using the
      // existing single decoder. Both groups retain the same bounded deadline.
      const outcomes = await Promise.allSettled(bindings.map(async binding => {
        if (!binding.original) return;
        const { material, spec } = binding;
        const [albedo, normal] = await Promise.all([
          map(binding, 'alb'), spec.normalProfiles.includes(quality) ? map(binding, 'nrm') : null,
        ]);
        if (signal.aborted || !arena.alive || scene.isDisposed) { binding.status = 'cancelled'; return; }
        if (!albedo || material.getScene() !== scene || !scene.materials.includes(material)) {
          binding.status = 'fallback'; return;
        }
        // Keep the original ready ground map and baked lightmap owned by the
        // scene. They are the fallback; neither UV2 nor shared factories change.
        material.diffuseTexture = albedo; binding.albedo = albedo; bound.add(albedo);
        if (normal) {
          normal.level = spec.normalLevel; material.bumpTexture = normal;
          material.invertNormalMapX = false; material.invertNormalMapY = true;
          binding.normal = normal; bound.add(normal);
        }
        if (spec.tint) material.diffuseColor.copyFrom(B3.Color3.FromHexString(spec.tint));
        binding.status = 'textured';
      }));
      for (let i = 0; i < outcomes.length; i++) if (outcomes[i].status === 'rejected') {
        bindings[i].status = signal.aborted ? 'cancelled' : 'fallback';
        attempts.push({ id: bindings[i].id, target: bindings[i].target, stem: bindings[i].spec.stem,
          result: 'binding-error', error: String(outcomes[i].reason?.message || outcomes[i].reason).slice(0, 180) });
      }
      if (signal.aborted || !arena.alive || scene.isDisposed) return 'cancelled';
      const count = bindings.filter(binding => binding.status === 'textured').length;
      return count === bindings.length ? 'textured' : count ? 'partial' : 'fallback';
    } finally {
      // An albedo failure must not retain an unused normal. Wait for all
      // bindings before disposal so a successfully shared map stays alive.
      if (!scene.isDisposed) for (const texture of loaded) if (!bound.has(texture)) texture.dispose();
    }
  })();
  return arena._arenaMaterialTask;
}

export { applyArenaSurfaces };
