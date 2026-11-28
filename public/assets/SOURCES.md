# Asset sources

Sources are provenance records, not licenses. See [ASSET_LICENSES.md](../../ASSET_LICENSES.md) for distribution scope and exclusions from the code license.

| Files / implementation | Source and production |
| --- | --- |
| playfield.webp | Stern official Pokémon Home Edition Plus playfield photograph: https://site-assets.plasmic.app/bf2c5d7a69e0560a730c1a770f6d8194.webp . Product reference: https://www.sternpinball.com/game/pokemon/home-edition/ . |
| playfield-clean.png | AI edit of the official playfield photograph to remove static flippers. Source-derived, not original or freely licensed artwork. |
| playfield-print-reconstruction.png | AI-assisted approximate flat-print reconstruction from the cleaned official image. Hidden artwork is generated; this is not a Stern production print or an exact restoration. |
| revised-direction.png | AI-generated direction image based on the project owner's Costco photograph and Stern references. A crop is used for the forest story panel. Source-derived; not independent character art. |
| pikachu.png, bulbasaur.png, squirtle.png, charmander.png, meowth.png | Official Pokémon Pokédex artwork: https://www.pokemon.com/static-assets/content-assets/cms2/img/pokedex/full/{025,001,007,004,052}.png . |
| scene-lake.png, scene-mountain.png, scene-rocket.png | Original AI-generated environment plates made for this project with image_gen. Prompts described a lakeshore, mountain path and twilight desert arena, without characters, logos or UI. Existing character PNGs are layered over them at runtime. |
| adventure-badge.svg | Project-created vector badge. |
| audio/*.mp3 | Mandarin narration generated using edge-tts 7.3.1 and zh-CN-XiaoxiaoNeural, then normalized and bundled. Text, duration and voice provenance are in audio/manifest.json. These are not machine or character recordings. |
| fonts/score.woff2 | DSEG7 Classic Bold from dseg / keshikan: https://github.com/keshikan/DSEG . SIL Open Font License 1.1; original notice in fonts/LICENSE.txt. |
| src/TableModels.ts, src/PikachuModel.ts | Procedural Three.js models estimated from official photographs and manual diagrams; no external 3D model downloads. Implementation code is original; depicted character/product rights remain separate. |
| src/PlayfieldPrint.ts | Samples visible regions of the original photograph as clipped 3D material. This remains use of the original artwork. |
| src/PokeBall.ts | Project-created procedural surface texture. The red/white ball follows the Rapier body's quaternion without changing its collision radius. Character/trademark rights are not conveyed by the code license. |
| src/audio.ts, src/arcadeSynth.ts | Original procedural music and PCM sound synthesis; no third-party sound samples. |

Table dimensions, contact parameters and sculptural proportions were estimated rather than measured from CAD. This is an adapted fan implementation, not an official reconstruction.
