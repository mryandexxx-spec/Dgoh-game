# JESSICA-3D — v174

The approved original Lady Jessica, separate hood and mantle use the established LETO-3D pipeline, Babylon9.30 / EngineHost / DGM1v5 / KTX2. No new generation, mechanics, balance, saves, UI layout or shared lighting changes.

| Part | Triangles | Binding |
|---|---:|---|
| Body | 12,117 | Original 28-joint rig, duplicate tabard removed |
| Hood | 1,083 | Head and lower back/spine, duplicate collar removed |
| Mantle | 785 | Nine baked back/left/right fabric joints, duplicate bodice/shoulders removed |

One 37-joint skin, three meshes/materials, ten clips, one copy of each map. Source rig1.75m; fitted hood reaches1.82m. Reproducible editable GLB, source IDs/hashes and converter in [source package](../assets-src/jessica/README.md). Original face from the approved source, no intentional actress likeness.

| Actual event | Clip and visual timing |
|---|---|
| Card, roster, squad, battle idle | Quiet closed source Idle excerpt |
| Palm Strike basic | Approach → Attack → backward Return, actual palm aligned to target at0.8m actor separation, original impact spark at extension |
| Voice special | Special, existing voice rings at53% |
| Power of the Order ultimate | Ultimate, existing voice rings at35%, no mage cast pose |
| Damage / actual evasion or foresight | Hit / Dodge; resistance and immunity do not trigger Dodge |
| Death / victory | Death / restrained source Victory tail |

Presentation durations and existing VFX timing only; combat calculations, cooldowns and progression remain identical. Clip transitions blend100ms and release completed actions. Death plays1600ms at×1. Actor travel belongs to the existing arena; source root X/Z travel is not doubled. Fabric tracks are baked, including ground clearance; this is limited skeletal deformation, not full cloth collision physics.

## Real artistic review

Actual built WebGL on Chromium158 / ANGLE SwiftShader, 844×390MED and667×375LOW: front/back/three-quarter, Baker face, ten sequential clip sets, card/roster/squad/battle. Initial candidate rejected for a turning Idle, hair piercing the hood, duplicate collar and robe going below the floor. Corrected before delivery. The approved dark structured robe, restrained trim, green inner fabric and original auburn hair preserve Bene Gesserit/Atreides identity. Source gestures are direct open-hand commands; excited Victory section removed. No fantasy staff/sword or new magical effect. Face and hands readable at target scale; LOW retains existing softness. Nine fabric joints cannot model every fold/contact; no physical iPhone FPS/heat is claimed.

Real evidence: [jessica-3d](jessica-3d/). A 20Hz recording of423actual WebGL poses, covering all ten full clips, is [source evidence](../assets-src/jessica/evidence/motion-20hz.webm), outside the shipped PWA. Review recordings and ordered frames, not just automated pass status.

## Targeted verification and budgets

Packed DGM structure/weights/UV/index bounds, one rig/ten clips, GLB Khronos validator, CPU skinning31samples/clip (robe above floor), real doAct×1/×2/×4 and recovery; domain evasion dispatch; portrait cache failure/retry and asset-key invalidation. Existing JPEG/procedural fallbacks and PWA update/offline are preserved. Save golden remains df7dfea2f6a4a1ee. Final exact CI, immutable artifact, merge and Pages facts belong to the delivery checkpoint; physical Safari acceptance is separate.

Comparable hero CPU submission, 60warmup+180frames, same Work browser/viewports. These are CPU measurements, not iPhone GPU/FPS:

| Profile | Draws/frame before→after | CPU median ms | CPU p95 ms |
|---|---:|---:|---:|
| MED | 112→28 | 1.2→0.8 | 2.5→1.2 |
| LOW | 74→17 | 1.5→0.7 | 2.4→1.8 |

Scene meshes97→70. Six new small albedo/normal maps; source ORM never loaded at runtime. Existing common lifecycle/animation/PWA gates retained; no new CI job, full regression or PRIVATE CI.

Local common lifecycle MEDphone/HIGHdesktop3cycles: one context, zero meshes/textures growth afterwarmup, zero compiles afterwake, no consoleerrors. Existing first-roster-compile and400ms camp↔battle diagnostics remain failed as documented in LETO-3D baseline; no full PASS is claimed for those thresholds. PWA173→174 upgrade, oldtab, no duplicateassets, offline and freshinstall passed; one warm-message timeout during simultaneous WebGL tests was absent in isolated rerun.

Final palm-contact audit: source strike yaw−1.02rad, actor separation0.8m; actual game hand projection at contact0.605m forward/0.018m lateral in both profiles. Explicit native assertions preserve this alignment and reject sword slashes/duplicate voice pulses. The common animation harness now waits for owned save boot and captures HUD readiness/projection atomically; drift tolerances and assertions remain unchanged.
