# GARMENT-FIT-01 — v176

Owner iPhone frames exposed two asset fitting defects missed by the earlier review. Leto's cloak had been trimmed to a rear strip and stood away from the back; Jessica's outer shoulder wrap had been removed along with the redundant inner collar. Green technical checks did not detect either silhouette defect.

The original approved Meshy sources are reused without generation. Leto retains the upper rear drape (500 triangles, formerly 167), an upper seam under the existing pauldrons, torso weights at the seam and the existing three gravity-aligned cloth joints below it. Jessica retains the outer wrap (1,466 hood triangles, formerly 1,083) with a fitted crown enclosing the original hair. The original body/face, textures, rig size, gameplay and runtime animation code are unchanged. DGM growth is approximately 9 KB per hero; mesh/material/draw counts and texture budgets are unchanged.

The first local hood fit was rejected for hair penetrating the crown. The final fit is checked against the real hair geometry. The editable GLB tangent pass supplies an orthogonal direction for a single collapsed-UV tangent; both masters pass Khronos with zero errors and warnings.

Packed tests now require a real shoulder seam and its torso weights; the Jessica test also traces the actual hood triangles behind the original crown vertices. Both seam tests fail on the published v175 assets. Existing clip names, floor audits, saves golden and native arena checks remain the verification route.

Real Babylon/SwiftShader comparisons use identical camera, pose, light, viewport and profile: 844×390 MED and 667×375 LOW, front/back/side/three-quarter. Side/back views are now explicit acceptance views. This is software WebGL evidence; physical Safari performance and final iPhone acceptance remain with the owner. Fabric is still baked skeletal cloth with existing limited collision handling.

See [side/back comparison](garment-fit-01/comparison.jpg). Exact delivery SHA, CI receipt and Pages proof are recorded separately after validation.
