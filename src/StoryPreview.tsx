import {useState} from 'react';
import './StoryPreview.css';
import {AdventurePanel} from './App';
import {applyShot,battleIds,newGame,refreshTimedGuidance,trainingIds} from './story';
import {emptySave} from './save';
import type {ChapterId,GameState,ShotEvent} from './types';

type Preview={id:string;label:string;description:string;state:GameState};
function simulate(chapter:ChapterId,hits:ShotEvent[]):GameState{
  let state=newGame(chapter);state.phase='playing';state.activeBalls=1;
  for(const hit of hits)state=applyShot(state,hit).state;
  return state;
}
const forestHits:ShotEvent[]=Array.from({length:6},(_,i)=>({kind:'bumper',id:`bumper-${i%2}`,time:i+1}));
const lakeHits:ShotEvent[]=[...trainingIds.map((id,i)=>({kind:'training' as const,id,time:i+1})),{kind:'route',id:'left-ramp',time:4}];
const mountainHits:ShotEvent[]=[{kind:'route',id:'left-orbit',time:1},{kind:'route',id:'right-orbit',time:2},{kind:'route',id:'left-ramp',time:3},{kind:'route',id:'right-ramp',time:4}];
const rocketHits:ShotEvent[]=[...battleIds.map((id,i)=>({kind:'battle' as const,id,time:i+1})),{kind:'meowth',id:'meowth',time:7},...['left-ramp','right-ramp','left-orbit','right-orbit','left-ramp','right-ramp','left-orbit','right-orbit'].map((id,i)=>({kind:'route' as const,id,time:i+8}))];
const preview:Preview[]=[
 {id:'forest-discovery',label:'森林 · 发现伙伴',description:'规则夹具：六次有效弹跳器事件，未自然实玩。',state:simulate('forest',forestHits)},
 {id:'lake-window',label:'湖畔 · 八秒配合',description:'规则夹具：三个训练靶后左坡道，倒计时设为第 6 秒。',state:(()=>{const state=simulate('lake',lakeHits);state.elapsed=6;return state;})()},
 {id:'lake-timeout',label:'湖畔 · 倒计时超时',description:'规则夹具：左坡道已接受，超过八秒后按生产规则刷新提示；未自然实玩。',state:(()=>{const state=simulate('lake',lakeHits);state.elapsed=13;return refreshTimedGuidance(state);})()},
 {id:'mountain-capture',label:'山地 · 最后捕捉',description:'规则夹具：左右环轨与左右坡道已按顺序接受。',state:simulate('mountain',mountainHits)},
 {id:'rocket-capture',label:'火箭队 · 线路完成',description:'规则夹具：六区、喵喵、多球四线路均由规则事件接受。',state:simulate('rocket',rocketHits)},
 {id:'rocket-complete',label:'火箭队 · 尾声徽章',description:'规则夹具：最终精灵球事件被接受；这不是自然通关。',state:simulate('rocket',[...rocketHits,{kind:'capture',id:'capture',time:16}])},
];
export function StoryPreview(){
  const [id,setId]=useState(preview[0].id),chosen=preview.find(item=>item.id===id)!;
  return <main className="story-preview"><div className="story-preview-intro"><p className="eyebrow">DEV STORY FIXTURE</p><h1>开发剧情样例 · 非实际游戏</h1><p>右侧直接使用生产 AdventurePanel。状态来自现行规则接受的离线事件；没有物理发球、图鉴保存或自然通关。</p><label>代表阶段<select value={id} onChange={event=>setId(event.target.value)}>{preview.map(item=><option key={item.id} value={item.id}>{item.label}</option>)}</select></label><p>{chosen.description}</p><a href="/">返回正常球局</a></div><AdventurePanel state={chosen.state} save={emptySave()} game={null} loaded openChapters={()=>{}}/></main>;
}
