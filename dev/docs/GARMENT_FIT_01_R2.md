# GARMENT-FIT-01 R2 — Jessica preview

Owner accepted Leto on physical iPhone and rejected Jessica v176: an oversized crown, bulky second collar and overlapping costume fragments. Leto is frozen. The owner accepted the R2 hood; the R3 waist correction was also accepted. Both ship together in v177.

Reused the approved source hood shell and its trim/UVs. Recentered source cross-sections and fitted the upper shell around the original head, with a lowered side/back drape. Removed the rolled collar, underlying short tabard fragments and the mantle's second bodice/central outer flap; retained its original green lining and long trimmed panels. Waist clipping interpolates source attributes rather than leaving large triangle scraps.

Original face, hair and upper-body geometry/UVs/normals/weights are byte-identical to v176; all 28 source joints' animation tracks are byte-identical. Same 37 joints, three parts/materials and textures. No generation, paid calls, renderer, animation-controller, save or gameplay changes. Parts: body10,845 / hood1,036 / mantle612 triangles.

Local packed asset checks and Khronos GLB validation pass (0 errors, 0 warnings). Existing CPU cloth audit passes in 31 samples per clip. Reviewed 180 actual Babylon/SwiftShader poses (ten clips × nine poses × MED/LOW), full game front/quarter/side/back at 844×390 and 667×375, and a close camera for the hood. This is software WebGL evidence. The close camera is QA-only; gameplay camera is unchanged. No PR CI or publication has been triggered for R2.

- [Hood before/after](garment-fit-01-r2/hood-before-after.jpg)
- [Full costume](garment-fit-01-r2/costume-review.jpg)
- [MED source clip poses](garment-fit-01-r2/motion-844.jpg)
- [LOW source clip poses](garment-fit-01-r2/motion-667.jpg)

Artistic verdict: the hood is accepted by the owner; final waist acceptance is recorded in GARMENT_FIT_01_R3.md. Baked fabric retains the existing limited collision handling. If accepted, prepare the final version/release journal, recheck current main and overlap, then run one policy-selected final PR gate and the normal verified publication.
