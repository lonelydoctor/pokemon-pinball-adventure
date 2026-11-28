# Pokémon · Pinball Adventure

**English** · [简体中文](README.zh-CN.md)

A 3D pinball fan adventure for desktop browsers. Launch a Poké Ball, work the flippers, and complete four chapters on one table.

**[Play online](https://lonelydoctor.github.io/pokemon-pinball-adventure/play/)** · **[Download offline](https://github.com/lonelydoctor/pokemon-pinball-adventure/releases/latest)** · [Project page](https://lonelydoctor.github.io/pokemon-pinball-adventure/)

![Game screenshot showing the Poké Ball and adventure interface](docs/preview.png)

## What you can play

- **Four adventure chapters:** forest, lakeshore, mountain and Team Rocket, with multiball, combos, a companion collection and a badge replay.
- **3D physics:** Three.js rendering and Rapier at a fixed 240 Hz. Rendering and collision use the same table geometry.
- **Launch control and practice:** choose power with a slider or hold Space. Launch each new ball manually. Free, left-ramp and right-ramp practice leave campaign progress unchanged.
- **One offline file:** a single HTML includes code, images, Chinese narration, fonts and WASM. Playing requires no Node.js, local server or CDN.

The game interface and story are in Simplified Chinese; documentation is available in English and Chinese. The game is designed for desktop keyboard play. Mobile controls are not implemented.

## Controls and saves

| Key | Action |
| --- | --- |
| Hold `Space`, then release | Charge and launch |
| `←` / `→`, or `Z` / `/` | Left / right flipper |
| `X` / `.` / `↑` | Nudge left / right / up; excessive nudging triggers Tilt |
| `Esc` | Pause / resume |

You can also choose 10–100% launch power and click the launch button. Each chapter gives you three balls. A weak launch that returns to the shooter lane can be relaunched without losing a ball.

Download the ZIP from [Releases](https://github.com/lonelydoctor/pokemon-pinball-adventure/releases/latest), extract it, and open `Pinball-Adventure.html`. The ZIP includes license notices; the standalone HTML also preserves software license text. The download page provides the HTML separately and includes `SHA256SUMS`.

Chapters, collection progress, high scores and settings are stored in the current browser origin. A chapter's current run restarts when the page is reopened. The online demo and a local file do not automatically share saves. Export a JSON backup in Settings before moving the file or changing browsers, then import it in the destination version. Local-file storage support varies by browser; the HTML file itself is never updated with your save.

## Local development

Requires Node.js 22.12 or later.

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

| Output path | Contents |
| --- | --- |
| `dist/site/` | GitHub Pages project page, playable game and downloads |
| `offline/Pinball-Adventure.html` | Self-contained offline game |
| `offline/Pokemon-Pinball-Adventure-v0.1.0.zip` | Download bundle with license notices |
| `offline/SHA256SUMS` | SHA-256 checksums for the HTML and ZIP |

Pushes to `main` deploy Pages through GitHub Actions. A `v*` tag builds and publishes offline release attachments. For a new fork, set Settings → Pages → Source to GitHub Actions. `npm run build` retains the standard web and Sites-compatible output.

## Implementation and scope

Start with the [implementation guide](docs/ARCHITECTURE.md). Table geometry is in [`src/geometry.ts`](src/geometry.ts), physics in [`src/physics.ts`](src/physics.ts), chapter rules in [`src/story.ts`](src/story.ts), and the ball texture in [`src/PokeBall.ts`](src/PokeBall.ts).

The table is based on Stern Pokémon Home Edition Plus and adapted for desktop play. Dimensions, physical parameters and some visual details are estimates from reference material. This is not an official simulator or a 1:1 reproduction. All four chapters share one table; this repository is not a general-purpose table editor. Rule tests, real-ball checks and development fixtures establish different things; they are not a claim of a complete natural playthrough of all four chapters.

## License and assets

**Original code is [MIT licensed](LICENSE). Pokémon and Stern assets are excluded from MIT.** The scope for fonts, libraries, images, procedural character models and narration is documented in [asset rights](ASSET_LICENSES.md), [third-party notices](THIRD_PARTY_NOTICES.md) and [asset sources](public/assets/SOURCES.md). Replace the assets or confirm the relevant permissions before using the code in another published project.

This is an unofficial fan project. It does not claim affiliation with or endorsement by Nintendo, Creatures, GAME FREAK, The Pokémon Company or Stern Pinball.
