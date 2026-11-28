import {describe,it,expect,vi} from 'vitest';
import {TableInserts,registerTableInserts} from './TableInserts';
import {PresentationClock} from './PresentationClock';
import {geometry} from './geometry';
import {lampIds,deriveTableVisualState,deriveTableShotFeedback} from './tablePresentation';
import {newGame,applyShot} from './story';
import {TableFeedback} from './TableFeedback';
import {TableScene} from './TableScene';
import * as THREE from 'three';
const model=()=>{const m=new THREE.Group();for(const name of ['pokeball-capture','meowth-sculpture','pikachu-sculpture']){const g=new THREE.Group();g.name=name;m.add(g);}return m;};
describe('photo registered lamp layers and presentation time',()=>{
 it('registers all 25 identities exactly once and uses unchanged shared target positions under source array reorder',()=>{
  const source=registerTableInserts(geometry),reordered=registerTableInserts({...geometry,targets:[...geometry.targets].reverse(),bumpers:[...geometry.bumpers].reverse(),gates:[...geometry.gates].reverse(),tracks:[...geometry.tracks].reverse()});
  expect(source).toHaveLength(25);expect(new Set(source.map(l=>l.id))).toEqual(new Set(lampIds));for(const lamp of source){expect(reordered.find(l=>l.id===lamp.id)).toEqual(lamp);expect(lamp.position.y).toBeLessThan(.08);expect(lamp.width).toBeLessThan(.05);}
  expect(source.filter(l=>l.shape==='star')).toHaveLength(6);expect(source.filter(l=>l.shape==='rectangle')).toHaveLength(3);expect(source.some(l=>String(l.id).includes('save'))).toBe(false);
 });
 it('makes forest guidance readable at rest and changes only the real progress-dependent lamps; clear preserves steady guidance',()=>{
  const inserts=new TableInserts(geometry),state=newGame('forest');inserts.update(deriveTableVisualState(state),0,false);
  expect(inserts.lamps.get('bumper-0')!.accent.material.opacity).toBeGreaterThan(.6);expect(inserts.lamps.get('progress-discover')!.accent.material.opacity).toBeGreaterThan(.6);expect(inserts.lamps.get('capture')!.accent.visible).toBe(false);
  state.phase='playing';for(let i=0;i<6;i++)Object.assign(state,applyShot(state,{kind:'bumper',id:'bumper-0',time:i+1}).state);
  inserts.update(deriveTableVisualState(state),1,false);expect(inserts.lamps.get('capture')!.accent.material.opacity).toBeGreaterThan(.6);expect(inserts.lamps.get('route-left-ramp')!.accent.visible).toBe(true);
  inserts.hit(['capture'],1);inserts.update(deriveTableVisualState(state),1.1,true);const value=inserts.lamps.get('capture')!.face.material.color.getHex();inserts.clear();inserts.update(deriveTableVisualState(state),1.1,true);expect(inserts.lamps.get('capture')!.face.material.color.getHex()).toBe(value);expect(inserts.lamps.get('route-left-ramp')!.accent.position.z).toBe(0);inserts.dispose();
 });
 it('caps elapsed gaps, freezes all visuals when suspended and lets a won-state celebration expire without physical stepping',()=>{
  const clock=new PresentationClock();expect(clock.advance(50,false)).toBe(.1);expect(clock.advance(10,true)).toBe(.1);expect(clock.advance(NaN,false)).toBe(.1);
  let state={...newGame('forest'),phase:'playing' as const};let last=null;for(let i=0;i<9;i++){const shot={kind:i<6?'bumper':'capture',id:i<6?'bumper-0':'capture',time:i+1} as const;const before=state,after=applyShot(state,shot).state;last=deriveTableShotFeedback(before,after,shot);state=after as typeof state;}
  expect(state.phase).toBe('won');const feedback=new TableFeedback(geometry,model()),inserts=new TableInserts(geometry),renderer={render:vi.fn()};
  const scene=Object.assign(Object.create(TableScene.prototype),{physics:{time:9,balls:[],layout:geometry},feedback,inserts,renderer,scene:new THREE.Scene(),camera:new THREE.PerspectiveCamera(),presentationClock:new PresentationClock(),ballMeshes:new Map(),flipperBindings:[],lastChapter:null,lastPhase:null,enabledEffects:true,disposed:false,reducedMotion:false,debug:false}) as TableScene;
  scene.render(state,{delta:0,suspended:false});scene.shotFeedback(last!);scene.render(state,{delta:.08,suspended:false});expect(feedback.pulses.some(p=>p.flare.visible)).toBe(true);expect(scene.feedbackCue).toMatchObject({tier:'complete',score:12100});const cueBefore=scene.feedbackCue;const frozen=scene.presentationClock.time,opacity=feedback.pulses.find(p=>p.flare.visible)!.flare.material.opacity;
  scene.render(state,{delta:10,suspended:true});expect(scene.presentationClock.time).toBe(frozen);expect(scene.feedbackCue).toEqual(cueBefore);expect(feedback.pulses.find(p=>p.flare.visible)!.flare.material.opacity).toBe(opacity);
  for(let i=0;i<20;i++)scene.render(state,{delta:.1,suspended:false});expect(feedback.pulses.every(p=>!p.flare.visible)).toBe(true);expect(scene.physics.time).toBe(9);expect(scene.feedbackCue).toBeNull();scene.effectsEnabled=false;expect(feedback.group.visible).toBe(false);expect(inserts.group.visible).toBe(false);scene.effectsEnabled=true;scene.render(state,{delta:.01,suspended:false});expect(inserts.group.visible).toBe(true);expect(inserts.lamps.get('progress-catch')!.accent.material.opacity).toBeGreaterThan(.6);feedback.dispose();inserts.dispose();
 });
 it('deduplicates accepted revisions, permits retries after clearing, bounds lamps and transient pools, and disables motion under reduced motion',()=>{
  const feedback=new TableFeedback(geometry,model()),inserts=new TableInserts(geometry),state={...newGame('forest'),phase:'playing' as const,progress:{...newGame('forest').progress,bumpers:6}};const shot={kind:'capture',id:'capture',time:1} as const,after=applyShot(state,shot).state,payload=deriveTableShotFeedback(state,after,shot)!;
  expect(feedback.shot(payload,0)).toBe(true);expect(feedback.shot(payload,.02)).toBe(false);feedback.update(.08,true,deriveTableVisualState(after));expect(feedback.points.visible).toBe(false);expect(feedback.hardware.get('capture')![0].object.position.y).toBe(0);expect(feedback.pulses.some(p=>p.flare.visible)).toBe(true);
  const count=inserts.group.children.length;for(let i=0;i<300;i++){inserts.hit(['capture'],i*.01);inserts.update(deriveTableVisualState(after),i*.01,false);}expect(inserts.group.children.length).toBe(count);expect(feedback.pulses.length).toBe(16);expect(feedback.particles.length).toBe(72);feedback.clear();expect(feedback.shot(payload,4)).toBe(true);const geometryDispose=vi.spyOn(inserts.lamps.get('capture')!.face.geometry,'dispose');feedback.dispose();inserts.dispose();inserts.dispose();expect(geometryDispose).toHaveBeenCalledOnce();
 });
});
