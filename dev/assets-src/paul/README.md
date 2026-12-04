# PAUL-3D source package

Approved original young Paul (`paul`, not `muaddib`), before the fall of House Atreides. Source task IDs are in `provenance.json`; exact original hashes are in `validation.json`. Sixteen unchanged GLBs are preserved separately in `PAUL-3D-Meshy-originals.tar.zst`, SHA256 `20e539591971de61c082b0186e75b6ee82908edb674ef6e4be960530f7e6ce1d`. No new generation, paid remesh or credits. This archive is outside the PWA.

`paul-mobile.glb`: one 28-joint skin, body and blade, 13 clips, one copy of each map. Original 12,658 / 2,617 tris reduced offline to 11,998 / 2,497. Original source height 0.950684 units uniformly normalized to 1.75m in positions, inverse binds and translations. Source identity, UVs and weights survive the small budget reduction. No cape.

The 80cm blade is rigidly weighted to handR, its handle placed through the closed right grip. The source rig has no finger articulation: the right fingertips are curled once in bind space. Small measured wrist corrections are baked into the original tracks where an empty-hand source motion would push the blade into the torso. Original Attack/Ultimate/CombatIdle/Parry/Hit wrist tracks stay unchanged. Hips X/Z are constant; low foot penetration is corrected by a 35mm lift in affected clips. Running → Approach; reversed Walking → Return. Runtime owns actor travel.

```sh
blender -b --python dev/tools/paul_prepare.py -- /path/to/paul-originals
python dev/tools/paul_meshy.py /path/to/paul-originals
node dev/tools/encode-ktx2.mjs
python dev/tools/paul_validate_motion.py
node dev/tools/leto_finish_glb.mjs /path/to/offline-authoring-tools dev/assets-src/paul/paul-mobile.glb
```

Python numpy/Pillow/scipy; Blender4.3.2; existing glTF-Transform4.5.1/MikkTSpace1.1.1 finishing pass. Khronos gltf-validator2.0.0-dev.3.10: zero errors/warnings. Keep only Paul encoder files/manifest entries: the shared encoder can create an unrelated missing Duncan texture.

Runtime maps: body albedo1024/normal512, blade albedo/normal256; four KTX2 + JPEG fallback maps. ORM preserved here in `maps/`, not preloaded. DGM1v5/local-trs and existing StandardMaterial direct-light path; no loader, engine or lighting replacement.

`motion-validation.json`: actual packed CPU skinning, 61 samples ×13 clips, torso/limb ray-triangle intersections for the sharpened blade segment (closed right grip excluded), body/blade floor. All sampled intersections zero; minimum bodyY0.0011m, bladeY0.0266m. This finite sampling does not prove arbitrary surface contact between samples or transitions. Native WebGL captures and continuous recordings complement it. `runtime-validation.json` records actual MED/LOW compiled checks. Recordings in `evidence/` never enter the PWA.
