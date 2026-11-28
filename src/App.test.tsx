import {describe,it,expect} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {AdventurePanel,LaunchControls} from './App';
import {theme,chapterOf} from './theme';
import {assetUrl} from './runtimeAssets';
import {newGame} from './story';
import {newPracticeGame} from './practice';
import {emptySave,completeChapter,parseSave} from './save';
describe('chapter identity across saved progression and rendered adventure UI',()=>{
 it('renders the saved current chapter, companion, ordered nodes and targets after manifest reordering',()=>{
  const original=[...theme.chapters];try{
   theme.chapters=[original[3],original[1],original[0],original[2]];
   let save=completeChapter(completeChapter(emptySave(),'forest',13000),'lake',18000);save=parseSave(JSON.stringify(save));
   const html=renderToStaticMarkup(<AdventurePanel state={newGame(save.current)} save={save} game={null} loaded openChapters={()=>{}}/>);
   expect(html).toContain('第三章');expect(html).toContain('山地挑战');expect(html).toContain(assetUrl('/assets/charmander.png'));expect(html).not.toContain(assetUrl('/assets/squirtle.png'));expect(html).toContain('依次：左坡道 → 右坡道 → 精灵球');
   const nodes=['森林初遇，已完成','湖畔训练，已完成','山地挑战','火箭队，未解锁'].map(label=>html.indexOf(`aria-label="${label}"`));expect(nodes).toEqual([...nodes].sort((a,b)=>a-b));expect(nodes.every(n=>n>0)).toBe(true);
  }finally{theme.chapters=original;}
 });
 it('shows Meowth as the encounter and the distinct badge only after rocket victory',()=>{
  const state=newGame('rocket'),save=emptySave();const render=()=>renderToStaticMarkup(<AdventurePanel state={state} save={save} game={null} loaded openChapters={()=>{}}/>);
  expect(render()).toContain(assetUrl('/assets/meowth.png'));expect(render()).not.toContain(assetUrl('/assets/adventure-badge.svg'));state.phase='won';state.message=chapterOf('rocket').ending;
  expect(render()).toContain(assetUrl('/assets/adventure-badge.svg'));expect(render()).not.toContain(assetUrl('/assets/meowth.png'));expect(render()).toContain('冒险徽章已获得');
 });
});

describe('visible launch selection and keyboard charging readout',()=>{
 const render=(phase:'ready'|'playing'|'paused'|'won'|'lost',options:{charging?:boolean;locked?:boolean;power?:number;charge?:number}={})=>renderToStaticMarkup(<LaunchControls phase={phase} loaded locked={options.locked??false} charging={options.charging??false} power={options.power??.85} charge={options.charge??.4} onPower={()=>{}} onLaunch={()=>{}} onResume={()=>{}}/>);
 it('exposes a 10–100 percent slider with selected power and button readout for each ready ball',()=>{for(const power of [.1,.35,.85,1]){const html=render('ready',{power});expect(html).toContain('data-game-control="launch-power"');expect(html).toContain('min="10"');expect(html).toContain('max="100"');expect(html).toContain(`aria-valuetext="${Math.round(power*100)}%"`);expect(html).toContain(`发球 · ${Math.round(power*100)}%`);expect(html).not.toContain('disabled');}});
 it('follows live Space charge while disabling selection and launch; other phases lock the slider',()=>{const charging=render('ready',{charging:true,charge:.62,power:.85});expect(charging).toContain('62%');expect(charging).toContain('松开 Space 发球');expect((charging.match(/disabled/g)??[]).length).toBe(2);for(const phase of ['playing','paused','won','lost'] as const){const html=render(phase);expect(html).toMatch(/<input[^>]*disabled/);expect((html.match(/disabled/g)??[]).length).toBe(phase==='paused'?1:2);}expect((render('ready',{locked:true}).match(/disabled/g)??[]).length).toBe(2);});
});

describe('manual launch guidance after a drain or shooter return',()=>{
 it('uses ready-state guidance for every ball while retaining the current force and new desktop keys',()=>{for(const ball of [1,2,3]){const state=newGame('forest');state.ball=ball;state.message=ball===1?state.message:'等待手动发球';const game={launchPower:.5,charging:false,charge:0,inputLocked:false} as any;const html=renderToStaticMarkup(<AdventurePanel state={state} save={emptySave()} game={game} loaded openChapters={()=>{}}/>);expect(html).toContain('等待手动发球');expect(html).toContain('按住 Space 后松开');expect(html).toContain('发球 · 50%');expect(html).toContain('斜杠');expect(html).toContain('X / . / ↑');expect(html).not.toMatch(/自动救球|救球保护|Z \/ X \/ C/);}});
});

describe('stage guidance and practice display',()=>{
 it('keeps narrated dialogue separate from launch feedback and exposes the lake countdown',()=>{
  const state=newGame('lake');state.phase='playing';state.progress.training=['training-1','training-2','training-3'];state.progress.leftRampAt=2;state.elapsed=5;
  state.dialogue='杰尼龟，准备配合！';state.message='第 1 颗球已发射 · 力度 85%';
  const html=renderToStaticMarkup(<AdventurePanel state={state} save={emptySave()} game={null} loaded openChapters={()=>{}}/>);
  expect(html).toContain('stage-lake-right');expect(html).toContain('八秒内命中右坡道');expect(html).toContain('5s');
  expect(html).toMatch(/class="dialogue"[^>]*>杰尼龟，准备配合！/);expect(html).toMatch(/class="event-text"[^>]*>第 1 颗球已发射/);
  expect(html).toContain(assetUrl('/assets/scene-lake.png'));
  const muted=emptySave();muted.settings.subtitles=false;
  const withoutSubtitles=renderToStaticMarkup(<AdventurePanel state={state} save={muted} game={null} loaded openChapters={()=>{}}/>);
  expect(withoutSubtitles).not.toContain('杰尼龟，准备配合！');expect(withoutSubtitles).toContain('第 1 颗球已发射');
 });
 it('shows unlimited practice hits without a false completion denominator or official high score',()=>{
  const state=newPracticeGame('forest','left-ramp');state.practiceHits=3;state.ball=7;
  const html=renderToStaticMarkup(<AdventurePanel state={state} save={emptySave()} game={null} loaded openChapters={()=>{}}/>);
  expect(html).toContain('练习模式');expect(html).toContain('累计命中 3 次');expect(html).toContain('退出练习');expect(html).toContain('练习得分');
  expect(html).not.toContain('3 / 4');expect(html).not.toContain('最高 000000');
 });
});
