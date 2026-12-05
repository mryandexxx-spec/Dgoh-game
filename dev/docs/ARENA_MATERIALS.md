# Arena material catalog — Rock 2
Approved source: [Poly Haven Rock 2](https://polyhaven.com/a/rock_2), [CC0](https://polyhaven.com/license), acquired 2026-12-05. 1K JPG original source SHA-256:
- https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/rock_2/rock_2_diff_1k.jpg — 80c75f42ceec91a3511eb398bc4b60ce705eb5c3bcca7d83c9147ada298f2bae (828020 bytes).
- https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/rock_2/rock_2_nor_gl_1k.jpg — 362076d8e9a74f54fdbe18df5d9f5b4a86a29b0e369aaa6999d7ee47a92252b5 (1241241 bytes).

Resized to 512×512 Lanczos; RGB JPEG q95 4:4:4. Albedo grayscale normalized to mean 222, contrast .75 to preserve arena's existing warm material tint. Normal GL resized/encoded, no synthetic detail. Existing KTX2 encoder: ETC1S q200 compression 2, albedo sRGB, normal linear, Y flip/mips. Exact accepted bytes transferred from research run 47556755807 / artifact 15947932971, no regeneration.
| file | SHA-256 |
| --- | --- |
| tex/arena-rock-2-alb.jpg | 33001b8becc1b0b66eecd7fab886258631609b9912533bf8d5e4a4967e592180 |
| tex/arena-rock-2-nrm.jpg | be8070c33170fad3e08ec56f9fb92f438c8ddfe98eec6bddaf38b31ae8455834 |
| ktx2/arena-rock-2-alb.ktx2 | e99c55c7952220e16fee07e6851422f4b4aad5d562e6808d133ffafeb63731f3 |
| ktx2/arena-rock-2-nrm.ktx2 | 48adb69982bcfa86e4fe26a32bea946b688f7ed37ece43f2a15c25044a8b843a |

Assignment: existing Canyon rock material only, original tint #a85a34, 3 UV repeats per existing rock mesh (not a calibrated meter scale), albedo all profiles, normal .40 MED/HIGH, no ORM. Existing sand/lightmap untouched. Shared material per scene; no persistent internal texture references. Normal optional, no albedo means original material; KTX2→JPEG, per-attempt deadline/cancel on battle disposal. Arena maps excluded from shared model byte preload; normal PWA immutable SW warm cache retained. No remote runtime CDN.
