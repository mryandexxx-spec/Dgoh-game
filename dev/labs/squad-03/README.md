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

## Owner clarification / R3
Disparity in artistic quality of existing hero models is explicitly out of scope. Do not remake models. Evaluate composition, silhouette separation, framing, lighting, environment and UI only. R3 isolates lab globals from compiled app, fixes loading indicator removal, tightens staggered formation/camera, and preserves original UI materials. Direct mesh touch verification stays mandatory. No merge or deploy.

## R4
R3 green both viewports, real mesh touch PASS. Art rejected: rightmost actor clipped, flat bright floor, missing power hierarchy. R4 brings outer actors inward/deeper, adds shared contact shadow and warmer physical terrace; header shows actual unitPower from read-only level 85 fixture for both sides, leader and enemy dialogs use existing hero data. No real encounter or game save. No changes to character models. Verify new screenshots and functional regression; no deploy.

## R5
R4 green but art rejected: overlap, seam, B unused, dense roster and basic dialogs. R5 measures mesh extents in initial pose (fallback explicitly reported), lays out staggered positions with projected width and label gaps, adjusts camera distance independently for A/B, adds sandstone 3D loggia framing the existing distant art, rebalances lights, uses larger two-column roster and dossier/ability panels. The extents are a framing heuristic, not exact animated silhouettes; visual review still mandatory. Tests assert measured extents, separated labels and closer B camera, plus existing touch and power checks. No model changes, main unchanged.

## R6 alternative scene
R5.1 green; 844/667 screenshots reviewed, labels separated and B camera closer. Still visually clipped broad coat and a picture-like loggia. R6 reuses production canyon terrain, sky, props, lighting and shadows via buildEnv, adds a low physical sandstone terrace, eliminates the image plate, reserves dynamic-width padding and pushes wide nonleader figures deeper, and slightly widens stage. This is a bounded visual alternative; R5.1 remains a fallback. Model assets unchanged; exact animated silhouette fit not guaranteed, evaluate real frames. No main merge/deploy.

## R7
R6 CI green; 844/667 A/B visual review: full silhouettes visible, separate labels, real depth; canyon too saturated and low-poly, narrow A still small. R7 keeps R6 as fallback; reuses production desert vista instead of canyon, regrades terrain/sky toward approved warm sandstone tones, physical terrace with distant framing pylons, adjusts key/rim and formation depth/spacing, keeps wide-actor padding. Labels softened; no model edits. Check actual shots, existing tests and owner decision; no integration or deploy.

## R7.1
R7 build succeeded, browser CI failed on timeout waiting for the real mesh tap to remove the leader. A timing/edge-hit problem is suspected, not established conclusively. R7.1 resolves the actual Babylon pick at pointerdown and commits only a stationary pointerup; cancellation and movement invalidate the tap. The browser test chooses a mesh interior (at least five of nine nearby real picks), performs one real touchscreen tap, and asserts the exact hero is removed. No label fallback, no retry, no disabled checks. Art unchanged; no merge/deploy.
