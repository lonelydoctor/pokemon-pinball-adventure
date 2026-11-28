import {describe,it,expect} from 'vitest';
import {effectKinds,synthesizeSound,renderSoundBus,encodeWav,contactMaterial,type SoundKind} from './arcadeSynth';
const fingerprint=(v:Float32Array)=>{let hash=2166136261;for(const byte of new Uint8Array(v.buffer)){hash=Math.imul(hash^byte,16777619);}return `${v.length}:${hash>>>0}`;};
const rms=(v:Float32Array)=>Math.sqrt(v.reduce((sum,x)=>sum+x*x,0)/v.length);
describe('production arcade PCM and preview output',()=>{
 it('renders genuinely distinct bounded mechanical and electronic events, including both flipper edges',()=>{
  const kinds:SoundKind[]=[...effectKinds,'contact:metal','contact:rubber','contact:bumper','contact:flipper','contact:target','contact:plastic'];
  const pcm=kinds.map(k=>synthesizeSound(k,48000));expect(new Set(pcm.map(fingerprint)).size).toBe(kinds.length);
  for(const wave of pcm){expect(wave.length).toBeGreaterThan(2000);expect(rms(wave)).toBeGreaterThan(.005);expect(wave.every(x=>Number.isFinite(x)&&Math.abs(x)<.81)).toBe(true);expect(wave.slice(-400).every(x=>x===0)).toBe(true);}
  expect(synthesizeSound('flipper-release').length).toBeLessThan(synthesizeSound('flipper').length);expect(synthesizeSound('success').length).toBeGreaterThan(synthesizeSound('target').length*3);
 });
 it('keeps impact strength meaningful and limits a dense worst-case mix at full sound volume',()=>{
  for(const material of ['metal','rubber','plastic','bumper','target','flipper'] as const){expect(rms(synthesizeSound(`contact:${material}`,48000,.9))).toBeGreaterThan(rms(synthesizeSound(`contact:${material}`,48000,.1))*1.5);}
  const mix=new Float32Array(72000);for(let n=0;n<40;n++){const sound=synthesizeSound(n%2?'multiball':'launch',48000);sound.forEach((x,i)=>{const pos=i+n*100;if(pos<mix.length)mix[pos]+=x;});}
  const limited=renderSoundBus(mix,1);expect(limited.every(x=>Number.isFinite(x)&&Math.abs(x)<=.881)).toBe(true);expect(renderSoundBus(mix,0).every(x=>x===0)).toBe(true);
 });
 it('exports the exact production samples as PCM WAV and accepts existing contact tags',()=>{
  const pcm=renderSoundBus(synthesizeSound('launch'),.7),wav=encodeWav(pcm,48000),view=new DataView(wav.buffer);
  expect(new TextDecoder().decode(wav.slice(0,4))).toBe('RIFF');expect(view.getUint32(24,true)).toBe(48000);expect(view.getUint32(40,true)).toBe(pcm.length*2);
  for(const index of [0,10,300,1200,pcm.length-1])expect(view.getInt16(44+index*2,true)/32767).toBeCloseTo(pcm[index],4);
  expect(contactMaterial('wall')).toBe('metal');expect(contactMaterial('capture')).toBe('target');expect(contactMaterial('ramp')).toBe('plastic');
 });
});
