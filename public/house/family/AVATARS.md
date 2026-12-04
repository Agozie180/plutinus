# Family avatar setup

The five self-contained GLB files are installed alongside `avatars.json` in `public/house/family/`.

| Character | Filename | In-game height |
| --- | --- | --- |
| Eli | `eli.glb` | 1.38 m |
| Mom | `mom.glb` | 1.64 m |
| Dad | `dad.glb` | 1.76 m |
| Grandma | `grandma.glb` | 1.57 m |
| Grandpa | `grandpa.glb` | 1.68 m |

Set each installed slot in `avatars.json` to an object with its filename. For example, `"mom": { "file": "mom.glb" }`. A slot set to `null` uses the existing in-game character. A missing, broken, or incompatible model also uses that character. The installed Rocketbox models use embedded color and normal textures and retain the facial shapes used by the game. See [model credits](CREDITS.md).

## Export settings

- Export a full-body, clothed, skinned glTF 2.0 character with Y up, +Z forward, and a neutral arm and leg bind pose. Use `"yaw": 180` in a slot for a model facing −Z. The game grounds and scales the model to the character's existing position and height.
- The loader supports Rocketbox `Bip01`, Ready Player Me, and Mixamo-style bones. The rig needs `Head`, `Spine` or `Chest`, and bilateral upper arm, forearm, hand, thigh, shin, and foot bones. Optional eye bones enable eye tracking.
- Include `eyeBlinkLeft` and `eyeBlinkRight` (or a unified `blink`) and Oculus-style morphs such as `viseme_aa`, `viseme_PP`, and `viseme_OU`. The dialogue text drives these shapes. An ARKit `jawOpen` target can supply simple mouth movement when visemes are absent. Imported animation clips are optional because the game drives the rig.
- Label the materials or meshes by purpose, such as `Skin`, `Hair`, and `Outfit_Top`. Give hair card textures an alpha channel. Embedded skin and fabric normal maps are preferred.
- Export meshes with `KHR_draco_mesh_compression` and use `KHR_texture_basisu` with KTX2 for larger textures. Standard embedded PNG, JPEG, and WebP textures also load. Keep each character to a small number of materials and aim for 1K–2K textures. Draco and Basis decoders are served by the Vite build.

The desktop rendering path uses the CC0 [Small Empty Room 1 HDRI](https://polyhaven.com/a/small_empty_room_1) from Poly Haven, PCF shadows, half-resolution ambient occlusion, bloom, and SMAA. Post-processing scales back when frames run slowly and is skipped on touch-first devices and software WebGL.
