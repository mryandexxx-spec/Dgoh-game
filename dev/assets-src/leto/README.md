# LETO-3D source package

Approved Meshy source task IDs and the original source archive identity are in `provenance.json`. Original GLBs are preserved together in `LETO-3D-Meshy-originals.tar.zst` (136 MiB raw / 24 MiB archive). They are never downloaded by the game. The archive is separate from this Git delivery; its owner-accessible persistent file ID is recorded in the task checkpoint. No additional generation or Meshy credits were used.

`leto-mobile.glb` is the editable combined master: one 31-bone skin (28 original joints + 3 cloth joints), 3 parts, 11 original clips, one copy of each map. No per-clip geometry or texture duplication. `validation.json` contains exact DGM/GLB hashes, triangles, original download hashes, texture dimensions and clip durations. `gltf-validation.json` is the Khronos validator result; `motion-validation.json` is the CPU skinning/cloth floor audit.

## Rebuild

Extract the original archive into a working directory, then run from the repository root:

```sh
blender -b --python dev/tools/leto_prepare_accessories.py -- /path/to/extracted
python dev/tools/leto_meshy.py /path/to/extracted
node dev/tools/encode-ktx2.mjs
python dev/tools/leto_validate_motion.py
```

Python requires numpy, Pillow and scipy; authoring used Blender 4.3.2. The existing encoder may also create a missing unrelated Duncan map: keep only Leto changes in this delivery. Final editable GLB tangent pass uses glTF-Transform 4.5.1 and MikkTSpace 1.1.1 in a temporary tool directory, not game dependencies. See `dev/tools/leto_finish_glb.mjs`. Khronos gltf-validator 2.0.0-dev.3.10 checks the finished master. DGM keeps the established derivative tangent/normal-map renderer and does not add a loader or new format.

The body preserves the approved 12,327-triangle source (~12k target); the blade is reduced to 2,497 triangles, 0.80 m overall, weighted to handR with a bind-space grip. The source rig has no finger articulation, so the right-hand mesh is closed once around the grip, preserving UVs/weights. The rear cloak is cut with Blender bmesh bisect, removing the source front bib and shoulder armor. Three baked cloth tracks follow torso yaw and gravity, with floor contact in Death. Full authored source clips are retained; actor/root travel belongs to the existing game engine.

Runtime uses direct-lit albedo/normal maps and KTX2/JPEG fallback, matching the existing authored-model path. Unused ORM is preserved beside the master in `maps/`, not preloaded by the PWA. Body albedo is 1024, body normal 512; cape albedo 512; blade albedo and accessory normal maps 256. No saves, balance or mechanics changes.

GARMENT-FIT-01 / v176 restores the upper rear drape removed by the old waist bisect: 500 cloak triangles instead of 167, with the same three cloth joints and textures. The shoulder seam sits underneath the body's existing pauldrons and follows the spine; weights ease into gravity-aligned cloth below it. The cut is defined in Blender axes explicitly. Body, blade, original source clips and runtime animation code stay identical.
