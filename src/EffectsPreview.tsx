import {ShotNotice} from './ShotNotice';
import './EffectsPreview.css';
import {useEffect,useRef,useState} from 'react';
import {initializePhysics,PinballPhysics} from './physics';
import {geometry,trackEdges} from './geometry';
import {TableScene} from './TableScene';
import {createEffectsPreviewFixtures} from './effectsPreviewFixtures';
import {deriveTableVisualState,lampIds} from './tablePresentation';
import type {EffectsPreviewFixture} from './effectsPreviewFixtures';

// This module is dynamically loaded only by the explicit development query.
// It deliberately never imports GameController, save, or audio, and has no storage path.
const fixtures=createEffectsPreviewFixtures();
export function EffectsPreview(){
  const container=useRef<HTMLDivElement>(null),scene=useRef<TableScene|null>(null),physics=useRef<PinballPhysics|null>(null);
  const selected=useRef<EffectsPreviewFixture>(fixtures[0]),playback=useRef({paused:false,hidden:false,reduced:false,enabled:true});
  const [,tick]=useState(0);
  const [id,setId]=useState(fixtures[0].id),[paused,setPaused]=useState(false),[reduced,setReduced]=useState(false),[enabled,setEnabled]=useState(true),[ready,setReady]=useState(false),[error,setError]=useState('');
  const [bridgeProbe,setBridgeProbe]=useState<'none'|'lower'|'upper'|'both'|'left-ground'>('none');
  const current=fixtures.find(f=>f.id===id)!,visual=deriveTableVisualState(current.state);
  useEffect(()=>{
    let cancelled=false,raf=0,last:number|null=null,wasSuspended=true,lastNotify=0;
    const visibility=()=>{playback.current.hidden=document.hidden;last=null;};
    visibility();document.addEventListener('visibilitychange',visibility);
    initializePhysics().then(()=>{
      if(cancelled||!container.current)return;
      const p=new PinballPhysics(geometry);p.enabled=false;physics.current=p;
      const s=new TableScene(container.current,p);scene.current=s;
      s.effectsEnabled=playback.current.enabled;s.reducedMotion=playback.current.reduced;
      const render=(now:number)=>{
        if(cancelled)return;
        const suspended=playback.current.paused||playback.current.hidden;
        const delta=suspended||wasSuspended||last===null?0:Math.max(0,(now-last)/1000);
        last=now;wasSuspended=suspended;s.render(selected.current.state,{delta,suspended});if(now-lastNotify>80){tick(n=>n+1);lastNotify=now;}raf=requestAnimationFrame(render);
      };
      raf=requestAnimationFrame(render);setReady(true);
    }).catch(e=>{scene.current?.dispose();physics.current?.dispose();scene.current=null;physics.current=null;if(!cancelled)setError(String(e));});
    return()=>{cancelled=true;cancelAnimationFrame(raf);document.removeEventListener('visibilitychange',visibility);scene.current?.dispose();physics.current?.dispose();scene.current=null;physics.current=null;};
  },[]);
  const pause=(value:boolean)=>{playback.current.paused=value;setPaused(value);};
  const replay=(next=selected.current,freeze=false)=>{
    selected.current=next;setId(next.id);
    const s=scene.current;if(!s)return;
    s.clearFeedback();
    // Adopt the new chapter/state before queuing its accepted event so the
    // scene's chapter lifecycle cannot discard that same event on first render.
    const suspended=playback.current.paused||playback.current.hidden;
    s.render(next.state,{delta:0,suspended});
    if(suspended)return;
    if(next.feedback)s.shotFeedback(next.feedback);
    if(freeze){s.render(next.state,{delta:.08,suspended:false});pause(true);s.render(next.state,{delta:0,suspended:true});}
    else pause(false);
  };
  // Visual layer probe only: two stationary production ball meshes at the
  // actual shared ramp samples. It does not run a shot or award route progress.
  const showBridgeProbe=(layer:typeof bridgeProbe)=>{
    const p=physics.current;p?.clearBalls();setBridgeProbe(layer);
    if(!p)return;
    const ramp=geometry.tracks.find(track=>track.id==='right-ramp');
    const left=geometry.tracks.find(track=>track.id==='left-return');
    if(!ramp||!left)return;
    const edges=trackEdges(ramp);
    for(const index of layer==='both'?[1,94]:layer==='lower'?[1]:layer==='upper'?[94]:[]){
      const at=edges[index].center;p.addBall({x:at.x,y:at.y+geometry.dimensions.ballRadius+.001,z:at.z});
    }
    if(layer==='left-ground'){
      const at=trackEdges(left)[50].center;
      p.addBall({x:at.x,y:geometry.dimensions.ballRadius+.001,z:at.z});
    }
    scene.current?.render(selected.current.state,{delta:0,suspended:true});
  };
  return <main className={`effects-preview ${reduced?'reduced-motion':''}`}>
    <header className="effects-preview-header"><div><strong>开发效果样例 · 非实际游戏 / 不保存</strong><p>离线状态由现行规则派生；不实例化玩家控制器、不读写存档，也不代表自然通关。</p></div><a href="/">返回正常球局</a></header>
    <section className="effects-preview-layout">
      <div className="effects-preview-stage" aria-label="开发样例球台"><div className="table-canvas" ref={container}/>{!ready&&<div className="table-overlay">{error||'正在载入生产球台…'}</div>}<p className="effects-preview-stamp">离线表现夹具 · 同生产球台 / 同镜头</p></div>
      <aside className="effects-preview-panel"><h1>台内效果对照</h1><label>规则代表状态<select aria-label="规则代表状态" value={id} disabled={!ready} onChange={e=>replay(fixtures.find(f=>f.id===e.target.value)!)}>{fixtures.map(f=><option value={f.id} key={f.id}>{f.label}</option>)}</select></label><p>{current.description}</p><div className="effects-preview-award"><ShotNotice cue={scene.current?.feedbackCue}/></div>
        <div className="effects-preview-actions"><button className="primary" disabled={!ready||!current.feedback||paused} onClick={()=>replay()}>重播当前已接受事件</button><button disabled={!ready||!current.feedback||paused} onClick={()=>replay(selected.current,true)}>重播并定格 0.08 秒</button><button disabled={!ready} onClick={()=>pause(!paused)}>{paused?'继续表现时钟':'暂停表现时钟'}</button></div>
        <div className="effects-preview-bridge"><strong>坡道桥层静态核对 · 非自然球路</strong><p>右侧同投影交叉：共享轨迹下层 sample 1、上层 sample 94；左侧地面球位于返还桥 sample 50 下方。只核对画面遮挡，不计分。</p><div>{([['lower','右下层'],['upper','右上层'],['both','右双层'],['left-ground','左桥下'],['none','清除球']] as const).map(([layer,label])=><button key={layer} disabled={!ready} aria-pressed={bridgeProbe===layer} onClick={()=>showBridgeProbe(layer)}>{label}</button>)}</div></div>
        <label><input type="checkbox" checked={enabled} onChange={e=>{const value=e.target.checked;playback.current.enabled=value;setEnabled(value);if(scene.current)scene.current.effectsEnabled=value;}}/> 新效果开关 · 同镜头对照</label>
        <label><input type="checkbox" checked={reduced} onChange={e=>{const value=e.target.checked;playback.current.reduced=value;setReduced(value);if(scene.current)scene.current.reducedMotion=value;}}/> 减少动画 · 无脉冲 / 位移 / 粒子</label>
        <p className="effects-preview-status" role="status">{paused?'表现时钟已暂停':'表现时钟运行中'} · 物理球局未运行 · 不计入玩家记录</p>
        <details><summary>真实语义状态与事件</summary><p>章节 {current.state.chapter} · revision {current.state.revision} · combo {current.state.combo}</p><p>里程碑：{current.feedback?.milestones.map(m=>m.kind).join(' / ')||'无已接受事件'}</p><ul>{lampIds.filter(l=>visual.lamps[l].mode!=='off').map(l=><li key={l}>{l} · {visual.lamps[l].mode}</li>)}</ul></details>
      </aside>
    </section>
  </main>;
}
