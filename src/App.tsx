import {ShotNotice} from './ShotNotice';
import {assetUrl} from './runtimeAssets';
import {BackupControls} from './BackupControls';
import {useEffect,useRef,useState} from 'react';
import {ArrowLeft,ArrowRight,Baseball,BookOpen,Check,Fire,Flag,GameController as GameIcon,Gear,Leaf,Lock,Mountains,Pause,Play,Trophy,Waves,Wrench,X} from '@phosphor-icons/react';
import {initializePhysics} from './physics';
import {GameController} from './GameController';
import {chapterOf,orderedChapters} from './theme';
import {newGame,objectives,storyView} from './story';
import {emptySave,canPlay} from './save';
import {ModalSession,dialogKeys,gameInputCodes} from './ModalSession';
import type {ChapterId,Settings,GameState,SaveData,Phase,PracticeTarget} from './types';
const icons:Record<ChapterId,typeof Leaf>={forest:Leaf,lake:Waves,mountain:Mountains,rocket:Fire};
const numerals:Record<number,string>={1:'一',2:'二',3:'三',4:'四'};
type Modal='settings'|'chapters'|'dex'|'practice'|'ending'|null;
const practiceChoices:{id:PracticeTarget;title:string;description:string}[]=[
 {id:'free',title:'自由练习',description:'探索真实球路，熟悉挡板与力度。'},
 {id:'left-ramp',title:'左坡道',description:'练习蓝色入坡与左上精灵球附近的路线。'},
 {id:'right-ramp',title:'右坡道',description:'练习右侧入坡、环轨与回程。'},
];
export function App(){
 const container=useRef<HTMLDivElement>(null),game=useRef<GameController|null>(null),dialog=useRef<HTMLElement>(null);
 const modalSession=useRef(new ModalSession()),restoreFocus=useRef<HTMLElement|null>(null);
 const[,refresh]=useState(0),[error,setError]=useState(''),[loaded,setLoaded]=useState(false),[modal,setModal]=useState<Modal>(null),[showDebug,setDebug]=useState(false),[endingChapter,setEndingChapter]=useState<ChapterId>('forest');
 const[pageHidden,setPageHidden]=useState(()=>typeof document!=='undefined'&&document.hidden);
 useEffect(()=>{const changed=()=>setPageHidden(document.hidden);document.addEventListener('visibilitychange',changed);return()=>document.removeEventListener('visibilitychange',changed);},[]);
 useEffect(()=>{let cancelled=false;initializePhysics().then(()=>{if(cancelled||!container.current)return;const g=new GameController(container.current);game.current=g;g.onChange=()=>refresh(n=>n+1);setLoaded(true);}).catch(e=>setError(String(e)));return()=>{cancelled=true;game.current?.dispose();game.current=null;};},[]);
 const g=game.current,s=g?.state??newGame('forest'),save=g?.save??emptySave(),chapter=chapterOf(s.chapter),chapters=orderedChapters();
 const open=(value:Exclude<Modal,null>)=>{if(modal)return;modalSession.current.begin(game.current,document.activeElement instanceof HTMLElement?document.activeElement:null);setModal(value);};
 const close=()=>{restoreFocus.current=modalSession.current.end(game.current);setModal(null);};
 const select=(id:ChapterId)=>{if(!game.current||!canPlay(game.current.save,id))return;game.current.selectChapter(id);restoreFocus.current=modalSession.current.end(game.current,true);setModal(null);};
 const startPractice=(target:PracticeTarget)=>{if(!game.current)return;game.current.startPractice(target);restoreFocus.current=modalSession.current.end(game.current,true);setModal(null);};
 const replayEnding=(id:ChapterId)=>{setEndingChapter(id);setModal('ending');};
 useEffect(()=>{
   if(!modal){const target=restoreFocus.current;restoreFocus.current=null;if(target){if(target.isConnected)target.focus();else document.querySelector<HTMLElement>('button[aria-label="打开图鉴"]')?.focus();}return;}
   const element=dialog.current;if(!element)return;element.querySelector<HTMLElement>('button')?.focus();
   const keydown=(event:KeyboardEvent)=>dialogKeys(event,element,close);
   const keyup=(event:KeyboardEvent)=>{if(event.code==='Escape'||gameInputCodes.includes(event.code))event.stopImmediatePropagation();};
   window.addEventListener('keydown',keydown,true);window.addEventListener('keyup',keyup,true);
   return()=>{window.removeEventListener('keydown',keydown,true);window.removeEventListener('keyup',keyup,true);};
 },[modal]);
 const update=(key:keyof Settings,value:number|boolean)=>game.current?.updateSettings({...save.settings,[key]:value});
 const paused=s.phase==='paused',finished=s.phase==='won'||s.phase==='lost',victory=s.phase==='won',practice=s.playMode==='practice';
 return <div className={`app ${save.settings.reducedMotion?'reduced-motion':''} ${paused||modal||pageHidden?'presentation-suspended':''}`}>
  <header className="topbar" inert={modal?true:undefined}><div className="brand"><GameIcon size={33} weight="duotone"/><div><strong>宝可梦</strong><span>弹珠冒险</span></div></div><span className="wordmark">POKÉMON PINBALL ADVENTURE</span><nav aria-label="游戏菜单"><button className="mode-entry" title="练习模式" aria-label="选择练习目标" disabled={!loaded} onClick={()=>open('practice')}>练习</button><button title="选择章节" aria-label="选择冒险章节" disabled={!loaded} onClick={()=>open('chapters')}><Flag/></button><button title="图鉴" aria-label="打开图鉴" disabled={!loaded} onClick={()=>open('dex')}><BookOpen/></button><button title="声音与画面" aria-label="声音与画面设置" disabled={!loaded} onClick={()=>open('settings')}><Gear/></button><button title={paused?'继续':'暂停'} aria-label={paused?'继续游戏':'暂停游戏'} disabled={!loaded||finished} onClick={()=>paused?g?.resume():g?.pause()}>{paused?<Play/>:<Pause/>}</button></nav></header>
  <main className="game-layout" inert={modal?true:undefined}>
   <section className="table-stage" aria-label="弹珠球台">
    <div ref={container} className="table-canvas"/>
    {!loaded&&<div className="table-overlay"><p>{error?'球台加载失败':'正在准备球台…'}</p>{error&&<><small>{error}</small><button onClick={()=>location.reload()}>重新加载</button></>}</div>}
    {paused&&!modal&&<div className="table-overlay"><div className="pause-panel"><Pause size={34}/><h2>{practice?'练习暂停':'冒险暂停'}</h2><p>{g?.previousPhase==='ready'?'准备好后，继续发球。':'准备好后，继续这一颗球。'}</p><button className="primary" onClick={()=>g?.resume()}>继续游戏 <Play weight="fill"/></button>{practice?<button className="quiet" onClick={()=>g?.exitPractice()}>退出练习</button>:<button className="quiet" onClick={()=>open('chapters')}>选择章节</button>}</div></div>}
    {finished&&<div className="table-overlay"><div className={`pause-panel result-panel ${victory?'victory':''}`}><Trophy size={44} color="#ffdc67"/><p className="eyebrow">{victory?'CHAPTER COMPLETE':'TRY AGAIN'}</p><h2>{victory?(chapter.next?`${chapter.companion}加入队伍`:'冒险徽章，获得！'):'再来一次，训练家'}</h2><p>{s.message}</p><div className="result-score" aria-label="本章得分">{s.score.toLocaleString()}</div><small>{victory?(g?.storageMessage?'保存暂不可用；图鉴与章节记录仅在本页保留。':'图鉴与章节记录已保存'):'已完成章节与最高分保留；本章从三颗球重新开始。'}</small><button className="primary" onClick={()=>select(victory&&chapter.next?chapter.next:s.chapter)}>{victory&&chapter.next?`前往${chapterOf(chapter.next).name}`:victory?'重玩本章':'重新挑战'} <ArrowRight/></button>{victory&&chapter.next&&<button className="quiet" onClick={()=>select(s.chapter)}>重玩本章</button>}<button className="quiet" onClick={()=>open('chapters')}>选择章节</button>{victory&&!chapter.next&&<button className="quiet" onClick={()=>open('dex')}>查看完整图鉴 <BookOpen/></button>}</div></div>}
    <div className="table-caption"><span>{practice?`练习 · 第 ${s.ball} 颗球 · 手动续球`:s.phase==='playing'?(s.progress.multiball?'火箭队 · 多球挑战':`第 ${s.ball} 颗球`):s.phase==='ready'?`第 ${s.ball} 颗球 · 等待手动发球`:'HOME EDITION PLUS'}</span><span>{s.combo>1?`COMBO ×${s.combo}`:'森林 · 湖泊 · 山地 · 沙漠'}</span></div>
   </section>
   <AdventurePanel state={s} save={save} game={g} loaded={loaded} openChapters={()=>open('chapters')} openPractice={()=>open('practice')} exitPractice={()=>g?.exitPractice()}/>
  </main>
  {modal&&<div className="modal-scrim" onClick={close}><section ref={dialog} tabIndex={-1} className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" onClick={e=>e.stopPropagation()}><header><h2 id="modal-title">{modal==='settings'?'声音与画面':modal==='chapters'?'选择章节':modal==='dex'?'伙伴图鉴':modal==='practice'?'选择练习目标':'冒险回忆'}</h2><button aria-label="关闭" onClick={close}><X/></button></header>
    {modal==='settings'?<><p>声音、画面设置与章节进度保存在当前来源。</p>{(['music','sound','voice']as const).map((key,i)=><label className="setting" key={key}><span>{['背景音乐','碰撞音效','中文语音'][i]}</span><input type="range" min="0" max="1" step=".01" value={save.settings[key]} onChange={e=>update(key,+e.target.value)}/><output>{Math.round(save.settings[key]*100)}%</output></label>)}<label className="setting"><span>显示剧情字幕</span><input type="checkbox" checked={save.settings.subtitles} onChange={e=>update('subtitles',e.target.checked)}/></label><label className="setting"><span>减少动画和灯光闪烁</span><input type="checkbox" checked={save.settings.reducedMotion} onChange={e=>update('reducedMotion',e.target.checked)}/></label><button className="quiet" onClick={()=>{setDebug(!showDebug);if(g)g.scene.debug=!showDebug;}}><Wrench/>{showDebug?'隐藏':'查看'}碰撞校准线</button><BackupControls snapshot={()=>game.current!.exportBackup()} importSave={raw=>{const message=game.current!.importBackup(raw);modalSession.current.restarted();return message;}}/></>:modal==='practice'?<><p>练习使用真实球台和无限手动续球，不改变正式章节、图鉴或最高分。退出后回到当前正式章节第一球。</p><div className="practice-choices">{practiceChoices.map(choice=><button key={choice.id} className="practice-choice" onClick={()=>startPractice(choice.id)}><strong>{choice.title}</strong><small>{choice.description}</small><ArrowRight/></button>)}</div></>:modal==='ending'?<div className="ending-replay"><img src={assetUrl(chapterOf(endingChapter).portrait)} alt={chapterOf(endingChapter).companion}/><p className="eyebrow">第{numerals[chapterOf(endingChapter).order]}章 · {chapterOf(endingChapter).name}</p><p>{chapterOf(endingChapter).ending}</p><small>{endingChapter==='rocket'?'冒险徽章已收入图鉴':'伙伴已加入图鉴'}</small></div>:<><p>{modal==='chapters'?'每章三颗球。完成的章节可以重玩；切换后从本章第一颗球开始。':`已收集 ${save.completed.length} / ${chapters.length} · 伙伴与冒险徽章跨局保留。`}</p>{chapters.map(c=>{const unlocked=canPlay(save,c.id),done=save.completed.includes(c.id),content=<><img src={assetUrl(c.portrait)} alt={modal==='dex'?c.companion:''} className={done?'':'uncollected'}/><div><strong>{modal==='chapters'?`第${numerals[c.order]??c.order}章 · ${c.name}`:c.companion}</strong><small>{modal==='chapters'?unlocked?`最高分 ${(save.scores[c.id]??0).toLocaleString()}${done?' · 已完成':''}`:`完成${chapterOf(c.prerequisite!).name}后解锁`:done?c.ending:`完成${c.name}${c.id==='rocket'?'，获得冒险徽章':'，邀请伙伴加入'}`}</small></div>{done?<Check/>:!unlocked||modal==='dex'?<Lock/>:<ArrowRight/>}</>;return modal==='chapters'?<div className="chapter-entry" key={c.id}><button className="chapter-row" disabled={!unlocked} onClick={()=>select(c.id)}>{content}</button>{done&&<button className="replay-ending" onClick={()=>replayEnding(c.id)} aria-label={`回看${c.name}尾声`}>回看尾声</button>}</div>:<article className={`chapter-entry dex-entry ${done?'collected':''}`} key={c.id}><div className="chapter-row dex-row">{content}</div>{done&&<button className="replay-ending" onClick={()=>replayEnding(c.id)} aria-label={`回看${c.name}尾声`}>回看尾声</button>}</article>;})}</>}
    <button className="primary" onClick={close}>返回球台</button>
  </section></div>}
 </div>;
}

// Shared by the live game and isolated layout fixtures; fixtures never alter runtime state.
export function AdventurePanel({state:s,save,game:g,loaded,openChapters,openPractice,exitPractice}:{state:GameState;save:SaveData;game:GameController|null;loaded:boolean;openChapters:()=>void;openPractice?:()=>void;exitPractice?:()=>void}){
 const chapter=chapterOf(s.chapter),chapters=orderedChapters(),list=objectives(s),view=storyView(s),paused=s.phase==='paused',victory=s.phase==='won',practice=s.playMode==='practice';
 return (   <aside className={`story-panel ${list.length>3?'many-objectives':''}`} style={{'--chapter-color':chapter.color} as React.CSSProperties}>
    <h1>{practice?'练习模式':`第${numerals[chapter.order]??chapter.order}章 · ${chapter.name}`}<span/></h1>
    {practice&&<div className="practice-strip"><span>真实物理 · 无限手动续球 · 不计入正式进度</span><button onClick={openPractice}>更换目标</button><button onClick={exitPractice}>退出练习</button></div>}
    <div className={`story-screen chapter-${s.chapter} stage-${view.stageId} ${paused?'is-paused':''} ${victory?'celebration':''}`} key={`${s.chapter}-${view.stageId}`}>
      {s.chapter==='forest'?<div className="forest-art" role="img" aria-label="皮卡丘和妙蛙种子在森林中相遇"/>:<><div className="scene-photo" style={{backgroundImage:`url(${assetUrl(`/assets/scene-${s.chapter}.png`)})`}} role="img" aria-label={`${chapter.place}冒险场景`}/><span className="scene-shade" aria-hidden="true"/><span className="scene-depth" aria-hidden="true"/><img className="story-pikachu" src={assetUrl('/assets/pikachu.png')} alt="皮卡丘"/>{s.chapter==='rocket'&&victory?<img className="story-companion badge-reveal" src={assetUrl(chapter.portrait)} alt="冒险徽章"/>:<img className="story-companion" src={assetUrl(s.chapter==='rocket'?'/assets/meowth.png':chapter.portrait)} alt={s.chapter==='rocket'?'火箭队的喵喵':chapter.companion}/>}<span className="scene-place">{chapter.place}</span></>}
      {victory&&<div className="scene-sparkles" aria-hidden="true">{[1,2,3,4,5,6].map(n=><i key={n}/>)}</div>}
      <ShotNotice cue={g?.scene?.feedbackCue}/><div className="screen-label"><span className="live-dot"/> {practice?'TRAINING FIELD':'ADVENTURE LOG'} <span>{String(chapter.order).padStart(2,'0')}</span></div>
      <div className="scene-milestone" aria-live="off">{view.objectiveText}</div>
    </div>
    <div className="story-guidance"><div className="current-stage"><span>当前行动</span><strong>{view.objectiveText}</strong>{view.countdownSeconds!==null&&<b className="countdown" role="timer" aria-label={`剩余 ${view.countdownSeconds} 秒`}>{view.countdownSeconds}s</b>}</div>{save.settings.subtitles&&<p className="dialogue" aria-live="polite">{view.dialogue}</p>}<p className="event-text" aria-live="polite">{view.eventText}</p></div>
    <div className="chapter-path" aria-label="冒险章节">{chapters.map(c=>{const Icon=icons[c.id],unlocked=canPlay(save,c.id),done=save.completed.includes(c.id);return <button key={c.id} className={c.id===s.chapter?'current':''} disabled={!unlocked||!loaded} onClick={openChapters} aria-label={`${c.name}${!unlocked?'，未解锁':done?'，已完成':''}`} aria-current={c.id===s.chapter?'step':undefined}><span>{!unlocked?<Lock weight="fill"/>:done?<Check weight="bold"/>:<Icon weight="fill"/>}</span><small>{c.name}</small></button>;})}</div>
    <div className="score-block"><div><label>{practice?'练习得分':'分数'}</label><small>{practice?`命中目标 ${view.practiceHits} 次`:`最高 ${String(save.scores[s.chapter]??0).padStart(6,'0')}`}</small></div><output aria-label="当前分数">{s.score.toLocaleString('en-US',{minimumIntegerDigits:6})}</output></div>
    <section className="objectives"><h2>{practice?'练习目标':'当前目标'}</h2>{practice?<div className="practice-objective"><Flag/><span>{view.objectiveText}</span><strong>累计命中 {view.practiceHits} 次</strong></div>:<div className={list.length>3?'compact-objectives':''}>{list.map((o,i)=><div className={`objective ${o.value>=o.max?'complete':''}`} key={o.text}><div className="objective-icon">{o.value>=o.max?<Check/>:i===0?<Leaf/>:<Flag/>}</div><div className="objective-body"><div><span>{o.text}</span><b>{o.value} / {o.max}</b></div><progress aria-label={o.text} value={o.value} max={o.max}/></div></div>)}</div>}</section>
    <div className="ball-status"><span>{practice?'练习球':'剩余球数'}</span><div>{(practice?[1]:[1,2,3]).map(n=><span key={n} className={practice||n>=s.ball&&s.phase!=='lost'?'ball remaining':'ball'}><Baseball weight="fill"/></span>)}</div><strong>{practice?'∞':s.phase==='lost'?0:4-s.ball}</strong></div>
    <LaunchControls phase={s.phase} loaded={loaded} locked={g?.inputLocked??false} charging={g?.charging??false} charge={g?.charge??0} power={g?.launchPower??.85} practice={practice} onPower={value=>g?.setLaunchPower(value)} onLaunch={()=>g?.launch()} onResume={()=>g?.resume()}/>
    <footer className="controls"><span><kbd><ArrowLeft/></kbd><kbd><ArrowRight/></kbd> 或 Z / 斜杠 挡板</span><span><kbd>Space</kbd> 手动发球</span><span><kbd>Esc</kbd> 暂停</span><small>X / . / ↑ 左 / 右 / 上轻推 · 两秒三次触发 Tilt</small></footer>
    {g?.storageMessage&&<p role="alert" className="save-warning">{g.storageMessage}</p>}
   </aside>);
}

export function LaunchControls({phase,loaded,locked,charging,charge,power,practice=false,onPower,onLaunch,onResume}:{phase:Phase;loaded:boolean;locked:boolean;charging:boolean;charge:number;power:number;practice?:boolean;onPower:(value:number)=>void;onLaunch:()=>void;onResume:()=>void}){
 const percent=Math.round((charging?charge:power)*100),adjustable=loaded&&phase==='ready'&&!locked&&!charging,paused=phase==='paused';
 return <div className="launch-controls">
  <label className={`launch-power ${charging?'is-charging':''}`}><span>发球力度 <output aria-live="off">{percent}%</output></span><input data-game-control="launch-power" aria-label="发球力度" aria-valuetext={`${percent}%`} type="range" min="10" max="100" step="1" value={Math.max(10,percent)} disabled={!adjustable} onChange={event=>onPower(Number(event.target.value)/100)} style={{'--power-fill':`${Math.max(0,(percent-10)/90*100)}%`} as React.CSSProperties}/></label>
  <button className="primary launch" disabled={!loaded||locked||phase==='playing'||phase==='won'||phase==='lost'||charging} onClick={paused?onResume:onLaunch}>{charging?`松开 Space 发球 · ${percent}%`:paused?practice?'继续练习':'继续冒险':phase==='playing'?'方向键控制挡板':`Space / 发球 · ${percent}%`}<Play weight="fill"/></button>
  <small className="launch-hint">{paused?'暂停中 · 继续后恢复当前球局':phase==='ready'?'等待手动发球 · 按住 Space 后松开，或点按钮':phase==='playing'?'丢球后等待玩家手动发球':'在结算面板重玩或选择章节'}</small>
 </div>;
}
