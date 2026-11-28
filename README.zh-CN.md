# 宝可梦 · 弹珠冒险

[English](README.md) · **简体中文**

**一份 HTML，即可离线游玩的 3D 宝可梦弹珠冒险。**

[![CI 与试玩部署](https://github.com/lonelydoctor/pokemon-pinball-adventure/actions/workflows/pages.yml/badge.svg?branch=main)](https://github.com/lonelydoctor/pokemon-pinball-adventure/actions/workflows/pages.yml)
[![最新版本](https://img.shields.io/github/v/release/lonelydoctor/pokemon-pinball-adventure?label=release&color=d6b45c)](https://github.com/lonelydoctor/pokemon-pinball-adventure/releases/latest)
[![代码许可：MIT](https://img.shields.io/badge/code-MIT-31596b)](LICENSE)

**[在线试玩](https://lonelydoctor.github.io/pokemon-pinball-adventure/play/)** · **[离线下载](https://github.com/lonelydoctor/pokemon-pinball-adventure/releases/latest)** · **[阅读实现](#从代码里可以学到什么)**

![真实实玩：发射精灵球、控制挡板并获得分数](docs/media/gameplay.gif)

*正式 v0.1.0 版本原速实录，使用发球按钮和键盘操作。[观看 MP4](docs/media/gameplay.mp4)。*

无需账号，直接在浏览器里玩；也可下载自含脚本、图片、中文语音、分数字体和 Rapier WebAssembly 的单 HTML。离线游玩不需要 Node.js、本地服务或 CDN。

本作使用 Three.js 和 Rapier，在同一张球台上提供四章冒险。红白精灵球随真实刚体转动，物理固定以 240 Hz 步进。渲染与碰撞读取同一份球台几何，可以直接查看坡道、导轨和挡板的外观怎样对应物理。

游戏面向**桌面键盘操作**，界面与剧情为**简体中文**，文档提供中英文。本作是非官方同人项目；原创代码采用 MIT，随附素材保留各自权利。

## 从代码里可以学到什么

| 想了解什么 | 从哪里开始 |
| --- | --- |
| 让渲染和碰撞共用一份球台定义 | [`geometry.ts`](src/geometry.ts)、[`TableScene.ts`](src/TableScene.ts) |
| 固定步进的 3D 物理、挡板关节和语义命中事件 | [`physics.ts`](src/physics.ts)、[`GameController.ts`](src/GameController.ts) |
| 把 WebAssembly、动态图片、语音与字体打进一个离线 HTML | [`runtimeAssets.ts`](src/runtimeAssets.ts)、[`build-offline.mjs`](scripts/build-offline.mjs) |
| 保存章节，并用 JSON 在不同浏览器来源间迁移 | [`save.ts`](src/save.ts)、[`backupTransfer.ts`](src/backupTransfer.ts) |

[实现说明](docs/ARCHITECTURE.md) 包含模块关系和一个弹跳器调参示例。本仓库是一款完整游戏的实现，不是通用球台编辑器。

## 可以玩什么

- **四章任务**：森林初遇、湖畔训练、山地挑战、火箭队，同一张球台上的不同目标。
- **多球与连击**：跟随章节目标，收集伙伴，回看已完成的尾声和最终徽章。
- **人工发球与练习**：选择力度或按住空格蓄力；自由、左坡道、右坡道练习不改变正式进度。
- **本地存档与音画设置**：JSON 备份、独立音乐/音效/语音音量、字幕与减少动画。

## 操作

| 按键 | 功能 |
| --- | --- |
| 按住 `Space` 后松开 | 蓄力发球 |
| `←` / `→`，或 `Z` / `/` | 左 / 右挡板 |
| `X` / `.` / `↑` | 向左 / 右 / 上轻推；过度轻推会触发 Tilt |
| `Esc` | 暂停 / 继续 |

也可选择 10–100% 力度后点击发球按钮。每章三颗球，真正丢球后需要再次手动发射；弱发原球回到发射槽后可重新发射，不扣球。移动端未适配。

## 离线游玩与存档

从 [Releases](https://github.com/lonelydoctor/pokemon-pinball-adventure/releases/latest) 下载 ZIP，解压后打开 `Pinball-Adventure.html`。ZIP 附带许可说明；单 HTML 内也保留软件许可文本。[项目主页](https://lonelydoctor.github.io/pokemon-pinball-adventure/) 同时提供单 HTML 和 SHA-256 校验文件。

章节、图鉴、最高分和设置保存在当前浏览器来源中；章内球局在重开后重新开始。移动文件或换浏览器前，在设置中导出 JSON 备份，再在目标版本导入。在线版与离线文件不会自动共享存档；浏览器对本地文件保存的支持可能不同，HTML 本身不会写入存档。

## 本地开发

需要 Node.js 22.12 或更高版本。

```sh
npm ci
npm run dev
```

从同一份源码构建网页、离线 HTML 与 ZIP：

```sh
npm run build:release
```

网页产物在 `dist/site/`；`offline/` 包含单 HTML、带版本号的 ZIP 与 `SHA256SUMS`。

```sh
npm run typecheck
npm test
npm run test:sites
npm run test:offline
npm run verify:release
```

检查生成文件前需先构建。`main` 推送通过 GitHub Actions 部署 Pages，`v*` 标签发布离线附件。Fork 后需在 Settings → Pages 将来源设为 GitHub Actions。`npm run build` 保留标准网页与 Sites 兼容构建。

## 反馈与复用

如果这款游戏或它的实现对你有帮助，欢迎 **Star 收藏，方便下次找到**。遇到卡球或操作问题时，可[提交 Issue](https://github.com/lonelydoctor/pokemon-pinball-adventure/issues)，附上浏览器、发球力度和复现步骤；练习模式的录制请注明模式。

## 实现范围与素材权利

球台参考 Stern Pokémon Home Edition Plus，并针对桌面游玩改编。尺寸、动力与部分外观由资料估算，不是官方模拟器或 1:1 复刻。

**原创代码采用 [MIT](LICENSE)；宝可梦与 Stern 素材不在 MIT 范围内。** 字体、依赖、图片、程序角色造型、语音与文档媒体分别记录在[素材权利](ASSET_LICENSES.md)、[第三方声明](THIRD_PARTY_NOTICES.md)和[素材来源](public/assets/SOURCES.md)。复用代码发布新项目时，请替换素材或自行确认相应授权。

本作是非官方同人项目，不宣称与任天堂、Creatures、GAME FREAK、The Pokémon Company 或 Stern Pinball 存在合作或背书关系。
