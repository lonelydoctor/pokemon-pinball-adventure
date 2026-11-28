# Pokémon · Pinball Adventure

**English** · [简体中文](README.zh-CN.md)

**A 3D Pokémon pinball adventure that runs offline in one HTML file.**

[![CI and demo deployment](https://github.com/lonelydoctor/pokemon-pinball-adventure/actions/workflows/pages.yml/badge.svg?branch=main)](https://github.com/lonelydoctor/pokemon-pinball-adventure/actions/workflows/pages.yml)
[![Latest release](https://img.shields.io/github/v/release/lonelydoctor/pokemon-pinball-adventure?label=release&color=d6b45c)](https://github.com/lonelydoctor/pokemon-pinball-adventure/releases/latest)
[![Code license: MIT](https://img.shields.io/badge/code-MIT-31596b)](LICENSE)

**[Play in your browser](https://lonelydoctor.github.io/pokemon-pinball-adventure/play/)** · **[Download offline](https://github.com/lonelydoctor/pokemon-pinball-adventure/releases/latest)** · **[Explore the implementation](#learn-from-the-code)**

![Real gameplay: launch a Poké Ball, use the flippers and score points](docs/media/gameplay.gif)

*Recorded from the published v0.1.0 game at normal speed with launch-button and keyboard input. [Watch the MP4](docs/media/gameplay.mp4).*

Play the browser demo without an account, or download a single HTML file containing the scripts, images, Chinese narration, score font and Rapier WebAssembly. The downloaded game runs without Node.js, a local server or a CDN.

Built with Three.js and Rapier, the game has four chapters on one table. The red-and-white Poké Ball follows a rigid body's rotation in a fixed 240 Hz simulation. Rendering and collision use the same table geometry, so you can inspect how the visible ramps, rails and flippers connect to the physics.

The game is designed for **desktop keyboard play**. Its interface and story are in **Simplified Chinese**, with English controls and developer documentation below. This is an unofficial fan project; the original code is MIT licensed and the bundled assets retain separate rights.

## Learn from the code

| What to explore | Start here |
| --- | --- |
| Use the same table definition for rendering and collision | [`geometry.ts`](src/geometry.ts), [`TableScene.ts`](src/TableScene.ts) |
| Run a fixed-step 3D simulation with rotating flipper joints and semantic shot events | [`physics.ts`](src/physics.ts), [`GameController.ts`](src/GameController.ts) |
| Package WebAssembly, dynamic images, narration and fonts into one offline HTML | [`runtimeAssets.ts`](src/runtimeAssets.ts), [`build-offline.mjs`](scripts/build-offline.mjs) |
| Keep chapter progress and move it between browser origins with JSON backups | [`save.ts`](src/save.ts), [`backupTransfer.ts`](src/backupTransfer.ts) |

The [implementation guide](docs/ARCHITECTURE.md) includes the module map and a small bumper-tuning example. This is a working game implementation, not a general-purpose table editor.

## What you can play

- **Four chapters:** forest, lakeshore, mountain and Team Rocket, with different objectives on the same table.
- **Multiball and combos:** follow the chapter objectives, collect companions and revisit completed endings and the final badge.
- **Manual launch and practice:** choose launch power or hold Space; try free, left-ramp and right-ramp practice without changing campaign progress.
- **Local saves and audio controls:** JSON backups, separate music/effects/narration volumes, subtitles and reduced animation.

## Controls

| Key | Action |
| --- | --- |
| Hold `Space`, then release | Charge and launch |
| `←` / `→`, or `Z` / `/` | Left / right flipper |
| `X` / `.` / `↑` | Nudge left / right / up; excessive nudging triggers Tilt |
| `Esc` | Pause / resume |

You can also choose 10–100% launch power and click the launch button. Each chapter gives you three balls. After a drain, launch the next ball manually. A weak shot that returns to the shooter lane can be relaunched without losing a ball. Mobile controls are not implemented.

## Offline play and saves

Download the ZIP from [Releases](https://github.com/lonelydoctor/pokemon-pinball-adventure/releases/latest), extract it and open `Pinball-Adventure.html`. The ZIP includes license notices; the standalone HTML also preserves software license text. The [project page](https://lonelydoctor.github.io/pokemon-pinball-adventure/) offers the HTML separately and includes SHA-256 checksums.

Chapters, collection progress, high scores and settings stay in the current browser origin. A chapter's current run restarts when the page is reopened. Export a JSON backup in Settings before moving the file or changing browsers, then import it in the destination version. The online demo and a local file do not automatically share saves. Local-file storage support varies by browser; the HTML itself is never updated with your save.

## Run locally

Requires Node.js 22.12 or later.

```sh
npm ci
npm run dev
```

Build the web demo, offline HTML and ZIP from the same source:

```sh
npm run build:release
```

Outputs are in `dist/site/` and `offline/`. The offline directory contains the HTML, the versioned ZIP and `SHA256SUMS`.

```sh
npm run typecheck
npm test
npm run test:sites
npm run test:offline
npm run verify:release
```

Run the build before checks that inspect generated files. Pushes to `main` deploy Pages through GitHub Actions; `v*` tags publish offline release attachments. For a fork, set Settings → Pages → Source to GitHub Actions. `npm run build` retains the standard web and Sites-compatible output.

## Feedback and reuse

If this game or its implementation is useful to you, **star the repository to find it again**. For a stuck ball or control issue, [open an issue](https://github.com/lonelydoctor/pokemon-pinball-adventure/issues) with your browser, launch power and steps to reproduce it. Please identify any practice-mode recording as practice.

## Scope and asset rights

The table is based on Stern Pokémon Home Edition Plus and adapted for desktop play. Dimensions, physical parameters and some visual details are estimates from reference material. It is not an official simulator or a 1:1 reproduction.

**Original code is [MIT licensed](LICENSE). Pokémon and Stern assets are excluded from MIT.** Fonts, libraries, images, procedural character models, narration and documentation media have separate terms in [asset rights](ASSET_LICENSES.md), [third-party notices](THIRD_PARTY_NOTICES.md) and [asset sources](public/assets/SOURCES.md). Replace the assets or confirm the relevant permissions before publishing another project based on this code.

This unofficial fan project does not claim affiliation with or endorsement by Nintendo, Creatures, GAME FREAK, The Pokémon Company or Stern Pinball.
