import {describe,expect,it} from 'vitest';
import {applyShot,battleIds,ballDrained,newGame,trainingIds} from './story';
import {theme} from './theme';
import {deriveTableShotFeedback,deriveTableVisualState,lampIds} from './tablePresentation';
import {createEffectsPreviewFixtures} from './effectsPreviewFixtures';
import type {ChapterId,GameState,ShotEvent} from './types';
const playing=(chapter:ChapterId):GameState=>({...newGame(chapter),phase:'playing'});
function hit(state:GameState,kind:ShotEvent['kind'],id:string,time=state.elapsed+1){
 const before={...state,elapsed:time},shot={kind,id,time},result=applyShot(before,shot);
 return {state:result.state,feedback:deriveTableShotFeedback(before,result.state,shot)};
}
const freeze=<T,>(value:T):T=>{if(value&&typeof value==='object'){Object.freeze(value);Object.values(value).forEach(v=>{if(v&&typeof v==='object'&&!Object.isFrozen(v))freeze(v);});}return value;};
describe('read-only table presentation from accepted adventure rules',()=>{
 it('starts forest guidance immediately without inventing a hit, capture, ball save or state mutation',()=>{
  const state=freeze(newGame('forest')),before=structuredClone(state),view=deriveTableVisualState(state);
  expect(view.lamps['progress-discover'].mode).toBe('active');expect(view.lamps['bumper-0'].mode).toBe('active');expect(view.lamps['bumper-1'].mode).toBe('active');
  expect(view.lamps.capture.mode).toBe('off');expect(view.captureReady).toBe(false);expect(view.multiball).toBe(false);expect(view.completed).toBe(false);
  expect(Object.keys(view.lamps).sort()).toEqual([...lampIds].sort());expect(lampIds.some(id=>/save|again/i.test(id))).toBe(false);expect(state).toEqual(before);
 });
 it('opens capture only after six real accepted bumper events, and reports actual capture growth and chapter completion once',()=>{
  let state=playing('forest');let step=hit(state,'capture','capture');state=step.state;expect(step.feedback?.milestones).toEqual([]);expect(deriveTableVisualState(state).captureReady).toBe(false);
  for(let i=0;i<6;i++){step=hit(state,'bumper',i%2?'bumper-1':'bumper-0');state=step.state;if(i<5)expect(step.feedback?.milestones).toEqual([]);}
  expect(step.feedback?.milestones).toEqual([{kind:'discovery-complete'}]);let view=deriveTableVisualState(state);expect(view.lamps['progress-discover'].mode).toBe('completed');expect(view.lamps.capture.mode).toBe('active');expect(view.lamps['route-left-ramp'].mode).toBe('active');
  for(let n=1;n<=3;n++){step=hit(state,'capture','capture');state=step.state;expect(step.feedback?.milestones).toContainEqual({kind:'capture-progress',current:n,goal:3});}
  expect(step.feedback?.milestones).toContainEqual({kind:'chapter-complete'});view=deriveTableVisualState(state);expect(view.completed).toBe(true);expect(view.lamps.capture.mode).toBe('completed');expect(hit(state,'capture','capture').feedback).toBeNull();
 });
 it('keeps training identities distinct and expires the real pending-ramp/combo window at its boundary',()=>{
  let state=playing('lake');state.progress.training=['training-2','training-2','unknown'];expect(deriveTableVisualState(state).lamps['route-left-ramp'].mode).toBe('available');
  state=playing('lake');for(const id of ['training-3','training-1','training-1','training-2'])state=hit(state,'training',id).state;
  let view=deriveTableVisualState(state);expect(trainingIds.every(id=>view.lamps[id].mode==='completed')).toBe(true);expect(view.lamps['route-left-ramp'].mode).toBe('active');
  state=hit(state,'route','left-ramp',10).state;state.elapsed=18;view=deriveTableVisualState(state);expect(view.lamps['route-right-ramp'].mode).toBe('active');expect(view.lamps['combo-right-orbit'].mode).toBe('available');
  state.elapsed=18.001;view=deriveTableVisualState(state);expect(view.lamps['route-left-ramp'].mode).toBe('active');expect(view.lamps['route-right-ramp'].mode).toBe('available');expect(view.lamps['combo-right-orbit'].mode).toBe('off');
  state=hit(state,'route','left-ramp',20).state;const result=hit(state,'route','right-ramp',21);expect(result.feedback?.combo).toBe(2);expect(deriveTableVisualState(result.state).lamps['combo-left-orbit'].mode).toBe('active');
 });
 it('uses actual ordered mountain progress, including its capture completion even though that chapter stores sequence rather than catches',()=>{
  let state=playing('mountain');expect(deriveTableVisualState(state).lamps.capture.mode).toBe('off');state=hit(state,'route','right-ramp').state;
  expect(deriveTableVisualState(state).lamps['route-right-ramp'].mode).toBe('available');
  for(const id of ['right-orbit','left-orbit','left-ramp'])state=hit(state,'route',id).state;
  expect(deriveTableVisualState(state).lamps['route-right-ramp'].mode).toBe('active');state=hit(state,'route','right-ramp').state;expect(deriveTableVisualState(state).captureReady).toBe(true);
  const result=hit(state,'capture','capture');expect(result.state.progress.catches).toBe(0);expect(result.feedback?.milestones).toEqual([{kind:'capture-progress',current:1,goal:1},{kind:'chapter-complete'}]);
 });
 it('separates battle stars, earned qualification, actual multiball and retained route progress instead of inferring them from score or list length',()=>{
  let state=playing('rocket');state=hit(state,'meowth','meowth').state;expect(deriveTableVisualState(state).multiball).toBe(false);expect(deriveTableVisualState(state).lamps.meowth.mode).toBe('off');
  state.progress.battle=[...battleIds.slice(0,5),'unknown'];expect(deriveTableVisualState(state).lamps['battle-E'].mode).toBe('active');expect(deriveTableVisualState(state).lamps.meowth.mode).toBe('off');
  state=playing('rocket');for(const id of [...battleIds].reverse())state=hit(state,'battle',id).state;
  expect(deriveTableVisualState(state).lamps.meowth.mode).toBe('active');const started=hit(state,'meowth','meowth');expect(started.feedback?.milestones).toEqual([{kind:'multiball-started'}]);state=started.state;
  expect(deriveTableVisualState(state).multiball).toBe(true);const repeatedBattle=hit(state,'battle','battle-B');expect(repeatedBattle.feedback?.milestones).toEqual([]);state=repeatedBattle.state;for(let i=0;i<2;i++)state=hit(state,'route','left-ramp').state;
  state=ballDrained(state,1).state;let view=deriveTableVisualState(state);expect(view.multiball).toBe(false);expect(view.lamps['route-left-ramp'].mode).toBe('completed');expect(view.lamps['route-right-ramp'].mode).toBe('available');expect(view.captureReady).toBe(false);
  for(const id of battleIds)state=hit(state,'battle',id).state;state=hit(state,'meowth','meowth').state;
  for(const id of ['right-ramp','left-orbit','right-orbit'])for(let i=0;i<2;i++)state=hit(state,'route',id).state;
  view=deriveTableVisualState(state);expect(view.captureReady).toBe(true);expect(view.lamps['progress-battle'].mode).toBe('completed');expect(view.lamps.capture.mode).toBe('active');
  const won=hit(state,'capture','capture');expect(won.feedback?.milestones).toContainEqual({kind:'chapter-complete'});expect(deriveTableVisualState(won.state).completed).toBe(true);
 });
 it('does not dispatch invalid/no-revision/chapter-switched events or derive target meaning from manifest order and display strings',()=>{
  const state=playing('forest'),invalid=hit(state,'bumper','bumper-99');expect(invalid.feedback).toBeNull();const shot={kind:'bumper' as const,id:'bumper-0',time:1};
  expect(deriveTableShotFeedback(state,{...state},shot)).toBeNull();expect(deriveTableShotFeedback(state,{...state,chapter:'lake',revision:1},shot)).toBeNull();
  const original=[...theme.chapters],training=[...trainingIds],battle=[...battleIds];
  try{
   const fixture=createEffectsPreviewFixtures().find(f=>f.id==='rocket-qualified')!,expected=deriveTableVisualState(fixture.state);
   theme.chapters.reverse();(trainingIds as unknown as string[]).reverse();(battleIds as unknown as string[]).reverse();fixture.state.message='不相关的显示文字';fixture.state.progress.battle.reverse();
   expect(deriveTableVisualState(fixture.state)).toEqual(expected);
  }finally{theme.chapters=original;(trainingIds as unknown as string[]).splice(0,trainingIds.length,...training);(battleIds as unknown as string[]).splice(0,battleIds.length,...battle);}
 });
 it('builds isolated DEV representatives only by accepted rule transitions, with no player persistence or reused mutable state',()=>{
  const fixtures=createEffectsPreviewFixtures();expect(fixtures[0].feedback).toBeNull();expect(fixtures.find(f=>f.id==='rocket-qualified')!.feedback!.milestones).toContainEqual({kind:'multiball-qualified'});
  expect(fixtures.find(f=>f.id==='forest-capture')!.feedback!.milestones).toEqual([{kind:'capture-progress',current:1,goal:3}]);expect(fixtures.find(f=>f.id==='rocket-complete')!.state.phase).toBe('won');
  fixtures[0].state.progress.bumpers=99;expect(createEffectsPreviewFixtures()[0].state.progress.bumpers).toBe(0);
 });
});

describe('actual score awards and task identity',()=>{
 it('shows genuine score delta but never repeats task progress for an already lit stable target',()=>{
  let state=playing('lake');const first=hit(state,'training','training-2');expect(first.feedback?.award).toMatchObject({score:100,tier:'hit',detail:'训练靶 1 / 3'});state=first.state;
  const repeat=hit(state,'training','training-2');expect(repeat.feedback?.award).toMatchObject({score:100,detail:'真实命中得分'});
  const route=hit(repeat.state,'route','left-orbit',4),combo=hit(route.state,'route','right-orbit',5),max=hit(combo.state,'route','left-ramp',6);expect(combo.feedback?.award).toMatchObject({score:2000,label:'COMBO ×2',sound:'combo'});expect(max.feedback?.award).toMatchObject({score:3000,label:'COMBO ×3',sound:'combo-max'});
 });
 it('uses separate true qualification, release and completion tiers with the actual chapter bonus',()=>{
  const fixtures=createEffectsPreviewFixtures();expect(fixtures.find(f=>f.id==='rocket-qualified')!.feedback!.award).toMatchObject({sound:'qualified',tier:'milestone'});expect(fixtures.find(f=>f.id==='rocket-multiball')!.feedback!.award).toMatchObject({sound:'multiball',tier:'milestone'});expect(fixtures.find(f=>f.id==='forest-complete')!.feedback!.award).toMatchObject({score:12100,sound:'success',tier:'complete'});
 });
});
