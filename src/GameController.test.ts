import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { initializePhysics } from './physics';
import { GameController } from './GameController';
import { geometry } from './geometry';
import { SAVE_KEY,emptySave,completeChapter } from './save';
import {ModalSession} from './ModalSession';
const audioState = vi.hoisted(() => ({ start: () => Promise.resolve() }));
vi.mock('./TableScene', () => ({ TableScene: class { reducedMotion = false; render = vi.fn(); impact = vi.fn(); shotFeedback = vi.fn(); clearFeedback = vi.fn(); dispose = vi.fn(); } }));
vi.mock('./audio', () => ({ GameAudio: class {
  chapter = 'forest'; start = vi.fn(() => audioState.start()); pause = vi.fn(); resume = vi.fn();
  contact = vi.fn(); effect = vi.fn(); speak = vi.fn(); speakCue = vi.fn(); stopNarration = vi.fn(); update = vi.fn(); dispose = vi.fn();
} }));
// DOM adapter only; scene/audio are substituted, physics and controller handlers run normally.
class Element {
  isContentEditable = false; type = ''; dataset: Record<string,string> = {};
  constructor(public tagName = 'div') {}
  matches(selector: string) { return selector.split(',').some(s => s === this.tagName || s === 'input[data-game-control="launch-power"]' && this.tagName === 'input' && this.dataset.gameControl === 'launch-power'); }
  focus() { doc.activeElement = this; }
}
let current: GameController | undefined, now = 1000;
let win: EventTarget, doc: EventTarget & { hidden: boolean; activeElement?: Element }, stored: Map<string, string>;
const key = (code: string, down = true, repeat = false) => {
  const event = new Event(down ? 'keydown' : 'keyup', { cancelable: true });
  Object.defineProperties(event, { code: { value: code }, repeat: { value: repeat } });
  if (doc.activeElement) Object.defineProperty(event, 'target', { value: doc.activeElement });
  win.dispatchEvent(event);
  return event;
};
const create = () => current = new GameController(new Element() as unknown as HTMLElement);
const frame = (dt = 1000/60) => { now += dt; vi.mocked(requestAnimationFrame).mock.calls.at(-1)![0](now); };
beforeAll(async () => { await initializePhysics(); });
beforeEach(() => {
  now = 1000; audioState.start = () => Promise.resolve(); stored = new Map();
  win = Object.assign(new EventTarget(), { performance: globalThis.performance }); doc = Object.assign(new EventTarget(), { hidden: false });
  vi.stubGlobal('window', win); vi.stubGlobal('document', doc); vi.stubGlobal('HTMLElement', Element);
  vi.spyOn(performance, 'now').mockImplementation(() => now);
  vi.stubGlobal('requestAnimationFrame', vi.fn(() => 1)); vi.stubGlobal('cancelAnimationFrame', vi.fn());
  vi.stubGlobal('localStorage', { getItem: (key: string) => stored.get(key) ?? null, setItem: (key: string, value: string) => stored.set(key, value) });
});
afterEach(() => { current?.dispose(); current = undefined; vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe('controller input and ball lifecycle with real physics and scene/audio substitutes', () => {
  it('ordinary button and held Space launches accept continued classic keys, physically rebound and score, then wait for the next manual launch', () => {
    for(const mode of ['button','held-space'] as const){
      const g=create(),launch=vi.spyOn(g.physics,'launch'),bestBefore=g.save.scores.forest??0;
      const trace:unknown[]=[],events:unknown[]=[],impacts:unknown[]=[],drains:unknown[]=[];
      const sample=()=>{const ball=g.physics.balls[0];if(!ball)return null;const p=ball.body.translation(),v=ball.body.linvel();return {t:+g.physics.time.toFixed(6),x:+p.x.toFixed(6),y:+p.y.toFixed(6),z:+p.z.toFixed(6),vz:+v.z.toFixed(6)};};
      let hit=false,rebounds=0,last=sample();const shot=g.physics.onShot,contact=g.physics.onContact,impact=g.physics.onImpact,drain=g.physics.onDrain;
      g.physics.onShot=e=>{events.push({...e,position:sample()});shot(e);};
      g.physics.onContact=(strength,material)=>{if(material==='flipper')hit=true;contact(strength,material);};
      g.physics.onImpact=e=>{impacts.push(e);impact(e);};g.physics.onDrain=n=>{drains.push({time:g.physics.time,remaining:n,lastPosition:last});drain(n);};
      if(mode==='button')g.launch();else{key('Space');now+=1200;key('Space',false);}
      expect(launch).toHaveBeenLastCalledWith(mode==='button'?.85:1);const wall=now;
      const inputs:{time:number;code:string;down:boolean}[]=[];
      for(let t=mode==='button'?.7:.8;t<25;t+=.5)for(const [code,at]of [['KeyZ',t],['Slash',t+.25]] as const)inputs.push({time:at,code,down:true},{time:at+.16,code,down:false});
      inputs.sort((a,b)=>a.time-b.time);let cursor=0,releasedAt:number|null=null;
      for(let i=0;i<1800&&g.state.phase==='playing';i++){
        const next=wall+(i+1)*1000/60;
        while(releasedAt===null&&inputs[cursor]&&wall+inputs[cursor].time*1000<=next&&g.state.phase==='playing'){const e=inputs[cursor++];now=wall+e.time*1000;key(e.code,e.down);}
        last=sample();now=next;vi.mocked(requestAnimationFrame).mock.calls.at(-1)![0](now);
        const q=sample();if(q&&hit&&q.vz<-1.2)rebounds++;if(i%6===0)trace.push(q);
        // Finish the scored physical-return journey, then stop playing through
        // real key releases. Continued successful play need not drain by 30 s.
        if(releasedAt===null&&hit&&rebounds>0&&g.state.score>0&&g.state.phase==='playing'){
          releasedAt=g.physics.time;key('KeyZ',false);key('Slash',false);
          expect(g.physics.left).toBe(false);expect(g.physics.right).toBe(false);
        }
      }
      console.log(JSON.stringify({mode,power:mode==='button'?.85:1,inputs:inputs.slice(0,cursor),releasedAt,trace,impacts,events,drains,score:g.state.score,phase:g.state.phase,ball:g.state.ball}));
      expect(hit,mode).toBe(true);expect(rebounds,mode).toBeGreaterThan(0);
      expect(events.length).toBeGreaterThan(0);expect(g.state.score).toBeGreaterThan(0);expect(releasedAt).not.toBeNull();
      expect(launch).toHaveBeenCalledTimes(1);expect(drains).toHaveLength(1);expect(g.state.phase).toBe('ready');expect(g.state.ball).toBe(2);
      expect(g.physics.balls).toHaveLength(1);expect(g.physics.enabled).toBe(false);expect(g.physics.left).toBe(false);expect(g.physics.right).toBe(false);
      const staged=g.physics.balls[0],position={...staged.body.translation()},clock=g.physics.time;
      for(let i=0;i<120;i++)frame();expect(staged.body.translation()).toEqual(position);expect(g.physics.time).toBe(clock);expect(launch).toHaveBeenCalledTimes(1);
      expect(g.audio.effect).not.toHaveBeenCalledWith('save',expect.anything());
      if(g.state.score>0)expect(JSON.parse(stored.get(SAVE_KEY)!).scores.forest).toBe(Math.max(bestBefore,g.state.score));
      g.launch();g.launch();expect(launch).toHaveBeenCalledTimes(2);expect(g.physics.balls).toHaveLength(1);
      g.dispose();current=undefined;
    }
  });
  it('launch charge uses release time, and a modal cancels held keys and charging', () => {
    const g = create(), launch = vi.spyOn(g.physics, 'launch');
    key('ArrowLeft'); key('ArrowRight'); key('Space'); now += 700; key('Space', false);
    expect(launch).toHaveBeenLastCalledWith(.7); expect(g.state.phase).toBe('playing');
    g.pause(); g.inputLocked = true; key('ArrowLeft'); key('Space');
    expect(g.physics.left).toBe(false); expect(g.physics.right).toBe(false); expect(g.charging).toBe(false);
    g.resume(); expect(g.state.phase).toBe('paused'); g.inputLocked = false; g.resume();
    expect(g.state.phase).toBe('playing');
    g.selectChapter('forest'); key('Space'); g.pause(); now += 1000; key('Space', false);
    expect(g.state.phase).toBe('paused'); expect(g.charging).toBe(false); expect(launch).toHaveBeenCalledTimes(1);
  });
  it('selected power, short and held charging, and a focused marked range agree with actual launch power', () => {
    const g=create(),launch=vi.spyOn(g.physics,'launch'),range=new Element('input');range.type='range';range.dataset.gameControl='launch-power';range.focus();
    expect(g.launchPower).toBe(.85);g.setLaunchPower(-1);expect(g.launchPower).toBe(.1);
    g.setLaunchPower(3);expect(g.launchPower).toBe(1);g.setLaunchPower(NaN);expect(g.launchPower).toBe(1);
    g.setLaunchPower(.5);g.launch();expect(launch).toHaveBeenLastCalledWith(.5);
    g.setLaunchPower(.2);expect(g.launchPower).toBe(.5);
    g.selectChapter('forest');expect(key('ArrowLeft').defaultPrevented).toBe(false);expect(g.physics.left).toBe(false);
    expect(key('Space').defaultPrevented).toBe(true);expect(g.charging).toBe(true);expect(g.charge).toBe(.1);
    frame(40);expect(g.charge).toBe(.1);key('Space',false);expect(g.launchPower).toBe(.1);expect(launch).toHaveBeenLastCalledWith(.1);
    g.selectChapter('forest');key('Space');frame(400);expect(g.charge).toBeCloseTo(.4);key('Space',false);
    expect(g.launchPower).toBeCloseTo(.4);expect(launch).toHaveBeenLastCalledWith(.4);
    g.selectChapter('forest');key('Space');key('Escape');expect(g.state.phase).toBe('paused');expect(g.charging).toBe(false);
    const calls=launch.mock.calls.length,selection=g.launchPower;g.setLaunchPower(.9);key('Space',false);expect(g.launchPower).toBe(selection);expect(launch).toHaveBeenCalledTimes(calls);
    key('Escape');expect(g.state.phase).toBe('ready');g.inputLocked=true;key('Space');key('Space',false);g.setLaunchPower(.9);
    expect(g.charging).toBe(false);expect(g.launchPower).toBe(selection);expect(launch).toHaveBeenCalledTimes(calls);
    g.inputLocked=false;const settingsRange=new Element('input');settingsRange.type='range';settingsRange.focus();
    expect(key('Space').defaultPrevented).toBe(false);key('Space',false);key('Escape');expect(g.state.phase).toBe('ready');expect(launch).toHaveBeenCalledTimes(calls);
    doc.activeElement=undefined;g.launch(.72);expect(g.launchPower).toBe(.72);expect(launch).toHaveBeenLastCalledWith(.72);
  });
  it('weak launches return the same ball without any automatic protection, then chosen power relaunches it and a true drain loses a life', () => {
    const g=create(),ball=g.physics.balls[0],handle=ball.body.handle,progress=structuredClone(g.state.progress),drain=vi.spyOn(g,'drain');
    const returns:unknown[]=[];g.setLaunchPower(.1);
    while(g.physics.time<10){
      g.launch();
      for(let i=0;i<300&&g.state.phase==='playing';i++)frame();
      expect(g.state.phase).toBe('ready');expect(g.physics.balls).toEqual([ball]);expect(ball.body.handle).toBe(handle);
      expect(g.state.ball).toBe(1);expect(g.state.score).toBe(0);expect(g.state.progress).toEqual(progress);
      returns.push({t:g.physics.time,position:ball.body.translation(),ball:g.state.ball});
      expect(returns.length).toBeLessThan(10);
    }
    expect(drain).not.toHaveBeenCalled();expect(g.audio.effect).not.toHaveBeenCalledWith('failure');expect(g.audio.effect).not.toHaveBeenCalledWith('drain');
    g.setLaunchPower(.85);g.launch();expect(g.physics.balls[0]).toBe(ball);expect(g.state.message).toContain('85%');expect(g.state.message).not.toContain('力度偏弱');expect(g.state.messageKind).toBe('launch');
    for(let i=0;i<1800&&g.state.phase==='playing';i++)frame();
    expect(g.state.phase).toBe('ready');expect(g.state.ball).toBe(2);expect(g.physics.balls[0]).not.toBe(ball);expect(drain).toHaveBeenCalledTimes(1);
    expect(g.audio.effect).toHaveBeenCalledWith('drain');expect(g.audio.effect).not.toHaveBeenCalledWith('save',expect.anything());
    console.log(JSON.stringify({weakReturns:returns,relaunchPower:.85,actualLifeAfterDrain:g.state.ball,score:g.state.score}));
  });
  it('classic-key timestamps preserve the same repeated rebound result at 30/60/144 render Hz',()=>{
    // The 77.175 mm bat's first real semantic hit is at 3.229 s. A fixed 4 s
    // checkpoint includes that hit and compares the same scored physical path.
    const duration=4;
    const outputs=[30,60,144].map(hz=>{
      const g=create(),shots:unknown[]=[],impacts:unknown[]=[],path:number[][]=[],original=g.physics.onShot,originalImpact=g.physics.onImpact;
      g.physics.onShot=e=>{shots.push(e);original(e);};g.physics.onImpact=e=>{impacts.push(e);originalImpact(e);};g.launch();const wall=now;
      const inputs:{time:number;code:string;down:boolean}[]=[];
      for(let t=.7;t<duration;t+=.5)for(const [code,at]of [['KeyZ',t],['Slash',t+.25]] as const)inputs.push({time:at,code,down:true},{time:at+.16,code,down:false});
      inputs.sort((a,b)=>a.time-b.time);let cursor=0;
      for(let i=0;i<duration*hz;i++){
        const next=wall+(i+1)*1000/hz;while(inputs[cursor]&&wall+inputs[cursor].time*1000<=next){const e=inputs[cursor++];now=wall+e.time*1000;key(e.code,e.down);}now=next;vi.mocked(requestAnimationFrame).mock.calls.at(-1)![0](now);
        if((i+1)%(hz/2)===0){const b=g.physics.balls[0],p=b.body.translation(),v=b.body.linvel();path.push([p.x,p.y,p.z,v.x,v.y,v.z,g.physics.time]);}
      }
      const result={shots,impacts,score:g.state.score,path};expect(result.score).toBeGreaterThan(0);expect(g.state.phase).toBe('playing');
      expect(impacts).toContainEqual(expect.objectContaining({material:'flipper'}));
      console.log(JSON.stringify({renderHz:hz,inputs:inputs.slice(0,cursor),...result}));g.dispose();current=undefined;return result;
    });
    for(const output of outputs.slice(1)){expect(output.shots).toEqual(outputs[0].shots);expect(output.impacts).toEqual(outputs[0].impacts);expect(output.score).toBe(outputs[0].score);output.path.forEach((values,t)=>values.forEach((n,i)=>expect(n).toBeCloseTo(outputs[0].path[t][i],5)));}
  });
  it('blur and hidden documents release controls and preserve the ready/playing resume phase', () => {
    const g = create(); key('ArrowLeft'); key('Space'); win.dispatchEvent(new Event('blur'));
    expect(g.state.phase).toBe('paused'); expect(g.physics.left).toBe(false); expect(g.charging).toBe(false);
    g.resume(); expect(g.state.phase).toBe('ready'); g.launch(); key('ArrowRight');
    doc.hidden = true; doc.dispatchEvent(new Event('visibilitychange')); g.resume();
    expect(g.state.phase).toBe('paused'); expect(g.physics.right).toBe(false);
    doc.hidden = false; g.resume(); expect(g.state.phase).toBe('playing'); expect(g.physics.enabled).toBe(true);
  });
  it('ordinary and multiball losses never refill automatically, three life losses finish, and restart clears held or pending inputs', () => {
    const g=create(),launch=vi.spyOn(g.physics,'launch');g.launch(.42);key('KeyZ');key('ArrowLeft');
    g.physics.clearBalls();g.drain(0);expect(g.state.phase).toBe('ready');expect(g.state.ball).toBe(2);expect(g.physics.balls).toHaveLength(1);
    expect(g.physics.balls[0].body.linvel()).toEqual({x:0,y:0,z:0});expect(g.physics.left).toBe(false);for(let i=0;i<60;i++)frame();expect(launch).toHaveBeenCalledTimes(1);
    g.launch();g.physics.multiBall();g.state.activeBalls=3;g.state.progress.multiball=true;key('Slash');
    const remove=()=>{const ball=g.physics.balls[0];g.physics.world.removeRigidBody(ball.body);g.physics.balls.shift();g.drain(g.physics.balls.length);};
    remove();expect(g.physics.balls).toHaveLength(2);expect(g.state.phase).toBe('playing');expect(g.state.ball).toBe(2);
    remove();expect(g.physics.balls).toHaveLength(1);expect(g.state.progress.multiball).toBe(false);expect(g.physics.right).toBe(true);
    remove();expect(g.state.phase).toBe('ready');expect(g.state.ball).toBe(3);expect(g.physics.balls).toHaveLength(1);expect(launch).toHaveBeenCalledTimes(2);
    key('Space');g.pause();g.inputLocked=true;now+=1500;key('Space',false);expect(launch).toHaveBeenCalledTimes(2);g.inputLocked=false;g.resume();g.launch();
    g.physics.clearBalls();g.drain(0);expect(g.state.phase).toBe('lost');expect(g.physics.balls).toHaveLength(0);expect(g.audio.effect).toHaveBeenCalledWith('failure');
    g.selectChapter('forest');key('KeyZ');key('Space');g.selectChapter('forest');expect(g.physics.left).toBe(false);expect(g.charging).toBe(false);key('Space',false);
    expect(launch).toHaveBeenCalledTimes(3);expect(g.state.phase).toBe('ready');expect(g.state.ball).toBe(1);expect(g.physics.balls).toHaveLength(1);expect(g.scene.clearFeedback).toHaveBeenCalled();
  });
  it('flipper aliases retain independent pressed sources, new nudges use X/Period/Up, and marked ranges keep every arrow native', () => {
    const g=create();key('KeyZ');key('ArrowLeft');key('KeyZ',false);expect(g.physics.left).toBe(true);key('ArrowLeft',false);expect(g.physics.left).toBe(false);
    key('Slash');key('ArrowRight');key('ArrowRight',false);expect(g.physics.right).toBe(true);key('Slash',false);expect(g.physics.right).toBe(false);
    expect(g.nudges).toHaveLength(0);g.launch();const nudge=vi.spyOn(g.physics,'nudge');key('KeyC');expect(nudge).not.toHaveBeenCalled();key('KeyZ');expect(nudge).not.toHaveBeenCalled();
    key('KeyX');expect(nudge).toHaveBeenLastCalledWith(-1);key('Period');expect(nudge).toHaveBeenLastCalledWith(1);key('ArrowUp');expect(g.state.phase).toBe('ready');expect(g.state.ball).toBe(2);expect(g.audio.effect).toHaveBeenCalledWith('tilt');
    const range=new Element('input');range.type='range';range.dataset.gameControl='launch-power';range.focus();
    for(const code of ['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'])expect(key(code).defaultPrevented).toBe(false);
    expect(g.physics.left).toBe(false);expect(g.physics.right).toBe(false);expect(g.nudges).toHaveLength(0);
    doc.activeElement=undefined;key('KeyZ');key('ArrowLeft');g.pause();g.resume();key('ArrowLeft',false);expect(g.physics.left).toBe(false);
  });
  it('only actual playable impacts and accepted semantic shots reach the scene, and locks/restart clear the boundary', () => {
    const g=create(),impact={id:'left-sling',material:'rubber' as const,position:{x:0,y:.01,z:0},strength:2,time:1};
    g.physics.onImpact(impact);expect(g.scene.impact).not.toHaveBeenCalled();g.launch();g.physics.onImpact(impact);expect(g.scene.impact).toHaveBeenCalledWith(impact);
    g.shot({kind:'training',id:'unknown',time:1});expect(g.scene.shotFeedback).not.toHaveBeenCalled();g.shot({kind:'route',id:'left-orbit',time:1});expect(g.scene.shotFeedback).toHaveBeenLastCalledWith(expect.objectContaining({shot:{kind:'route',id:'left-orbit',time:1},chapter:'forest',revision:1,combo:1,milestones:[],award:expect.objectContaining({score:1000,sound:'route'})}));
    g.inputLocked=true;g.physics.onImpact(impact);expect(g.scene.impact).toHaveBeenCalledTimes(1);g.shot({kind:'route',id:'right-orbit',time:2});expect(g.scene.shotFeedback).toHaveBeenCalledTimes(1);
    g.inputLocked=false;g.pause();g.physics.onImpact(impact);expect(g.scene.impact).toHaveBeenCalledTimes(1);g.resume();g.physics.onImpact(impact);expect(g.scene.impact).toHaveBeenCalledTimes(2);g.selectChapter('forest');expect(g.scene.clearFeedback).toHaveBeenCalled();
    g.launch();g.shot({kind:'bumper',id:'bumper-0',time:1});expect(g.scene.shotFeedback).toHaveBeenLastCalledWith(expect.objectContaining({chapter:'forest',revision:1}));
  });
  it('uses frame time independent of input/physics time, freezes suspension and drops hidden-page catch-up',()=>{
    const g=create();frame();frame(20);expect(g.scene.render).toHaveBeenLastCalledWith(g.state,{delta:expect.closeTo(.02),suspended:false});
    now+=5;key('KeyZ');frame(15);expect(g.scene.render).toHaveBeenLastCalledWith(g.state,{delta:expect.closeTo(.02),suspended:false});expect(g.physics.time).toBe(0);
    g.launch();g.pause();frame(5000);expect(g.scene.render).toHaveBeenLastCalledWith(g.state,{delta:0,suspended:true});g.resume();frame(2000);expect(g.scene.render).toHaveBeenLastCalledWith(g.state,{delta:0,suspended:false});
    doc.hidden=true;doc.dispatchEvent(new Event('visibilitychange'));const time=g.physics.time;frame(3000);expect(g.physics.time).toBe(time);expect(g.scene.render).toHaveBeenLastCalledWith(g.state,{delta:0,suspended:true});
    doc.hidden=false;doc.dispatchEvent(new Event('visibilitychange'));g.resume();frame(4000);expect(g.scene.render).toHaveBeenLastCalledWith(g.state,{delta:0,suspended:false});frame(20);expect(g.scene.render).toHaveBeenLastCalledWith(g.state,{delta:expect.closeTo(.02),suspended:false});
  });
  it('lets real completion feedback render while physics is stopped and freezes won/lost settings without replaying consumed revisions',()=>{
    for(const outcome of ['won','lost'] as const){
      const g=create();g.launch();
      if(outcome==='won'){
        for(let i=0;i<6;i++)g.shot({kind:'bumper',id:'bumper-0',time:i+1});
        for(let i=0;i<3;i++)g.shot({kind:'capture',id:'capture',time:i+7});
        expect(g.scene.shotFeedback).toHaveBeenLastCalledWith(expect.objectContaining({chapter:'forest',revision:9,milestones:[{kind:'capture-progress',current:3,goal:3},{kind:'chapter-complete'}]}));
        expect(g.scene.clearFeedback).not.toHaveBeenCalled();
      }else for(let i=0;i<3;i++){g.physics.clearBalls();g.drain(0);if(i<2)g.launch();}
      expect(g.state.phase).toBe(outcome);expect(g.physics.enabled).toBe(false);const time=g.physics.time,calls=vi.mocked(g.scene.shotFeedback).mock.calls.length;
      frame();frame(20);expect(g.scene.render).toHaveBeenLastCalledWith(g.state,{delta:expect.closeTo(.02),suspended:false});expect(g.physics.time).toBe(time);
      g.inputLocked=true;g.pause();frame(3000);expect(g.state.phase).toBe(outcome);expect(g.scene.render).toHaveBeenLastCalledWith(g.state,{delta:0,suspended:true});
      g.inputLocked=false;frame(3000);expect(g.scene.render).toHaveBeenLastCalledWith(g.state,{delta:0,suspended:false});frame(20);expect(g.scene.render).toHaveBeenLastCalledWith(g.state,{delta:expect.closeTo(.02),suspended:false});
      doc.hidden=true;doc.dispatchEvent(new Event('visibilitychange'));frame(4000);expect(g.scene.render).toHaveBeenLastCalledWith(g.state,{delta:0,suspended:true});doc.hidden=false;doc.dispatchEvent(new Event('visibilitychange'));frame(4000);expect(g.scene.render).toHaveBeenLastCalledWith(g.state,{delta:0,suspended:false});
      expect(g.scene.shotFeedback).toHaveBeenCalledTimes(calls);g.dispose();current=undefined;
    }
  });
  it('Tilt ends only the current ball and does not carry nudge history into the next ball', () => {
    const g = create(); g.launch(); g.nudge(-1); g.nudge(0); g.nudge(1);
    expect(g.state.ball).toBe(2); expect(g.state.phase).toBe('ready'); expect(g.physics.balls).toHaveLength(1);
    expect(g.audio.effect).toHaveBeenCalledWith('tilt'); expect(g.nudges).toHaveLength(0);
    g.launch(); g.nudge(-1); expect(g.state.phase).toBe('playing'); expect(g.nudges).toHaveLength(1);
  });
  it('mechanical sounds follow accepted edges and rule sounds distinguish targets, routes, combos, multiball and completion', () => {
    const g=create(),effect=vi.mocked(g.audio.effect);
    key('ArrowLeft');key('ArrowLeft',true,true);key('ArrowLeft');key('ArrowLeft',false);key('ArrowLeft',false);
    expect(effect.mock.calls.map(c=>c[0])).toEqual(['flipper','flipper-release']);effect.mockClear();
    g.inputLocked=true;key('ArrowRight');key('ArrowRight',false);key('Space');g.physics.onContact(2,'metal');expect(effect).not.toHaveBeenCalled();expect(g.audio.contact).not.toHaveBeenCalled();
    g.inputLocked=false;g.pause();key('ArrowRight');key('ArrowRight',false);key('Space');expect(effect).not.toHaveBeenCalled();g.resume();
    g.launch(.6);expect(effect).toHaveBeenLastCalledWith('launch',.6);g.physics.onContact(2,'rubber');expect(g.audio.contact).toHaveBeenLastCalledWith(2,'rubber');
    effect.mockClear();
    // Rule/controller integration fixtures: these semantic calls do not claim physical route completion.
    g.shot({kind:'training',id:'wrong-target',time:1});expect(effect).not.toHaveBeenCalled();
    g.shot({kind:'training',id:'training-1',time:1});g.shot({kind:'route',id:'left-ramp',time:2});g.shot({kind:'route',id:'right-ramp',time:3});
    expect(effect.mock.calls.map(c=>c[0])).toEqual(['target','route','combo']);
    g.save.completed=['forest','lake','mountain'];g.selectChapter('rocket');g.launch();effect.mockClear();
    for(const id of ['battle-B','battle-A','battle-T1','battle-T2','battle-L','battle-E'])g.shot({kind:'battle',id,time:1});
    expect(effect).toHaveBeenLastCalledWith('qualified',1);
    key('KeyZ');key('Slash');g.shot({kind:'meowth',id:'meowth',time:2});expect(g.physics.left).toBe(true);expect(g.physics.right).toBe(true);expect(effect).toHaveBeenLastCalledWith('multiball');expect(effect).not.toHaveBeenCalledWith('success');
    g.selectChapter('forest');g.launch();effect.mockClear();
    for(let i=0;i<6;i++)g.shot({kind:'bumper',id:'bumper-0',time:i+1});
    for(let i=0;i<3;i++)g.shot({kind:'capture',id:'capture',time:i+7});
    expect(g.state.phase).toBe('won');expect(effect).toHaveBeenLastCalledWith('success');
    const count=effect.mock.calls.length;key('ArrowLeft');key('ArrowLeft',false);expect(effect).toHaveBeenCalledTimes(count);
  });
  it('chapter changes stop physics immediately, and newly earned best scores persist before leaving', () => {
    const g = create(); g.launch(); g.shot({ kind: 'bumper', id: 'bumper-0', time: 1 });
    expect(JSON.parse(stored.get(SAVE_KEY)!).scores.forest).toBe(100);
    g.save.completed.push('forest'); g.selectChapter('lake');
    expect(g.state.chapter).toBe('lake'); expect(g.physics.enabled).toBe(false); expect(g.audio.chapter).toBe('lake');
    expect(g.physics.time).toBe(0); expect(g.physics.accumulator).toBe(0); expect(g.state.phase).toBe('ready');
    expect(JSON.parse(stored.get(SAVE_KEY)!).scores.forest).toBe(100);
  });
  it('late audio start cannot narrate an old chapter, resume a paused game or revive a disposed controller', async () => {
    let finish!: () => void; audioState.start = () => new Promise<void>(resolve => { finish = resolve; });
    const g = create(); g.launch(); const oldFinish = finish;
    g.save.completed.push('forest'); g.selectChapter('lake'); g.launch(); const currentFinish = finish;
    const pauses = vi.mocked(g.audio.pause).mock.calls.length; oldFinish(); await Promise.resolve();
    expect(g.audio.speak).not.toHaveBeenCalled(); expect(g.audio.pause).toHaveBeenCalledTimes(pauses);
    currentFinish(); await Promise.resolve(); expect(g.audio.speak).toHaveBeenCalledWith('lake');
    vi.mocked(g.audio.speak).mockClear(); g.selectChapter('lake'); g.launch(); g.pause(); finish();
    await Promise.resolve(); expect(g.audio.speak).not.toHaveBeenCalled();
    g.resume(); g.selectChapter('lake'); g.launch(); const notify = vi.fn(); g.onChange = notify;
    g.dispose(); const before = notify.mock.calls.length; finish(); await Promise.resolve();
    expect(g.audio.dispose).toHaveBeenCalledTimes(2); expect(g.audio.speak).not.toHaveBeenCalled();
    win.dispatchEvent(new Event('blur')); key('Space'); expect(notify).toHaveBeenCalledTimes(before);
    expect(cancelAnimationFrame).toHaveBeenCalledTimes(1);
  });
  it('backup rejection preserves run, save, hardware and storage; successful import merges before restarting under the modal lock',()=>{
    const g=create();g.save=completeChapter(emptySave(),'forest',1300);g.selectChapter('lake');g.launch(.65);key('KeyZ');
    const modal=new ModalSession();modal.begin(g,null);
    const before=structuredClone(g.save),state=g.state,ball=g.physics.balls[0],storage=stored.get(SAVE_KEY),pauseCount=vi.mocked(g.audio.pause).mock.calls.length;
    for(const raw of ['{broken',JSON.stringify({...emptySave(),scores:{forest:-2}}),JSON.stringify({...emptySave(),themeId:'other'})])expect(()=>g.importBackup(raw)).toThrow();
    expect(g.save).toEqual(before);expect(g.state).toBe(state);expect(g.physics.balls[0]).toBe(ball);expect(stored.get(SAVE_KEY)).toBe(storage);expect(g.audio.pause).toHaveBeenCalledTimes(pauseCount);
    const incoming=emptySave();incoming.settings.reducedMotion=true;incoming.settings.voice=0;
    const message=g.importBackup(JSON.stringify(incoming));modal.restarted();
    expect(message).toContain('第一球');expect(g.save.scores.forest).toBe(1300);expect(g.save.completed).toEqual(['forest']);expect(g.save.current).toBe('forest');
    expect(g.state).toMatchObject({chapter:'forest',phase:'ready',score:0,ball:1,activeBalls:0,elapsed:0});
    expect(g.physics.balls).toHaveLength(1);expect(g.physics.balls[0]).not.toBe(ball);expect(g.physics.enabled).toBe(false);expect(g.physics.left).toBe(false);expect(g.charging).toBe(false);expect(g.inputLocked).toBe(true);
    expect(g.scene.reducedMotion).toBe(true);expect(g.audio.update).toHaveBeenLastCalledWith(incoming.settings);expect(g.audio.chapter).toBe('forest');
    expect(JSON.parse(stored.get(SAVE_KEY)!)).toEqual(g.save);
    const resume=vi.mocked(g.audio.resume);resume.mockClear();modal.end(g);expect(g.inputLocked).toBe(false);expect(g.state.phase).toBe('ready');expect(resume).not.toHaveBeenCalled();
    const launch=vi.spyOn(g.physics,'launch');for(let i=0;i<120;i++)frame();expect(launch).not.toHaveBeenCalled();
  });
  it('backup import and export survive denied Storage without discarding merged in-memory progress, and cold reads fail safely',()=>{
    const g=create();g.save.scores.forest=1300;g.state.score=1400;
    const incoming=completeChapter(emptySave(),'forest',100);incoming.scores.lake=300;
    vi.stubGlobal('localStorage',{getItem:()=>{throw new Error('denied');},setItem:()=>{throw new Error('quota');}});
    expect(g.importBackup(JSON.stringify(incoming))).toContain('请立即导出备份');
    expect(g.save.scores).toEqual({forest:1400,lake:300});expect(g.save.current).toBe('lake');expect(g.state.phase).toBe('ready');expect(g.storageMessage).toContain('导出备份');
    const exported=g.exportBackup();expect(exported.scores.forest).toBe(1400);exported.settings.sound=0;expect(g.save.settings.sound).not.toBe(0);
    g.dispose();current=undefined;const cold=create();expect(cold.state).toMatchObject({chapter:'forest',phase:'ready',ball:1});expect(cold.storageMessage).toContain('无法读取');
  });
  it('a result-modal import cannot resume old narration or finish a stale launch after the chapter reset',async()=>{
    let finish!:()=>void;audioState.start=()=>new Promise<void>(resolve=>{finish=resolve;});const g=create();g.launch();g.state.phase='won';
    const modal=new ModalSession();modal.begin(g,null);g.importBackup(JSON.stringify(emptySave()));modal.restarted();modal.end(g);finish();await Promise.resolve();
    expect(g.state.phase).toBe('ready');expect(g.audio.resume).not.toHaveBeenCalled();expect(g.audio.speak).not.toHaveBeenCalled();expect(g.physics.enabled).toBe(false);
  });

  it('isolates real practice physics, manual continuation, settings, backup and formal restart',()=>{
    const g=create(),formal=structuredClone(g.save);g.startPractice('free');expect(g.playMode).toBe('practice');expect(g.storyView.stageId).toBe('practice-free');
    g.launch(.85);for(let i=0;i<600&&g.state.score===0&&g.state.phase==='playing';i++){
      if(i>=42){const pulse=(i-42)%30;if(pulse===0)key('KeyZ');if(pulse===10)key('KeyZ',false);if(pulse===15)key('Slash');if(pulse===25)key('Slash',false);}frame();
    }
    expect(g.state.score).toBeGreaterThan(0);expect(g.state.practiceHits).toBeGreaterThan(0);expect(g.save).toEqual(formal);expect(g.audio.speak).not.toHaveBeenCalled();
    g.physics.clearBalls();g.drain(0);expect(g.state.phase).toBe('ready');expect(g.state.ball).toBe(2);expect(g.physics.balls).toHaveLength(1);
    g.launch(.7);expect(g.state.ball).toBe(2);expect(g.physics.balls).toHaveLength(1);
    g.startPractice('left-ramp');g.launch();g.shot({kind:'route',id:'right-ramp',time:1});expect(g.state.practiceHits).toBe(0);
    g.shot({kind:'route',id:'left-ramp',time:2});expect(g.state.practiceHits).toBe(1);expect(g.state.progress.routes['left-ramp']).toBe(0);
    expect(g.scene.shotFeedback).toHaveBeenLastCalledWith(expect.objectContaining({award:expect.objectContaining({label:'练习命中 1 次'})}));
    const sound=.34;g.updateSettings({...g.save.settings,sound});expect(JSON.parse(stored.get(SAVE_KEY)!).settings.sound).toBe(sound);
    const backup=g.exportBackup();expect(backup.scores).toEqual(formal.scores);expect(JSON.stringify(backup)).not.toContain('practice');
    g.exitPractice();expect(g.playMode).toBe('adventure');expect(g.state).toMatchObject({chapter:'forest',phase:'ready',score:0,ball:1,activeBalls:0});expect(g.save.settings.sound).toBe(sound);
    g.dispose();current=undefined;const cold=create();expect(cold.playMode).toBe('adventure');expect(cold.state.ball).toBe(1);expect(cold.save.scores).toEqual(formal.scores);
  });
  it('imports a formal backup during practice without merging practice score or target',()=>{
    const g=create();g.startPractice('right-ramp');g.launch();g.shot({kind:'route',id:'right-ramp',time:1});expect(g.state.score).toBe(1000);
    const incoming=completeChapter(emptySave(),'forest',500);g.importBackup(JSON.stringify(incoming));
    expect(g.playMode).toBe('adventure');expect(g.state).toMatchObject({chapter:'lake',phase:'ready',ball:1,score:0});expect(g.save.scores).toEqual({forest:500});expect(g.exportBackup().scores).toEqual({forest:500,lake:0});
  });
  it('does not restart the intro recording after repeated weak returns of the same ball',async()=>{
    const g=create();g.launch(.1);await Promise.resolve();expect(g.audio.speak).toHaveBeenCalledTimes(1);
    for(let i=0;i<300&&g.state.phase==='playing';i++)frame();expect(g.state.phase).toBe('ready');expect(g.state.ball).toBe(1);
    g.launch(.1);await Promise.resolve();expect(g.audio.speak).toHaveBeenCalledTimes(1);
  });

});
