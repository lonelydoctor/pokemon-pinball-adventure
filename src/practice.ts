import { newGame, battleIds, trainingIds } from './story';
import { routes } from './theme';
import type { ChapterId, GameState, PracticeTarget, ShotEvent } from './types';

const shotIds:Record<ShotEvent['kind'],readonly string[]>={bumper:['bumper-0','bumper-1'],capture:['capture'],training:trainingIds,battle:battleIds,meowth:['meowth'],route:routes};
const targetNames:Record<PracticeTarget,string>={free:'自由练习', 'left-ramp':'左坡道练习','right-ramp':'右坡道练习'};

export function newPracticeGame(chapter:ChapterId,target:PracticeTarget):GameState {
  const state=newGame(chapter);
  state.playMode='practice';state.practiceTarget=target;state.message='等待手动发球。练习进度不会影响正式冒险。';
  state.dialogueCueId=`practice-${target}`;state.dialogue=`${targetNames[target]}开始啦。看准球路，自己发球试试！`;
  state.heardCues=[];return state;
}
export function applyPracticeShot(input:GameState,shot:ShotEvent):GameState {
  if(input.playMode!=='practice'||input.phase!=='playing'||!Number.isFinite(shot.time)||shot.time<0||!shotIds[shot.kind]?.includes(shot.id))return input;
  const state=structuredClone(input);state.elapsed=Math.max(state.elapsed,shot.time);state.revision++;state.messageKind='shot';
  if(shot.kind==='route'){
    state.combo=shot.time-state.lastRouteAt<=8?Math.min(3,state.combo+1):1;state.lastRouteAt=shot.time;state.score+=1000*state.combo;
  }else state.score+=100;
  const targetHit=state.practiceTarget==='free'||shot.kind==='route'&&shot.id===state.practiceTarget;
  if(targetHit)state.practiceHits++;
  const label=shot.kind==='route'?shot.id==='left-ramp'?'左坡道':shot.id==='right-ramp'?'右坡道':shot.id==='left-orbit'?'左环轨':'右环轨':shot.kind==='bumper'?'弹跳器':shot.kind==='capture'?'精灵球':shot.kind==='training'?'训练靶':shot.kind==='battle'?'BATTLE 区':'喵喵';
  state.message=targetHit?`${label}真实命中！练习目标 ${state.practiceHits} 次。`:`${label}真实命中，继续瞄准${targetNames[state.practiceTarget]}。`;
  return state;
}
export function practiceBallDrained(input:GameState,remaining:number,force=false):GameState {
  const state=structuredClone(input);state.activeBalls=remaining;
  if(state.playMode!=='practice'||state.phase!=='playing'||remaining>0)return state;
  state.ball++;state.phase='ready';state.messageKind=force?'tilt':'drain';state.message=force?'练习球已结束。按 Space 手动发下一球。':'真丢球了。按 Space 手动发下一球，练习次数不限。';state.revision++;
  return state;
}
