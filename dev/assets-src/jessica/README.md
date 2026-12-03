# JESSICA-3D source package

Original owner-approved Meshy tasks, original download SHA256 and 1.75m source height are recorded in `provenance.json`. The 14 unchanged GLBs are preserved separately in `JESSICA-3D-Meshy-originals.tar.zst`; its durable identity is recorded in the private task checkpoint. Original geometry/rig/animations were downloaded, never regenerated or remeshed. No paid create operation.

`jessica-mobile.glb` is the editable combined master, using the existing LETO-3D assembly/retargeting/DGM1 v5 pipeline: one 37-bone skin (28 source joints + nine lightweight back/left/right fabric joints), body/hood/mantle, ten clips with no repeated geometry/textures. The body retains the source UVs and weights except removed duplicate tabard triangles; hood mannequin collar and mantle bodice/shoulders are trimmed. The original source mantle's own inner green layer remains. Hood is fitted to the animated head, its lower back blends to spine; mantle panel tracks follow pelvis/legs with baked ground clearance. This is limited skeletal fabric, not a contact solver.

Source clips: Idle, Running→Approach, Walking→Return, Palm Strike→Attack, Talk with Right Hand Open→Special, Talk with Hands Open→Ultimate, Hit, Stand Dodge, Dying Backwards, Victory. Idle uses a closed 0.2s breathing excerpt; Return walks backward by reversing source samples; Victory uses the restrained final 30%, avoiding raised-arm celebration. Source files remain unedited in the archive. Clips use actor space; the palm strike is calibrated by its actual hand contact (source52%, yaw−1.02rad), rather than the initial pelvis facing. Runtime owns horizontal travel. No procedural pose is layered over this rig.

Rebuild from repository root:

```sh
python dev/tools/jessica_meshy.py /path/to/originals
node dev/tools/encode-ktx2.mjs
python dev/tools/jessica_validate_motion.py
node dev/tools/leto_finish_glb.mjs /path/to/temporary-authoring-tools dev/assets-src/jessica/jessica-mobile.glb
```

Python dependencies numpy/Pillow/scipy; glTF-Transform 4.5.1 + MikkTSpace 1.1.1 are offline authoring tools, never game dependencies. `leto_finish_glb.mjs` also repairs zero tangents on collapsed source UVs with an orthogonal basis. Khronos gltf-validator 2.0.0-dev.3.10 verifies the finished GLB. The existing encoder may generate an unrelated missing Duncan texture: keep only Jessica entries/files in this delivery.

GARMENT-FIT-01 / v176 retains the hood's outer shoulder wrap while removing only its inner mannequin collar. The upper shell is fitted over the original hair volume, with unchanged head/body geometry and animation tracks. The source rig remains 37 joints; the hood now has 1,466 triangles. Packed asset tests reject missing shoulder drape and trace the rear shell against the actual hair vertices.

## GARMENT-FIT-01 R2/R3 — accepted release v177

The v176 Jessica fit was rejected on physical iPhone; Leto was accepted. This staged variant removes the second rolled collar and fits the original hood shell around the actual head volume, recentering its forward-leaning source slices. Side/back fabric falls to the existing high-neck costume. It also removes the underlying short tabard outside the original leg surfaces, clips the second mantle bodice at the waist with interpolated original UVs/normals, and retains the original green lining behind the long side panels.

The original face/hair/upper-body attributes and all 28 source joints' animation tracks remain byte-identical to v176. Hood 1,036 triangles; mantle 612; body 10,845. Same 37-joint skin, three material slots and textures; no runtime or gameplay changes, new geometry generation or paid calls. Packed checks now also constrain the fitted crown height, collar width and mantle waist seam. See [R2 preview](../../docs/GARMENT_FIT_01_R2.md). The R2 hood and R3 waist fit were accepted by the owner for release v177. R3 narrows/recenters the waist seam and uses the original adjacent torso skin weights with a smooth transition to the existing cloth.

Runtime uses existing direct-lit albedo/normal KTX2 + JPEG fallback, with source ORM beside this master, outside the PWA. Body albedo1024/normal512, accessory albedo512/normal256. Validation includes packed joint order, weights, bind transforms, UV/index bounds, quaternion tracks and floor clearance in 31 samples/clip. `validation.json` contains exact hashes and counts; `motion-validation.json` is actual CPU skinning. See `dev/docs/JESSICA_3D.md` for real scene evidence and delivery limitations.
