# Asset rights and distribution

The MIT license applies to original project code. It does **not** grant rights to Pokémon characters, names, trademarks, Stern artwork, source photographs, or derivative artwork. This is an unofficial fan project, with no claim of endorsement by Nintendo, Creatures, GAME FREAK, The Pokémon Company or Stern Pinball.

The project maintainer has confirmed that permission can be provided for public distribution of the existing bundled assets in this project's GitHub repository, hosted demo and offline download. Authorization documents have not been independently reviewed or reproduced in this repository. This notice is a record of that maintainer representation, not an assertion of official approval or a general asset license.

| Material | Files / implementation | Rights treatment |
| --- | --- | --- |
| Official Pokémon Pokédex illustrations | `pikachu.png`, `bulbasaur.png`, `squirtle.png`, `charmander.png`, `meowth.png` | Rights remain with the relevant Pokémon rights holders; excluded from MIT; no standalone reuse license is granted here. |
| Stern source image and source-derived playfield artwork | `playfield.webp`, `playfield-clean.png`, `playfield-print-reconstruction.png`, `revised-direction.png`, photo-sampled regions in `PlayfieldPrint.ts` | Official/source-derived material; excluded from MIT. AI editing does not remove the underlying rights. |
| Original environment plates | `scene-lake.png`, `scene-mountain.png`, `scene-rocket.png` | Generated for this project from environment-only prompts. Bundled as project artwork; no separate asset reuse license is granted. |
| Adventure badge | `adventure-badge.svg` | Project artwork; no separate asset reuse license is granted. |
| Recorded Chinese narration | `audio/*.mp3`, with text and provenance in `audio/manifest.json` | Generated with Microsoft Edge online speech through edge-tts, voice `zh-CN-XiaoxiaoNeural`. Excluded from MIT; no separate recording reuse license is granted. Not original machine or character recordings. |
| Procedural music and contact/event sound synthesis | `src/audio.ts`, `src/arcadeSynth.ts` | Original source code under MIT. |
| Procedural models and ball texture | `src/TableModels.ts`, `src/PikachuModel.ts`, `src/PokeBall.ts` | Original implementation code under MIT. Character, product-design and trademark rights are not transferred by that code license. |
| DSEG score font | `fonts/score.woff2` | SIL Open Font License 1.1, © keshikan. Original font license is bundled; the font is not MIT. |

For a fork or a new project, check the applicable asset rights before publishing builds. The code license alone does not authorize redistribution of the third-party assets. The public source URLs and production details are in [public/assets/SOURCES.md](public/assets/SOURCES.md).

## 中文说明

原创代码采用 MIT；宝可梦角色、名称、商标、Stern 台面图片和基于这些材料编辑或重建的画面不在 MIT 范围内。项目维护者已表示能够提供当前素材用于本项目 GitHub 仓库、在线试玩和离线下载的公开分发授权；本仓库未公开授权文书，也未独立核验这些文书。此记录不等于官方背书，也不向其他项目授予素材再许可。

原创环境背景、徽章与语音随本项目交付，不另行授予独立素材复用许可；字体和软件依赖保留各自许可证。需要复用代码制作新主题时，应替换素材或自行确认相应授权。
