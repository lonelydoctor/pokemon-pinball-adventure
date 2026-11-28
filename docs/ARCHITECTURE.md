# Implementation guide / 实现说明

The game has one physical table and four chapter rule sets. Rendering and physics share geometry; chapter rules consume semantic shot events.

```mermaid
flowchart LR
  Geometry[geometry.ts] --> Physics[physics.ts · Rapier]
  Geometry --> Scene[TableScene / TableModels]
  Input[Keyboard / launch control] --> Controller[GameController]
  Controller --> Physics
  Physics -->|ShotEvent| Rules[story.ts]
  Rules --> Controller
  Controller --> UI[App / objectives / scene]
  Controller --> Save[save.ts / JSON backup]
  Controller --> Audio[audio.ts / arcadeSynth.ts]
```

| Module | Responsibility |
| --- | --- |
| `geometry.ts` | Table dimensions, tracks, walls, targets, flippers and physical parameters. `trackEdges` samples the same ramp surfaces for rendering and collision. |
| `physics.ts` | Rapier world, fixed 1/240-second steps, ball contacts, rotating flipper joints and semantic shot events. |
| `PokeBall.ts` | Procedural red/white surface texture. A mesh keeps the physical sphere radius and follows its body's position and quaternion. |
| `story.ts`, `theme.ts` | Chapter requirements, scoring and presentation content. Chapter identities are explicit stable IDs. |
| `GameController.ts` | Input, lifecycle, manual launches, practice isolation, rules, audio and persistence. |
| `save.ts`, `backupTransfer.ts` | Versioned save data and validated JSON import/merge/export. Chapter-internal runs restart on reopening. |
| `PresentationClock.ts`, `tablePresentation.ts` | Pausable effects clock and rule-driven lamp/feedback state. |
| `runtimeAssets.ts` | Explicit registry for dynamic portraits, scenes and narration so the bundler can embed every runtime asset. |
| `scripts/build-offline.mjs` | One classic IIFE script with inline CSS, assets and WASM; embeds software license notices. |
| `scripts/prepare-release.mjs` | Pages landing page, playable build, offline ZIP and SHA-256 checksums. |

## A small modification

To tune how a bumper responds, change its `physical` entry in `geometry.ts`. The displayed and physical bumper still share the same position. To change track shape, edit the track's points and inspect both the rendered track and the collision overlay in Settings.

Run `npm test` and `npm run typecheck`, then use `npm run dev` to try real shots. Rebuild the offline and hosted versions together with `npm run build:release`. A rendering screenshot does not establish that a new shot route is playable.

## 中文

本作是一张球台上的四章任务。`geometry.ts` 同时提供显示和碰撞几何，`physics.ts` 运行真实物理，`story.ts` 接收稳定语义事件后推进任务；`GameController.ts` 连接输入、球局、音效与存档。

想做一个小改造，可以先调整 `geometry.ts` 中某个弹跳器的 `physical` 参数，再用设置里的碰撞线核对显示和物理是否一致。修改坡道时同时验证真实球路。规则测试和静态画面各有用途，不能互相替代。

离线版本通过明确资源注册表把动态图片、语音和 WASM 打进单 HTML；标准网页和单文件产物由同一份源码构建。代码已有模块分层，但它仍是当前作品的实现，并不是通用球台编辑器。
