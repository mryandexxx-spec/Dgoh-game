# SQUAD-03 / R0 — isolated visual pilot (Issue #355)

Owner accepted R1.2 interaction; R1.3 visual styling rejected. Proceed on real models.
This branch is NOT for merge or deployment. The lab uses the actual game asset map,
DGM loader, character factory, portrait markup, shared EngineHost and Stage3D.
The build temporarily disables game boot, never invokes battle, restores all modified
source files; no gameplay/save/economy changes. It uses a mixed model fixture (4 authored
and one procedural), not a claim that all characters have authored meshes. Layout A/B,
leader staggered forward, actual shared scene, removal by click, return to roster.
Lab only: sample catalog, no actual battle context or functional gate implementation;
production integration must retain all R1.2 functions and existing battle validators.
R0 is an engineering/art preview, not acceptance. Need review screenshot at 844×390 and
667×375, actual iPhone FPS and native device acceptance later. No automatic release.
