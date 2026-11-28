import { battleIds, trainingIds, storyStage } from './story';
import type { ChapterId, GameState, RouteId, ShotEvent } from './types';

// Semantic identities only. Position, shape, color and animation belong to the scene.
export const lampIds = [
  'battle-B','battle-A','battle-T1','battle-T2','battle-L','battle-E',
  'training-1','training-2','training-3',
  'route-left-orbit','route-left-ramp','route-right-ramp','route-right-orbit',
  'combo-left-orbit','combo-left-ramp','combo-right-ramp','combo-right-orbit',
  'progress-discover','progress-catch','progress-train','progress-battle',
  'bumper-0','bumper-1','capture','meowth',
] as const;
export type LampId = typeof lampIds[number];
export type LampMode = 'off' | 'available' | 'active' | 'completed';
export type TableLampState = Readonly<{ level: number; mode: LampMode }>;
export type TableVisualState = Readonly<{
  chapter: ChapterId; revision: number;
  lamps: Readonly<Record<LampId, TableLampState>>;
  multiball: boolean; captureReady: boolean; completed: boolean;
}>;
export type TableMilestone =
  | Readonly<{kind:'discovery-complete'|'training-complete'|'multiball-qualified'|'multiball-started'|'chapter-complete'}>
  | Readonly<{kind:'capture-progress';current:number;goal:number}>;
export type ShotAward = Readonly<{score:number;label:string;detail:string;tier:'hit'|'combo'|'milestone'|'complete';sound:'bumper-score'|'target'|'route'|'combo'|'combo-max'|'progress'|'capture'|'qualified'|'multiball'|'success'}>;
export type TableShotFeedback = Readonly<{
  shot: Readonly<ShotEvent>; chapter: ChapterId; revision: number; combo: number;
  milestones: readonly TableMilestone[]; award?: ShotAward;
}>;
export type TableFrameInput = Readonly<{delta:number;suspended:boolean}>;

const routeLamps: Record<RouteId,LampId> = {
  'left-orbit':'route-left-orbit','left-ramp':'route-left-ramp',
  'right-ramp':'route-right-ramp','right-orbit':'route-right-orbit',
};
const comboLamps: Record<RouteId,LampId> = {
  'left-orbit':'combo-left-orbit','left-ramp':'combo-left-ramp',
  'right-ramp':'combo-right-ramp','right-orbit':'combo-right-orbit',
};
const routeIds = Object.keys(routeLamps) as RouteId[];
const hasAll = (ids: readonly string[], hits: readonly string[]) => ids.every(id=>hits.includes(id));
const level: Record<LampMode,number> = {off:0,available:.25,active:.8,completed:1};

/** Read-only adaptation of this game's rules; these are not Stern factory lamp sequences. */
export function deriveTableVisualState(state: Readonly<GameState>): TableVisualState {
  const p=state.progress,lamps=Object.fromEntries(lampIds.map(id=>[id,{mode:'off',level:0}])) as Record<LampId,TableLampState>;
  const set=(id:LampId,mode:LampMode)=>{lamps[id]={mode,level:level[mode]};};
  const route=(id:RouteId,mode:LampMode)=>set(routeLamps[id],mode);
  if(state.playMode==='practice'){
    routeIds.forEach(id=>route(id,state.practiceTarget===id?'active':'available'));
    if(state.practiceTarget==='free'){
      for(const id of ['bumper-0','bumper-1','capture','meowth'] as const)set(id,'available');
      trainingIds.forEach(id=>set(id,'available'));battleIds.forEach(id=>set(id,'available'));
    }
    return {chapter:state.chapter,revision:state.revision,lamps,multiball:false,captureReady:false,completed:false};
  }
  const trainingDone=hasAll(trainingIds,p.training),orbitsDone=['left-orbit','right-orbit'].every(id=>p.orbits.includes(id));
  const routesDone=routeIds.every(id=>p.routes[id]>=2),completed=state.phase==='won';
  const multiball=p.multiball&&(state.phase==='playing'||state.phase==='paused');
  let captureReady=false;
  // Every real route can score in every chapter; a faint available insert does
  // not claim a hit or completion. Strong guidance follows current objectives.
  routeIds.forEach(id=>route(id,'available'));
  switch(state.chapter){
    case 'forest': {
      const discovered=p.bumpers>=6;
      set('progress-discover',discovered?'completed':'active');
      set('bumper-0',discovered?'completed':'active');set('bumper-1',discovered?'completed':'active');
      captureReady=discovered&&p.catches<3;
      set('progress-catch',p.catches>=3?'completed':discovered?'active':'off');
      set('capture',p.catches>=3?'completed':captureReady?'active':'off');
      if(discovered)route('left-ramp',p.catches>=3?'completed':'active');
      break;
    }
    case 'lake': {
      trainingIds.forEach(id=>set(id,p.training.includes(id)?'completed':'active'));
      set('progress-train',p.pairs>=2?'completed':'active');
      if(trainingDone){
        const pending=storyStage(state)==='lake-right';
        route('left-ramp',p.pairs>=2?'completed':pending?'completed':'active');
        route('right-ramp',p.pairs>=2?'completed':pending?'active':'available');
      }
      break;
    }
    case 'mountain': {
      for(const id of ['left-orbit','right-orbit'] as const)route(id,p.orbits.includes(id)?'completed':'active');
      set('progress-discover',orbitsDone?'completed':'active');
      if(orbitsDone){
        set('progress-train',p.sequence>=2?'completed':'active');
        route('left-ramp',p.sequence>=1?'completed':'active');
        route('right-ramp',p.sequence>=2?'completed':p.sequence===1?'active':'available');
        captureReady=p.sequence===2;
        set('capture',p.sequence>=3?'completed':captureReady?'active':'off');
        set('progress-catch',p.sequence>=3?'completed':captureReady?'active':'off');
      }
      break;
    }
    case 'rocket': {
      battleIds.forEach(id=>set(id,p.battle.includes(id)?'completed':routesDone?'off':'active'));
      set('progress-battle',routesDone?'completed':'active');
      set('meowth',multiball?'completed':p.multiballQualified?(routesDone?'available':'active'):'off');
      routeIds.forEach(id=>route(id,p.routes[id]>=2?'completed':multiball?'active':'available'));
      captureReady=routesDone&&p.catches<1;
      set('capture',p.catches>=1?'completed':captureReady?'active':'off');
      set('progress-catch',p.catches>=1?'completed':captureReady?'active':'off');
      break;
    }
  }
  // The rules allow any route to continue the same eight-second combo window.
  // These four inserts show eligibility; only accepted shot feedback identifies
  // which route was actually hit. Waiting/paused physics time does not advance.
  const comboOpen=state.combo>0&&Number.isFinite(state.lastRouteAt)&&Math.max(0,state.elapsed-state.lastRouteAt)<=8;
  if(comboOpen)routeIds.forEach(id=>set(comboLamps[id],state.combo>1?'active':'available'));
  if(state.phase==='lost'||completed){
    for(const id of lampIds)if(lamps[id].mode!=='completed')set(id,'off');
    captureReady=false;
  }
  return {chapter:state.chapter,revision:state.revision,lamps,multiball,captureReady,completed};
}

/** Called only around an accepted applyShot transition; never changes game rules/state. */
export function deriveTableShotFeedback(before: Readonly<GameState>,after: Readonly<GameState>,shot: ShotEvent): TableShotFeedback|null {
  if(before===after||before.playMode!=='adventure'||before.phase!=='playing'||before.chapter!==after.chapter||after.revision!==before.revision+1)return null;
  const milestones:TableMilestone[]=[];
  if(before.chapter==='forest'&&before.progress.bumpers<6&&after.progress.bumpers>=6)milestones.push({kind:'discovery-complete'});
  if(before.chapter==='lake'&&!hasAll(trainingIds,before.progress.training)&&hasAll(trainingIds,after.progress.training))milestones.push({kind:'training-complete'});
  if(after.progress.catches>before.progress.catches)milestones.push({kind:'capture-progress',current:after.progress.catches,goal:after.chapter==='forest'?3:1});
  else if(after.chapter==='mountain'&&shot.kind==='capture'&&before.progress.sequence===2&&after.progress.sequence===3)milestones.push({kind:'capture-progress',current:1,goal:1});
  if(!before.progress.multiballQualified&&after.progress.multiballQualified&&!after.progress.multiball&&!hasAll(battleIds,before.progress.battle)&&hasAll(battleIds,after.progress.battle))milestones.push({kind:'multiball-qualified'});
  if(!before.progress.multiball&&after.progress.multiball)milestones.push({kind:'multiball-started'});
  if(before.phase!==after.phase&&after.phase==='won')milestones.push({kind:'chapter-complete'});
  const names:Record<string,string>={'left-ramp':'左坡道','right-ramp':'右坡道','left-orbit':'左环轨','right-orbit':'右环轨'};
  const progress=(s:Readonly<GameState>):Record<string,{text:string;value:number;max:number}>=>{
    const p=s.progress;
    switch(s.chapter){
      case 'forest':return {discovery:{text:'探索草丛',value:p.bumpers,max:6},capture:{text:'捕捉进度',value:p.catches,max:3}};
      case 'lake':return {training:{text:'训练靶',value:p.training.length,max:3},pairs:{text:'坡道组合',value:p.pairs,max:2}};
      case 'mountain':return {orbits:{text:'环轨探索',value:p.orbits.length,max:2},sequence:{text:'顺序挑战',value:p.sequence,max:3}};
      case 'rocket':return Object.fromEntries([['battle',{text:'BATTLE',value:p.battle.length,max:6}],...routeIds.map(id=>[id,{text:names[id],value:p.routes[id],max:2}]),['capture',{text:'最终捕捉',value:p.catches,max:1}]]);
    }
  };
  const oldObjectives=progress(before),nextObjectives=progress(after);
  const advanced=Object.entries(nextObjectives).filter(([id,o])=>o.value>(oldObjectives[id]?.value??o.value)).map(([,o])=>o);
  let label=shot.kind==='route'?(after.combo>1?`COMBO ×${after.combo}`:`${names[shot.id]}完成`):shot.kind==='bumper'?'弹跳命中':shot.kind==='capture'?'精灵球命中':shot.kind==='battle'?'BATTLE 命中':shot.kind==='meowth'?'喵喵命中':'训练靶命中';
  let detail=advanced.map(o=>`${o.text} ${o.value} / ${o.max}`).join(' · ');
  let tier:ShotAward['tier']=shot.kind==='route'&&after.combo>1?'combo':'hit';
  let sound:ShotAward['sound']=shot.kind==='route'?(after.combo>=3?'combo-max':after.combo===2?'combo':'route'):shot.kind==='bumper'?'bumper-score':'target';
  for(const milestone of milestones){
    tier='milestone';
    if(milestone.kind==='discovery-complete'){label='发现伙伴！';detail='探索完成 · 沿蓝坡道命中精灵球';sound='progress';}
    if(milestone.kind==='training-complete'){label='训练完成！';detail='左右坡道连击已就绪';sound='progress';}
    if(milestone.kind==='capture-progress'){label=`捕捉 ${milestone.current} / ${milestone.goal}`;sound='capture';}
    if(milestone.kind==='multiball-qualified'){label='三球挑战已就绪';detail='命中喵喵启动 · 尚未释放多球';sound='qualified';}
    if(milestone.kind==='multiball-started'){label='MULTIBALL · 三球启动';detail='四条主线路各命中两次';sound='multiball';}
    if(milestone.kind==='chapter-complete'){label='CHAPTER COMPLETE';detail='章节奖励已计入本次得分';tier='complete';sound='success';}
  }
  const award:ShotAward={score:after.score-before.score,label,detail:detail||(shot.kind==='route'?'八秒内继续任意路线，可延续连击':'真实命中得分'),tier,sound};
  return {shot:{...shot},chapter:after.chapter,revision:after.revision,combo:after.combo,milestones,award};
}

export function derivePracticeShotFeedback(before:Readonly<GameState>,after:Readonly<GameState>,shot:ShotEvent):TableShotFeedback|null {
  if(before===after||before.playMode!=='practice'||after.playMode!=='practice'||after.revision!==before.revision+1)return null;
  const targetHit=after.practiceHits>before.practiceHits;
  const routeName:Record<RouteId,string>={'left-ramp':'左坡道','right-ramp':'右坡道','left-orbit':'左环轨','right-orbit':'右环轨'};
  const label=targetHit?`练习命中 ${after.practiceHits} 次`:shot.kind==='route'?`${routeName[shot.id as RouteId]}命中`:'真实命中';
  const award:ShotAward={score:after.score-before.score,label,detail:targetHit?'目标真实命中 · 继续自主发球':'真实命中得分 · 继续瞄准练习目标',tier:targetHit?'milestone':'hit',sound:targetHit?'progress':shot.kind==='route'?'route':'target'};
  return {shot:{...shot},chapter:after.chapter,revision:after.revision,combo:after.combo,milestones:[],award};
}
