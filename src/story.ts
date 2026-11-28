import { chapterOf, routes } from './theme';
import { endCue, introCue, narrationText, type NarrationCueId } from './narration';
import type { ChapterId, GameState, Progress, ShotEvent, RouteId } from './types';

export function freshProgress(): Progress {
  return { bumpers: 0, catches: 0, training: [], pairs: 0, leftRampAt: null, orbits: [], sequence: 0, battle: [], routes: { 'left-ramp': 0, 'right-ramp': 0, 'left-orbit': 0, 'right-orbit': 0 }, multiball: false, multiballQualified: false };
}
export function newGame(chapter: ChapterId): GameState {
  const cue=introCue(chapter);
  return { chapter, playMode:'adventure',practiceTarget:'free',practiceHits:0, phase: 'ready', score: 0, ball: 1, activeBalls: 0, elapsed: 0, combo: 0, lastRouteAt: -Infinity, progress: freshProgress(), message: '等待手动发球。', messageKind: 'intro', dialogueCueId:cue,dialogue:narrationText(cue),heardCues:[cue],revision: 0 };
}
export const trainingIds=['training-1','training-2','training-3'] as const;
export const battleIds=['battle-B','battle-A','battle-T1','battle-T2','battle-L','battle-E'] as const;
const shotIds:Record<ShotEvent['kind'],readonly string[]>={bumper:['bumper-0','bumper-1'],capture:['capture'],training:trainingIds,battle:battleIds,meowth:['meowth'],route:routes};
function addUnique(list: string[], id: string) { if (!list.includes(id)) list.push(id); }
const allRoutesDone=(p:Progress)=>routes.every(id=>p.routes[id]>=2);
const lakeWindowOpen=(state:Readonly<GameState>)=>state.progress.leftRampAt!==null&&state.elapsed-state.progress.leftRampAt<=8;
export type StoryStageId = 'forest-search'|'forest-capture'|'forest-complete'|'lake-training'|'lake-left'|'lake-right'|'lake-complete'|'mountain-orbits'|'mountain-left-ramp'|'mountain-right-ramp'|'mountain-capture'|'mountain-complete'|'rocket-battle'|'rocket-meowth'|'rocket-routes'|'rocket-capture'|'rocket-complete'|'practice-free'|'practice-left-ramp'|'practice-right-ramp';
export function storyStage(state:Readonly<GameState>):StoryStageId {
  if(state.playMode==='practice')return `practice-${state.practiceTarget}`;
  const p=state.progress;
  switch(state.chapter){
    case 'forest':return state.phase==='won'?'forest-complete':p.bumpers<6?'forest-search':'forest-capture';
    case 'lake':return state.phase==='won'?'lake-complete':p.training.length<3?'lake-training':lakeWindowOpen(state)?'lake-right':'lake-left';
    case 'mountain':return state.phase==='won'?'mountain-complete':p.orbits.length<2?'mountain-orbits':(['mountain-left-ramp','mountain-right-ramp','mountain-capture'] as const)[Math.min(p.sequence,2)];
    case 'rocket':return state.phase==='won'?'rocket-complete':allRoutesDone(p)?'rocket-capture':p.multiball?'rocket-routes':p.multiballQualified?'rocket-meowth':'rocket-battle';
  }
}
const stageObjectives:Record<StoryStageId,string>={
  'forest-search':'探索草丛，寻找伙伴','forest-capture':'命中左上精灵球，邀请妙蛙种子','forest-complete':'森林伙伴已加入',
  'lake-training':'点亮三个不同训练靶','lake-left':'命中左坡道，开始配合','lake-right':'八秒内命中右坡道','lake-complete':'湖畔训练完成',
  'mountain-orbits':'探索左右环轨','mountain-left-ramp':'命中左坡道','mountain-right-ramp':'接着命中右坡道','mountain-capture':'最后命中左上精灵球','mountain-complete':'山地挑战完成',
  'rocket-battle':'点亮 B-A-T-T-L-E 六区','rocket-meowth':'命中喵喵，启动三球','rocket-routes':'三球中完成四条线路各两次','rocket-capture':'线路已齐，命中精灵球','rocket-complete':'冒险徽章已获得',
  'practice-free':'自由练习真实球路','practice-left-ramp':'练习命中左坡道','practice-right-ramp':'练习命中右坡道',
};
export function storyView(state:Readonly<GameState>){
  const stageId=storyStage(state);
  const countdownSeconds=stageId==='lake-right'&&state.progress.leftRampAt!==null?Math.max(1,Math.ceil(8-(state.elapsed-state.progress.leftRampAt))):null;
  return {stageId,objectiveText:stageObjectives[stageId],dialogue:state.dialogue,dialogueCueId:state.dialogueCueId,eventText:state.message,countdownSeconds,practiceHits:state.practiceHits,practiceTarget:state.practiceTarget} as const;
}
export function refreshTimedGuidance(input:GameState):GameState {
  if(input.playMode!=='adventure'||input.phase!=='playing'||input.chapter!=='lake'||input.progress.leftRampAt===null||input.elapsed-input.progress.leftRampAt<=8)return input;
  const state=structuredClone(input);state.progress.leftRampAt=null;state.message='八秒窗口结束，重新命中左坡道开始连击。';state.messageKind='shot';state.revision++;return state;
}
function cue(state:GameState,id:NarrationCueId){
  if(!state.heardCues.includes(id))state.heardCues.push(id);
  state.dialogueCueId=id;state.dialogue=narrationText(id);
}
export function objectives(state: GameState) {
  const p = state.progress;
  if(state.playMode==='practice')return [{text:stageObjectives[storyStage(state)],value:state.practiceHits,max:Math.max(1,state.practiceHits+1)}];
  switch (state.chapter) {
    case 'forest': return [ { text: '探索草丛', value: p.bumpers, max: 6 }, { text: '命中左上精灵球', value: p.catches, max: 3 } ];
    case 'lake': return [ { text: '点亮三个训练靶', value: p.training.length, max: 3 }, { text: '左 → 右坡道连击', value: p.pairs, max: 2 } ];
    case 'mountain': return [ { text: '探索左右环轨', value: p.orbits.length, max: 2 }, { text: ['依次：左坡道 → 右坡道 → 精灵球', '下一步：右坡道 → 精灵球', '下一步：左上精灵球', '山地挑战完成'][p.sequence], value: p.sequence, max: 3 } ];
    case 'rocket': return [ allRoutesDone(p)?{text:'最后：命中精灵球',value:p.catches,max:1}:p.multiball?{text:'四条线路各两次',value:routes.reduce((sum,id)=>sum+p.routes[id],0),max:8}:p.multiballQualified?{text:'命中喵喵，启动三球',value:0,max:1}:{text:'点亮 B-A-T-T-L-E',value:p.battle.length,max:6}, ...routes.map(id => ({ text: `${id.includes('left') ? '左' : '右'}${id.includes('ramp') ? '坡道' : '环轨'}`, value: p.routes[id], max: 2 })) ];
  }
}
export function applyShot(input: GameState, shot: ShotEvent): { state: GameState; spawnMultiball: boolean; completed: boolean; narrationCueId:NarrationCueId|null } {
  if (input.playMode!=='adventure'||input.phase !== 'playing' || !Number.isFinite(shot.time) || shot.time<0 || !shotIds[shot.kind]?.includes(shot.id)) return { state: input, spawnMultiball: false, completed: false,narrationCueId:null };
  const state = structuredClone(input); const p = state.progress;
  const previousCue=state.dialogueCueId;
  state.elapsed=Math.max(state.elapsed,shot.time);
  let spawnMultiball = false; let completed = false;
  state.revision++; state.messageKind = 'shot';
  if (shot.kind === 'route') {
    state.combo = shot.time - state.lastRouteAt <= 8 ? Math.min(3, state.combo + 1) : 1;
    state.lastRouteAt = shot.time; state.score += 1000 * state.combo;
    state.message = state.combo > 1 ? `漂亮！连续击球 ×${state.combo}` : '轨道完成！继续瞄准亮起的目标。';
  } else { state.score += 100; }
  if (state.chapter === 'forest') {
    if (shot.kind === 'bumper') { p.bumpers = Math.min(6, p.bumpers + 1); state.message = p.bumpers === 6 ? '发现妙蛙种子！沿蓝色坡道命中左上精灵球。' : `草丛探索 ${p.bumpers} / 6`;if(input.progress.bumpers<6&&p.bumpers===6)cue(state,'forest-discovered'); }
    if (shot.kind === 'capture' && p.bumpers >= 6) { p.catches = Math.min(3, p.catches + 1); state.message = `捕捉进度 ${p.catches} / 3`;if(p.catches===1)cue(state,'forest-catch'); }
    completed = p.catches >= 3;
  } else if (state.chapter === 'lake') {
    if (shot.kind === 'training') { addUnique(p.training, shot.id); state.message = `训练目标 ${p.training.length} / 3`;if(input.progress.training.length<3&&p.training.length===3)cue(state,'lake-trained'); }
    if (p.training.length >= 3 && shot.kind === 'route') {
      if (shot.id === 'left-ramp') { p.leftRampAt = shot.time; state.message = '八秒内命中右坡道，完成连击！'; }
      if (shot.id === 'right-ramp' && p.leftRampAt !== null) { if (shot.time - p.leftRampAt <= 8){p.pairs = Math.min(2, p.pairs + 1);state.message=`左右坡道配合 ${p.pairs} / 2`;if(p.pairs===1)cue(state,'lake-paired');}else state.message='八秒窗口结束，重新命中左坡道开始连击。'; p.leftRampAt = null; }
    }
    completed = p.pairs >= 2;
  } else if (state.chapter === 'mountain') {
    if (shot.kind === 'route' && (shot.id === 'left-orbit' || shot.id === 'right-orbit')){addUnique(p.orbits, shot.id);if(input.progress.orbits.length<2&&p.orbits.length===2)cue(state,'mountain-scouted');}
    if (p.orbits.length >= 2) {
      const expected = ['left-ramp', 'right-ramp', 'capture'][p.sequence];
      if ((shot.kind === 'route' && shot.id === expected) || (shot.kind === 'capture' && expected === 'capture')){p.sequence++;state.message=`山地挑战 ${p.sequence} / 3`;if(p.sequence===1)cue(state,'mountain-challenge');}
    }
    completed = p.sequence >= 3;
  } else {
    if (shot.kind === 'battle'&&!allRoutesDone(p)) { addUnique(p.battle, shot.id); if (p.battle.length === 6){p.multiballQualified = true;if(input.progress.battle.length<6){state.message='六区已齐，命中喵喵启动三球。';cue(state,'rocket-qualified');}} }
    if (shot.kind === 'meowth' && p.multiballQualified && !p.multiball&&!allRoutesDone(p)) { p.multiball = true; p.multiballQualified = false; state.activeBalls = 3; spawnMultiball = true; state.message = '火箭队三球！完成四条线路，各两次！';cue(state,'rocket-multiball'); }
    if (shot.kind === 'route' && p.multiball && routes.includes(shot.id as RouteId)) p.routes[shot.id as RouteId] = Math.min(2, p.routes[shot.id as RouteId] + 1);
    if(!allRoutesDone(input.progress)&&allRoutesDone(p)){state.message='四条线路已完成，命中精灵球完成挑战！';cue(state,'rocket-capture');}
    if (shot.kind === 'capture' && allRoutesDone(p)) { p.catches = 1; completed = true; }
  }
  if (completed) { state.phase = 'won'; state.activeBalls = 0; state.score += 10000 + (3 - state.ball) * 1000; state.message = chapterOf(state.chapter).ending; state.messageKind = 'success';cue(state,endCue(state.chapter)); }
  return { state, spawnMultiball, completed,narrationCueId:state.dialogueCueId!==previousCue&&!input.heardCues.includes(state.dialogueCueId)?state.dialogueCueId as NarrationCueId:null };
}
export function ballDrained(input: GameState, remaining: number, force = false): { state: GameState } {
  const state = structuredClone(input); state.activeBalls = remaining;
  if (state.phase !== 'playing') return { state };
  if (remaining >= 1) {
    if (remaining === 1 && state.progress.multiball) { state.progress.multiball = false; state.progress.multiballQualified = false; state.progress.battle = []; state.message = allRoutesDone(state.progress)?'线路已齐！瞄准精灵球，完成最后捕捉。':'多球结束，线路进度保留。再次打齐 B-A-T-T-L-E 可重启。';if(allRoutesDone(state.progress))cue(state,'rocket-capture');else {state.dialogueCueId='rocket-retry';state.dialogue='伙伴们别急，线路还在。我们再找一次破绽！';}state.revision++; }
    return { state };
  }
  state.progress.multiball = false; state.progress.multiballQualified = false; state.progress.battle = [];
  if (state.ball >= 3) { state.phase = 'lost'; state.message = '本次挑战结束。已经完成的章节会保留，再试一次吧。';state.dialogueCueId='adventure-retry';state.dialogue='这回先休息一下。伙伴们都在，再试一次吧！'; }
  else { state.ball++; state.phase = 'ready'; state.message = `第 ${state.ball} 颗球已就位 · 按 Space 手动发球，任务进度已保留。`; }
  state.messageKind = force ? 'tilt' : 'drain'; state.revision++;
  return { state };
}
