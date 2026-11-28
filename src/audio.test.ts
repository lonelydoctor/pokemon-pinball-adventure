import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {GameAudio} from './audio';
import {defaultSettings} from './save';
class FakeGain{gain={value:0,setValueAtTime:vi.fn(),exponentialRampToValueAtTime:vi.fn()};connect=vi.fn();disconnect=vi.fn();}
class FakeContext{
 destination={};sampleRate=48000;currentTime=1;state='suspended';resume=vi.fn(async()=>{this.state='running';});suspend=vi.fn(async()=>{this.state='suspended';});close=vi.fn(async()=>{this.state='closed';});
 createWaveShaper(){return {curve:null,connect:vi.fn(),disconnect:vi.fn()};}
 createBuffer(_channels:number,length:number,_rate:number){return {length,copyToChannel:vi.fn()};}
 createBufferSource=vi.fn(()=>({buffer:null,connect:vi.fn(),disconnect:vi.fn(),start:vi.fn(),stop:vi.fn(),onended:null}));
 createGain(){return new FakeGain();}createOscillator=vi.fn(()=> ({type:'sine',frequency:{value:0},connect:vi.fn(),disconnect:vi.fn(),start:vi.fn(),stop:vi.fn(),onended:null}));
}
class FakeVoice{
 paused=true;ended=false;volume=1;currentTime=0;onended:(()=>void)|null=null;onerror:(()=>void)|null=null;
 play=vi.fn(async()=>{this.paused=false;});pause=vi.fn(()=>{this.paused=true;});constructor(public src:string){}
}
let audio:GameAudio;
beforeEach(()=>{vi.useFakeTimers();vi.stubGlobal('window',globalThis);vi.stubGlobal('AudioContext',FakeContext);vi.stubGlobal('Audio',FakeVoice);audio=new GameAudio(defaultSettings);});
afterEach(()=>{audio.dispose();vi.unstubAllGlobals();vi.useRealTimers();});
const flush=async()=>{await Promise.resolve();await Promise.resolve();};
describe('narration and audio lifecycle',()=>{
 it('stops active mechanical tails and pending effects on pause, switch, mute and disposal',async()=>{
  await audio.start();const context=audio.context as unknown as FakeContext;audio.effect('multiball');const first=context.createBufferSource.mock.results[0].value;audio.pause();expect(first.stop).toHaveBeenCalledOnce();audio.resume();await flush();expect(context.createBufferSource).toHaveBeenCalledTimes(1);audio.effect('launch');const second=context.createBufferSource.mock.results[1].value;audio.chapter='lake';expect(second.stop).toHaveBeenCalledOnce();audio.effect('route');const third=context.createBufferSource.mock.results[2].value;audio.update({...defaultSettings,sound:0});expect(third.stop).toHaveBeenCalledOnce();audio.effect('success');expect(context.createBufferSource).toHaveBeenCalledTimes(3);audio.update(defaultSettings);context.currentTime+=1;audio.effect('success');const fourth=context.createBufferSource.mock.results[3].value;audio.dispose();expect(fourth.stop).toHaveBeenCalledOnce();
 });
 it('bounds dense contacts while preserving separate flipper edge effects',async()=>{
  await audio.start();const context=audio.context as unknown as FakeContext;audio.contact(NaN,'metal');audio.contact(-1,'bumper');audio.contact(0,'plastic');expect(context.createBufferSource).not.toHaveBeenCalled();audio.contact(1,'metal');for(let i=0;i<100;i++)audio.contact(4,'bumper');expect(context.createBufferSource).toHaveBeenCalledTimes(1);context.currentTime+=.04;audio.contact(4,'bumper');audio.effect('flipper');audio.effect('flipper-release');expect(context.createBufferSource).toHaveBeenCalledTimes(4);for(let i=0;i<80;i++){context.currentTime+=.1;audio.effect('target');}const active=context.createBufferSource.mock.results.map(r=>r.value).filter(s=>s.stop.mock.calls.length===0);expect(active.length).toBeLessThanOrEqual(20);
 });
 it('coalesces queued charge pulses and replaces them with the actual first launch',async()=>{
  const pending=audio.start();for(let i=0;i<40;i++)audio.effect('charge',i/40);audio.effect('launch',.7);await pending;const context=audio.context as unknown as FakeContext;expect(context.createBufferSource).toHaveBeenCalledTimes(1);
 });
 it('plays the first click launch effect once after context activation and discards effects invalidated by pause or chapter switch',async()=>{
   const start=audio.start();const context=audio.context as unknown as FakeContext;audio.effect('launch');expect(context.createBufferSource).not.toHaveBeenCalled();await start;expect(context.createBufferSource).toHaveBeenCalledTimes(1);
   audio.pause();let finish!:()=>void;context.resume.mockImplementation(()=>new Promise<void>(resolve=>{finish=resolve;}));const pending=audio.start();audio.effect('launch');audio.pause();finish();await pending;expect(context.createBufferSource).toHaveBeenCalledTimes(1);
   const switching=audio.start();audio.effect('success');audio.chapter='lake';finish();await switching;expect(context.createBufferSource).toHaveBeenCalledTimes(1);
 });
 it('resumes the same paused narration at its saved position and restores ducking',async()=>{await audio.start();audio.speak('lake');await flush();const voice=audio.voice as unknown as FakeVoice;voice.currentTime=2.2;expect(audio.musicGain!.gain.value).toBeCloseTo(defaultSettings.music*.02);audio.pause();expect(voice.paused).toBe(true);expect(audio.enabled).toBe(false);audio.resume();await flush();expect(audio.voice).toBe(voice);expect(voice.currentTime).toBe(2.2);expect(voice.play).toHaveBeenCalledTimes(2);expect(audio.musicGain!.gain.value).toBeCloseTo(defaultSettings.music*.02);voice.onended!();expect(audio.musicGain!.gain.value).toBeCloseTo(defaultSettings.music*.075);});
 it('does not revive music when an asynchronous start resolves after pause or disposal',async()=>{await audio.start();const context=audio.context as unknown as FakeContext;let finish!:()=>void;context.resume.mockImplementation(()=>new Promise<void>(resolve=>{finish=resolve;}));const pending=audio.start();audio.pause();finish();await pending;expect(audio.enabled).toBe(false);expect(context.suspend).toHaveBeenCalled();const closing=audio.start();audio.dispose();finish();await closing;expect(audio.enabled).toBe(false);expect(audio.timer).toBeNull();expect(context.close).toHaveBeenCalledTimes(1);});
 it('cancels muted speech and ignores a late play callback while music regains its configured level',async()=>{await audio.start();audio.speak('forest');const old=audio.voice as unknown as FakeVoice;let finish!:()=>void;old.play.mockImplementation(()=>new Promise<void>(resolve=>{finish=resolve;}));audio.pause();audio.resume();await flush();audio.update({...defaultSettings,voice:0,music:.6});expect(audio.voice).toBeNull();expect(audio.musicGain!.gain.value).toBeCloseTo(.6*.075);finish();await flush();expect(old.paused).toBe(true);audio.update({...defaultSettings,music:.6});audio.resume();await flush();expect(audio.voice).toBeNull();});
 it('can replace an intro immediately with its ending and protects the new ducking from old callbacks',async()=>{await audio.start();audio.speak('forest');const intro=audio.voice as unknown as FakeVoice,lateEnd=intro.onended!;audio.speak('forest',true);const ending=audio.voice as unknown as FakeVoice;expect(ending.src).toContain('forest-end.mp3');expect(intro.paused).toBe(true);lateEnd();expect(audio.voice).toBe(ending);expect(audio.musicGain!.gain.value).toBeCloseTo(defaultSettings.music*.02);audio.update({...defaultSettings,music:.8});expect(audio.musicGain!.gain.value).toBeCloseTo(.8*.02);ending.onerror!();expect(audio.voice).toBeNull();expect(audio.musicGain!.gain.value).toBeCloseTo(.8*.075);});
 it('clears the previous chapter narration on switch and replay',async()=>{await audio.start();audio.speak('lake');const lake=audio.voice as unknown as FakeVoice;audio.pause();audio.chapter='mountain';audio.resume();await flush();expect(audio.voice).toBeNull();expect(lake.play).toHaveBeenCalledTimes(1);audio.speak('mountain');audio.pause();audio.chapter='mountain';audio.resume();await flush();expect(audio.voice).toBeNull();});
 it('retains narration when a pending play is interrupted by pause, and a later error cannot cancel its resumed attempt',async()=>{await audio.start();audio.speak('rocket');const voice=audio.voice as unknown as FakeVoice;let reject!:(e:Error)=>void;voice.play.mockImplementationOnce(()=>new Promise<void>((_,no)=>{reject=no;}));audio.pause();audio.resume();await flush();audio.pause();audio.resume();await flush();reject(Object.assign(new Error('interrupted'),{name:'AbortError'}));await flush();expect(audio.voice).toBe(voice);expect(audio.enabled).toBe(true);expect(audio.musicGain!.gain.value).toBeCloseTo(defaultSettings.music*.02);});
 it('plays a packaged milestone cue once, resumes it, and falls back cleanly if decoding fails',async()=>{
  await audio.start();audio.speakCue('forest-discovered');await flush();const first=audio.voice as unknown as FakeVoice;
  expect(first.src).toContain('forest-discovered.mp3');audio.speakCue('forest-discovered');expect(audio.voice).toBe(first);
  first.currentTime=1.4;audio.pause();audio.resume();await flush();expect(audio.voice).toBe(first);expect(first.currentTime).toBe(1.4);
  first.onerror!();expect(audio.voice).toBeNull();expect(audio.musicGain!.gain.value).toBeCloseTo(defaultSettings.music*.075);
  audio.speakCue('rocket-capture');expect((audio.voice as unknown as FakeVoice).src).toContain('rocket-capture.mp3');audio.chapter='lake';expect(audio.voice).toBeNull();
 });
});

describe('event hierarchy',()=>{
 it('keeps milestone phrases clear while preserving direct flipper response and releases hierarchy on pause',async()=>{
  await audio.start();const context=audio.context as unknown as FakeContext;audio.effect('qualified');audio.effect('target');audio.contact(5,'metal');audio.effect('flipper');expect(context.createBufferSource).toHaveBeenCalledTimes(2);
  context.currentTime+=.41;audio.effect('target');expect(context.createBufferSource).toHaveBeenCalledTimes(3);audio.pause();await audio.start();audio.effect('bumper-score');expect(context.createBufferSource).toHaveBeenCalledTimes(4);
 });
});
