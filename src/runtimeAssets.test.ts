import {describe,it,expect} from 'vitest';
import {assetUrl} from './runtimeAssets';
import {theme} from './theme';
describe('explicit reachable dynamic media',()=>{
 it('resolves all four stable chapter portraits and both narration branches, and fails closed for unregistered resources',()=>{
  for(const chapter of theme.chapters){
   expect(assetUrl(chapter.portrait)).toBeTruthy();
   for(const ending of ['intro','end'])expect(assetUrl(`/assets/audio/${chapter.id}-${ending}.mp3`)).toContain(`${chapter.id}-${ending}`);
  }
  for(const scene of ['lake','mountain','rocket'])expect(assetUrl(`/assets/scene-${scene}.png`)).toBeTruthy();
  for(const cue of ['forest-discovered','forest-catch','lake-trained','lake-paired','mountain-scouted','mountain-challenge','rocket-qualified','rocket-multiball','rocket-capture'])expect(assetUrl(`/assets/audio/${cue}.mp3`)).toContain(`${cue}`);
  expect(()=>assetUrl('/assets/audio/unknown-intro.mp3')).toThrow('Unregistered');
 });
});
