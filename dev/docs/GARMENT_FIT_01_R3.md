# GARMENT-FIT-01 R3 — waist fitting preview

Owner accepted the R2 hood and rejected the skirt seam marked in the screenshot. Hood and Leto are frozen. No PR, CI or publication until the owner reviews this concrete waist correction.

The cut skirt retained a wider, rear-shifted source cross section and hips/cloth weights at the seam. Fit the top to the torso width and front/back depth, add a small belt overlap, and copy skin weights from adjacent original torso vertices. Blend into existing cloth weights below the seam. Recompute fabric normals after this fit. No new bones, texture, runtime controller or gameplay changes.

Original 37-joint skin and three material slots remain. Packed tests constrain waist width, front reach and torso binding, in addition to the accepted hood constraints. GLB validation: zero errors/warnings. Existing CPU cloth audit passes all ten clips. Reviewed 100 actual software WebGL poses, ten clips × five samples × MED/LOW, plus full game front/quarter/side. Physical Safari and final artistic acceptance remain open. Preview remains version176 with a distinct local cache; live game unchanged.

- [Waist before/after](garment-fit-01-r3/waist-before-after.jpg)
- [Full costume](garment-fit-01-r3/waist-review.jpg)
- [MED poses](garment-fit-01-r3/motion-844.jpg)
- [LOW poses](garment-fit-01-r3/motion-667.jpg)
