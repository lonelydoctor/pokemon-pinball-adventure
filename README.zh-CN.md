# 宝可梦 · 弹珠冒险

[English](README.md) · **简体中文**

一款桌面浏览器里的 3D 弹珠同人冒险。发射精灵球、控制挡板，在同一张球台上完成四章任务。

**[在线试玩](https://lonelydoctor.github.io/pokemon-pinball-adventure/play/)** · **[离线下载](https://github.com/lonelydoctor/pokemon-pinball-adventure/releases/latest)** · [项目主页](https://lonelydoctor.github.io/pokemon-pinball-adventure/)

![正式游戏画面，精灵球与四章冒险界面](docs/preview.png)

## 可以玩什么

- **四章冒险**：森林初遇、湖畔训练、山地挑战、火箭队。包含多球、连击、伙伴图鉴和徽章回看。
- **真实 3D 物理**：Three.js 显示，Rapier 固定 240 Hz 步进；模型与碰撞读取同一份球台几何。
- **可调力度与练习**：滑杆或空格蓄力，真丢球后手动发射；自由、左坡道和右坡道练习不改变正式进度。
- **离线单文件**：一个 HTML 包含代码、图片、中文语音、字体和 WASM。游玩不需要 Node.js、本地服务或 CDN。

游戏界面与剧情为简体中文；文档提供中英文。面向桌面键盘操作，移动端未适配。

## 操作与存档

| 按键 | 功能 |
| --- | --- |
| 按住 `Space` 后松开 | 蓄力发球 |
| `←` / `→`，或 `Z` / `/` | 左 / 右挡板 |
| `X` / `.` / `↑` | 向左 / 右 / 上轻推；过度轻推会触发 Tilt |
| `Esc` | 暂停 / 继续 |

也可选择 10–100% 力度后点击发球按钮。每章三颗球；弱发原球回到发射槽后可重新发射，不扣球。

从 [Releases](https://github.com/lonelydoctor/pokemon-pinball-adventure/releases/latest) 下载 ZIP，解压后双击 `Pinball-Adventure.html`。ZIP 附带许可说明；单 HTML 内也保留软件许可文本。下载页同时提供单 HTML 和 `SHA256SUMS`。

章节、图鉴、最高分和设置保存在当前浏览器来源中；章内球局在重开后重新开始。在线版与离线文件不会自动共享存档。移动文件或换浏览器前，在设置中导出 JSON 备份，再在目标版本导入。浏览器对本地文件保存的支持可能不同，HTML 文件本身不会写入存档。

## 本地开发

需要 Node.js 22.12 或更高版本。

```sh
npm ci
npm run dev
```

```sh
npm run typecheck
npm test
npm run build:release
npm run test:sites
npm run test:offline
npm run verify:release
```

| 生成路径 | 内容 |
| --- | --- |
| `dist/site/` | GitHub Pages 主页、在线游戏和下载文件 |
| `offline/Pinball-Adventure.html` | 自含离线单文件 |
| `offline/Pokemon-Pinball-Adventure-v0.1.0.zip` | 带许可说明的下载包 |
| `offline/SHA256SUMS` | HTML 与 ZIP 的 SHA-256 校验 |

`main` 分支推送通过 GitHub Actions 部署 Pages；`v*` 标签构建并发布离线附件。首次使用需要在仓库 Settings → Pages 将来源设为 GitHub Actions。`npm run build` 保留标准网页与 Sites 兼容构建。

## 实现与范围

从 [实现说明](docs/ARCHITECTURE.md) 开始阅读。球台几何在 [`src/geometry.ts`](src/geometry.ts)，物理在 [`src/physics.ts`](src/physics.ts)，任务规则在 [`src/story.ts`](src/story.ts)，精灵球纹理在 [`src/PokeBall.ts`](src/PokeBall.ts)。

球台参考 Stern Pokémon Home Edition Plus，并针对桌面游玩改编。尺寸、动力与部分外观由资料估算，不是官方模拟器或 1:1 复刻。四章使用同一张球台；本仓库不是通用球台编辑器。规则测试、真实球局检查和开发状态样例分别证明各自范围，不宣称已完成自然四章通关。

## 许可与素材

**原创代码采用 [MIT](LICENSE)；宝可梦与 Stern 素材不在 MIT 范围内。** 字体、依赖、图片、程序角色造型与语音的范围分别记录在 [素材许可说明](ASSET_LICENSES.md)、[第三方声明](THIRD_PARTY_NOTICES.md) 和 [素材来源](public/assets/SOURCES.md)。复用代码制作新项目时，请替换素材或自行确认相应授权。

本作是非官方同人项目，不宣称与任天堂、Creatures、GAME FREAK、The Pokémon Company 或 Stern Pinball 存在合作或背书关系。
