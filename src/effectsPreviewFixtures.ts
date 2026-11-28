import { applyShot, battleIds, newGame, trainingIds } from './story';
import { deriveTableShotFeedback } from './tablePresentation';
import type { TableShotFeedback } from './tablePresentation';
import type { ChapterId, GameState, ShotEvent } from './types';

type Hit = Readonly<{kind:ShotEvent['kind'];id:string;time:number}>;
export type EffectsPreviewFixture = Readonly<{
  id:string; label:string; description:string; state:GameState; feedback:TableShotFeedback|null;
}>;
const bumpers:Hit[]=Array.from({length:6},(_,i)=>({kind:'bumper',id:i%2?'bumper-1':'bumper-0',time:i+1}));
const captures:Hit[]=Array.from({length:3},(_,i)=>({kind:'capture',id:'capture',time:i+7}));
const training:Hit[]=trainingIds.map((id,i)=>({kind:'training',id,time:i+1}));
const battle:Hit[]=battleIds.map((id,i)=>({kind:'battle',id,time:i+1}));
const multiball:Hit[]=[...battle,{kind:'meowth',id:'meowth',time:7}];
const rocketRoutes:Hit[]=[
  {kind:'route',id:'left-ramp',time:8},{kind:'route',id:'right-ramp',time:9},
  {kind:'route',id:'left-orbit',time:10},{kind:'route',id:'right-orbit',time:11},
  {kind:'route',id:'left-ramp',time:12},{kind:'route',id:'right-ramp',time:13},
  {kind:'route',id:'left-orbit',time:14},{kind:'route',id:'right-orbit',time:15},
];
function fixture(id:string,label:string,description:string,chapter:ChapterId,hits:readonly Hit[]):EffectsPreviewFixture {
  let state=newGame(chapter),feedback:TableShotFeedback|null=null;
  if(hits.length)state.phase='playing';
  for(const hit of hits){
    const before={...state,elapsed:hit.time};
    const result=applyShot(before,hit);
    if(result.state===before)throw new Error(`Preview fixture contains a rejected event: ${id}/${hit.id}`);
    state=result.state;feedback=deriveTableShotFeedback(before,state,hit);
  }
  return {id,label,description,state,feedback};
}

/** Offline, rule-derived representative states. Never a gameplay or storage entry point. */
export function createEffectsPreviewFixtures():readonly EffectsPreviewFixture[] {
  return [
    fixture('forest-start','森林 · 开局指引','未命中任何目标；探索灯与两弹跳器仅作常态引导。','forest',[]),
    fixture('forest-discovery','森林 · 探索完成','离线接受六次弹跳器事件，首次解锁捕捉与蓝坡道指引。','forest',bumpers),
    fixture('forest-capture','森林 · 捕捉 1 / 3','离线规则已完成探索，再接受一次有效捕捉；展示进度增长。','forest',[...bumpers,captures[0]]),
    fixture('forest-complete','森林 · 章节完成','离线规则派生六次探索与三次捕捉，展示结算短演出。','forest',[...bumpers,...captures]),
    fixture('lake-training','湖畔 · 三训练靶','离线依次接受三个稳定训练靶，解锁左右坡道连击指引。','lake',training),
    fixture('lake-combo','湖畔 · 坡道连击','离线训练完成后接受左、右坡道，间隔 0.7 秒，真实规则 combo ×2。','lake',[...training,{kind:'route',id:'left-ramp',time:4},{kind:'route',id:'right-ramp',time:4.7}]),
    fixture('mountain-next','山地 · 下一条右坡道','离线接受双环轨与左坡道，下一目标按真实顺序指向右坡道。','mountain',[{kind:'route',id:'left-orbit',time:1},{kind:'route',id:'right-orbit',time:2},{kind:'route',id:'left-ramp',time:3}]),
    fixture('rocket-one-star','火箭队 · 第一颗星','只接受 battle-B；其余五星仍是待命中目标。','rocket',[battle[0]]),
    fixture('rocket-qualified','火箭队 · 多球资格','六个稳定 battle ID 全部接受后，喵喵才成为可触发目标。','rocket',battle),
    fixture('rocket-multiball','火箭队 · 多球启动','离线取得资格后接受喵喵事件；代表状态，不释放或保存玩家球局。','rocket',multiball),
    fixture('rocket-combo','火箭队 · 多球线路连击','离线多球状态接受左右坡道事件，展示真实规则的路线与 combo 反馈。','rocket',[...multiball,rocketRoutes[0],{kind:'route',id:'right-ramp',time:8.7}]),
    fixture('rocket-complete','火箭队 · 终章完成','离线多球完成四线路各两次，再接受有效捕捉；不是实玩通关证据。','rocket',[...multiball,...rocketRoutes,{kind:'capture',id:'capture',time:16}]),
  ];
}
