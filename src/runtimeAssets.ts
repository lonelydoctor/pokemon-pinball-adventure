// Explicit reachable assets: dynamic chapter scenes and narration must remain visible to the bundler.
import bulbasaur from '../public/assets/bulbasaur.png?url';
import pikachu from '../public/assets/pikachu.png?url';
import squirtle from '../public/assets/squirtle.png?url';
import charmander from '../public/assets/charmander.png?url';
import meowth from '../public/assets/meowth.png?url';
import badge from '../public/assets/adventure-badge.svg?url';
import board from '../public/assets/playfield-print-reconstruction.png?url';
import print from '../public/assets/playfield.webp?url';
import sceneLake from '../public/assets/scene-lake.png?url';
import sceneMountain from '../public/assets/scene-mountain.png?url';
import sceneRocket from '../public/assets/scene-rocket.png?url';
import forestIntro from '../public/assets/audio/forest-intro.mp3?url';
import forestEnd from '../public/assets/audio/forest-end.mp3?url';
import lakeIntro from '../public/assets/audio/lake-intro.mp3?url';
import lakeEnd from '../public/assets/audio/lake-end.mp3?url';
import mountainIntro from '../public/assets/audio/mountain-intro.mp3?url';
import mountainEnd from '../public/assets/audio/mountain-end.mp3?url';
import rocketIntro from '../public/assets/audio/rocket-intro.mp3?url';
import rocketEnd from '../public/assets/audio/rocket-end.mp3?url';
import forestDiscovered from '../public/assets/audio/forest-discovered.mp3?url';
import forestCatch from '../public/assets/audio/forest-catch.mp3?url';
import lakeTrained from '../public/assets/audio/lake-trained.mp3?url';
import lakePaired from '../public/assets/audio/lake-paired.mp3?url';
import mountainScouted from '../public/assets/audio/mountain-scouted.mp3?url';
import mountainChallenge from '../public/assets/audio/mountain-challenge.mp3?url';
import rocketQualified from '../public/assets/audio/rocket-qualified.mp3?url';
import rocketMultiball from '../public/assets/audio/rocket-multiball.mp3?url';
import rocketCapture from '../public/assets/audio/rocket-capture.mp3?url';

const assets: Readonly<Record<string, string>> = {
  '/assets/bulbasaur.png': bulbasaur, '/assets/pikachu.png': pikachu,
  '/assets/squirtle.png': squirtle, '/assets/charmander.png': charmander,
  '/assets/meowth.png': meowth, '/assets/adventure-badge.svg': badge,
  '/assets/playfield-print-reconstruction.png': board, '/assets/playfield.webp': print,
  '/assets/scene-lake.png': sceneLake, '/assets/scene-mountain.png': sceneMountain, '/assets/scene-rocket.png': sceneRocket,
  '/assets/audio/forest-intro.mp3': forestIntro, '/assets/audio/forest-end.mp3': forestEnd,
  '/assets/audio/lake-intro.mp3': lakeIntro, '/assets/audio/lake-end.mp3': lakeEnd,
  '/assets/audio/mountain-intro.mp3': mountainIntro, '/assets/audio/mountain-end.mp3': mountainEnd,
  '/assets/audio/rocket-intro.mp3': rocketIntro, '/assets/audio/rocket-end.mp3': rocketEnd,
  '/assets/audio/forest-discovered.mp3': forestDiscovered, '/assets/audio/forest-catch.mp3': forestCatch,
  '/assets/audio/lake-trained.mp3': lakeTrained, '/assets/audio/lake-paired.mp3': lakePaired,
  '/assets/audio/mountain-scouted.mp3': mountainScouted, '/assets/audio/mountain-challenge.mp3': mountainChallenge,
  '/assets/audio/rocket-qualified.mp3': rocketQualified, '/assets/audio/rocket-multiball.mp3': rocketMultiball,
  '/assets/audio/rocket-capture.mp3': rocketCapture,
};
export function assetUrl(path: string): string {
  const url = assets[path];
  if (!url) throw new Error(`Unregistered runtime asset: ${path}`);
  return url;
}
