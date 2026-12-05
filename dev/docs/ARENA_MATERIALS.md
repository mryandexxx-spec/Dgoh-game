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


## MAT-03 — four additional materials

Powered by Poly Haven. Sources below are [Poly Haven CC0 assets](https://polyhaven.com/license), acquired on 2026-12-05 UTC through the supported file API. Runtime uses local immutable assets only. Raw 1K originals are not shipped. The previously approved Rock 2 files, encoder keys and Canyon assignment above remain unchanged.

Exact optimized files are transferred from research run [47565447116](https://github.com/mryandexxx-spec/Dgoh-game/actions/runs/47565447116), materials artifact `15952096745` (ZIP SHA-256 `9045a15013ccb8ff26292f4fe6fbde3fb084217a1b8cb0c05f5900bb1c347c3c`; research manifest SHA-256 `c32dda263049da7ce33771f635b4d79a755cbd062bda6149fdeb847c33e593df`). Production filenames replace the `mat03-` research prefix with `arena-`; byte contents are identical. No regeneration or recompression.

Processing: source RGB JPG 1024×1024, resize to 512×512 with Pillow 11.3.0 Lanczos; RGB JPEG quality 95, subsampling 0 (4:4:4). Albedo is grayscale with pixel values `clamp(round(targetMean + (sourceGray - sourceGrayMean) * contrast), 0, 255)` after resizing. This preserves the scene material tint. OpenGL normal maps are resized without the albedo remapping. No synthesized ORM or additional PBR channels.

KTX2: existing `tools/encode-ktx2.mjs` defaults; ETC1S qualityLevel 200, compressionLevel 2; 512×512, 10 mip levels, Y flip. Albedo perceptual/sRGB; normals `isNormalMap: true`, non-perceptual/linear. Encoder cache key is the first 16 hexadecimal digits of JPEG SHA-256 plus `:` plus the first 16 hexadecimal digits of SHA-256 of the exact JSON encoder options. The parameter suffix is `6b051edff975ffdc` for albedo and `0ddb19a08df21942` for normal. Renaming files does not change this key.

Physical capture dimensions for these sources were not established by this research. The assignments below use artistic UV repeats on the existing meshes; they do not represent a calibrated meter scale. No inferred real-world scale is claimed.

| Material | Source | Albedo target mean / contrast | Accepted assignment |
| --- | --- | --- | --- |
| rocky-ground | [dry_ground_rocks](https://polyhaven.com/a/dry_ground_rocks) | 194 / 1.04 | Cave ground, repeat 22, normal .30; Caladan ground, repeat 22, normal .28 |
| layered-rock | [cliff_side](https://polyhaven.com/a/cliff_side) | 219 / 1.00 | Sietch and Arrakeen mesas, repeat 3, normal .38 |
| industrial-concrete | [concrete_floor_02](https://polyhaven.com/a/concrete_floor_02) | 195 / 1.30 | Giedi ground, repeat 12, normal .32 |
| industrial-panel | [concrete_panels](https://polyhaven.com/a/concrete_panels) | 222 / 1.20 | Giedi towers, repeat 1, normal .35; local material tint #64564e |

Albedo is used on LOW/low30/MED/HIGH; normals only on MED/HIGH. Other original material colors, lightmaps, mesh UVs, lights, camera and geometry are preserved. Unselected materials from the research batch are excluded. The catalog is shared per scene, loads only for the relevant arena surfaces, and retains the existing cancellation, KTX2-to-JPEG and original-material fallback behavior.

The four new materials contain 16 files totaling **1,953,608 bytes**: KTX2 albedo + normal **553,511 bytes**; the four KTX2 albedos alone **279,752 bytes**. These are whole-catalog byte counts, not one-arena loading or GPU-memory figures. Paired JPEG files remain lazy fallback assets under the existing service worker policy.

### Original source provenance

Source URLs and SHA-256 values were recorded during the bounded acquisition; the acquisition verified the file API size and MD5 when supplied. The following raw sources are not included in the production assets.

#### rocky-ground

- alb: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/dry_ground_rocks/dry_ground_rocks_diff_1k.jpg — SHA-256 `491ac5be54859171730c620ad768a615f600b81ce00d83bbeab8a7aed7b199d8`, 826834 bytes, 1024×1024.
- nrm: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/dry_ground_rocks/dry_ground_rocks_nor_gl_1k.jpg — SHA-256 `0bba49a710d0d1f7497ac7c72db2f0ed622ed07397539ce2d5ba756bf5fb3051`, 1263934 bytes, 1024×1024.

#### layered-rock

- alb: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/cliff_side/cliff_side_diff_1k.jpg — SHA-256 `5c6858541108fc34e5726ecf4d8d942d6301155c489e7341619260f2909570c5`, 859756 bytes, 1024×1024.
- nrm: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/cliff_side/cliff_side_nor_gl_1k.jpg — SHA-256 `28583860810a7d6d8ffddeaaff463408fc580338fd5a92c67b058207e75375a3`, 1007837 bytes, 1024×1024.

#### industrial-concrete

- alb: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/concrete_floor_02/concrete_floor_02_diff_1k.jpg — SHA-256 `6db84a6d87dc50508b9d134d6fbd2b7e876b8081a5f43a118a249ca18de73af5`, 776097 bytes, 1024×1024.
- nrm: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/concrete_floor_02/concrete_floor_02_nor_gl_1k.jpg — SHA-256 `fcda391b57a816d646ae15544688be53790478da5cd48dbe514b3c6901415e61`, 192757 bytes, 1024×1024.

#### industrial-panel

- alb: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/concrete_panels/concrete_panels_diff_1k.jpg — SHA-256 `f7f9d5102b2daa199b42cae7d67d0b7a2977d98d80f45c302f93454224ebd140`, 702619 bytes, 1024×1024.
- nrm: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/concrete_panels/concrete_panels_nor_gl_1k.jpg — SHA-256 `c971054512ff5e5b7c98db866d6018160161071a730bdfee11cada2d3d5fbcb5`, 854539 bytes, 1024×1024.

### Exact production files

| File relative to `dev/assets/` | Bytes | SHA-256 | Encoder key |
| --- | ---: | --- | --- |
| tex/arena-rocky-ground-alb.jpg | 163206 | `67042f2b88b0d8564f7fab8d881b66f9942627495f6093e1ea70c3f5fd2e65a5` | — |
| ktx2/arena-rocky-ground-alb.ktx2 | 73111 | `8cfac583f9470ce3c710c319b5da15cbc20c02e4e43f6b827bd6ddbdbb48f98f` | `67042f2b88b0d856:6b051edff975ffdc` |
| tex/arena-rocky-ground-nrm.jpg | 337527 | `7ff27af6febfcf1e83646574bd8c4e007ca364fbaa2bd1e40ed2849afbe278d8` | — |
| ktx2/arena-rocky-ground-nrm.ktx2 | 82624 | `4f7fc7cea4c1166c05521b0bf71a2eba44041a0fd73fc43a6245de2b11c28cfe` | `7ff27af6febfcf1e:0ddb19a08df21942` |
| tex/arena-layered-rock-alb.jpg | 108932 | `e04428a772d391bd716e27ca04c52e4957f0cc6948dba97f3fb1256f757de4c0` | — |
| ktx2/arena-layered-rock-alb.ktx2 | 68319 | `550fb9bcc032c0b9ae2c81d67dcb6a10babdda8994b6c85cb1b31c1a50d45c86` | `e04428a772d391bd:6b051edff975ffdc` |
| tex/arena-layered-rock-nrm.jpg | 243233 | `93cebf204232e93bab4608c3c9f9064f35ca029ac052d0d713af617c33e0990e` | — |
| ktx2/arena-layered-rock-nrm.ktx2 | 87135 | `5bfea92517f64e922c33d87a72d53689da208fead33b5e2d34202939cd0a4578` | `93cebf204232e93b:0ddb19a08df21942` |
| tex/arena-industrial-concrete-alb.jpg | 174658 | `0c16f5f37a211c352e2728334e49e4da5b36b36d49c287ae81fddaf51c1844f0` | — |
| ktx2/arena-industrial-concrete-alb.ktx2 | 73668 | `453606346889e4917c98915dd73670bb857e3e0a5020c105067cc202b0dfefcd` | `0c16f5f37a211c35:6b051edff975ffdc` |
| tex/arena-industrial-concrete-nrm.jpg | 95678 | `ec8693fc6a290134d41f4feea3da1c69bba1ac35383b10ccb02df050e86305b2` | — |
| ktx2/arena-industrial-concrete-nrm.ktx2 | 57631 | `bad36c43c2ebd799f884d6c05dac66e67f2ea654c8dceabec61c1a8c24acb9b2` | `ec8693fc6a290134:0ddb19a08df21942` |
| tex/arena-industrial-panel-alb.jpg | 102756 | `df7ec933ec065a571da38f9e0fa3b4990282d7a7df176f3594cdabfd950d71e9` | — |
| ktx2/arena-industrial-panel-alb.ktx2 | 64654 | `7f8a0aa273cbc9076400860ed865a8f10c0796d54128b94e2892388875ac4ca4` | `df7ec933ec065a57:6b051edff975ffdc` |
| tex/arena-industrial-panel-nrm.jpg | 174107 | `90fd31a5ca2d42683bce4cef59ff25d47d9199fea06a53dd7d8d41becf266786` | — |
| ktx2/arena-industrial-panel-nrm.ktx2 | 46369 | `549e90c87d8d8eb16003eb5ccd2841fd63e4b358ca85c44c313f62de7bd80773` | `90fd31a5ca2d4268:0ddb19a08df21942` |

### Approval and evidence limits

The owner approved this four-material/five-arena selection on 2026-12-06 (Europe/Moscow), including the shown Giedi material tint. The owner also explicitly accepted the Giedi MED scene-texture count increase 37→41 (+10.81%) for this selected two-material layout. This is a count exception; it does not waive memory, drawing, lifecycle or compatibility checks. In research, Giedi MED texturePixels rose 4.8562% and draw/pass/viewport-pixel counters were unchanged. TexturePixels is an area proxy, not measured GPU bytes.

Research R1 completed all 14 arenas/17 combinations on each of LOW/MED/HIGH. Its original cache-control failures and the targeted R2 identity qualification remain recorded in their runs. R2 [47568399431](https://github.com/mryandexxx-spec/Dgoh-game/actions/runs/47568399431) succeeded for four affected cases. R1 HIGH completed with only Court restore-cache count loss; Court candidate materials are excluded. These runs are research evidence, not the final integrated build receipt. Final integration validation and physical iPhone Safari/PWA acceptance are separate.
