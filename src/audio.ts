import {assetUrl} from './runtimeAssets';
import type { ChapterId, Settings } from './types';
import type { NarrationCueId } from './narration';
import {contactMaterial,synthesizeSound,soundCurve,SOUND_GAIN,type EffectKind,type SoundKind} from './arcadeSynth';

export class GameAudio {
  context:AudioContext|null=null; musicGain:GainNode|null=null; soundGain:GainNode|null=null;
  settings:Settings; voice:HTMLAudioElement|null=null; timer:number|null=null;
  beat=0; lastHit=-Infinity; enabled=false;
  private currentChapter:ChapterId='forest';
  private disposed=false; private wanted=false; private activation=0;
  private speech=0; private playback=0; private narrationActive=false; private resumeNarration=false;
  private voiceKey='';
  private pendingEffects:{kind:EffectKind;intensity:number}[]=[];
  private soundBus:WaveShaperNode|null=null;private sources=new Set<AudioBufferSourceNode>();
  private feedbackPriority=0;private feedbackUntil=-Infinity;
  private lastSounds=new Map<string,number>();private pcmCache=new Map<string,Float32Array<ArrayBuffer>>();
  constructor(settings:Settings){this.settings={...settings};}
  get chapter(){return this.currentChapter;}
  set chapter(value:ChapterId){this.stopVoice();this.pendingEffects=[];this.stopEffects();this.feedbackUntil=-Infinity;this.feedbackPriority=0;this.lastSounds.clear();this.lastHit=-Infinity;this.currentChapter=value;this.beat=0;}
  async start(){
    if(this.disposed)return;
    this.wanted=true;const activation=this.activation;
    if(!this.context){this.context=new AudioContext();this.musicGain=this.context.createGain();this.soundGain=this.context.createGain();this.musicGain.connect(this.context.destination);this.soundBus=this.context.createWaveShaper();this.soundBus.curve=soundCurve();this.soundGain.connect(this.soundBus);this.soundBus.connect(this.context.destination);this.update(this.settings);}
    const context=this.context;await context.resume();
    if(this.disposed)return;
    if(!this.wanted){void context.suspend().catch(()=>{});return;}
    if(activation!==this.activation)return;
    this.enabled=true;
    if(this.timer===null)this.timer=window.setInterval(()=>this.music(),340);
    if(this.resumeNarration&&this.voice&&this.settings.voice>0){this.resumeNarration=false;this.playVoice(this.voice,this.speech);}
    this.musicLevel();
    const effects=this.pendingEffects;this.pendingEffects=[];for(const effect of effects)this.effect(effect.kind,effect.intensity);
  }
  update(settings:Settings){
    this.settings={...settings};if(settings.sound===0){this.stopEffects();this.pendingEffects=[];}
    if(settings.voice===0)this.stopVoice();else if(this.voice)this.voice.volume=settings.voice;
    this.musicLevel();if(this.soundGain)this.soundGain.gain.value=settings.sound*SOUND_GAIN;
  }
  private musicLevel(){if(this.musicGain)this.musicGain.gain.value=this.settings.music*(this.enabled&&this.narrationActive?.02:.075);}
  private stopVoice(){
    this.speech++;this.playback++;this.resumeNarration=false;this.narrationActive=false;this.voiceKey='';
    if(this.voice){this.voice.onended=null;this.voice.onerror=null;this.voice.pause();this.voice=null;}
    this.musicLevel();
  }
  stopNarration(){this.stopVoice();}
  private playVoice(voice:HTMLAudioElement,token:number){
    const attempt=++this.playback;this.narrationActive=true;this.musicLevel();
    void voice.play().then(()=>{
      if(this.disposed||token!==this.speech){voice.pause();return;}
      if(attempt!==this.playback)return;
      if(!this.wanted||!this.enabled)voice.pause();
    }).catch(()=>{if(token===this.speech&&voice===this.voice&&attempt===this.playback)this.stopVoice();});
  }
  speak(chapter:ChapterId,ending=false){this.speakCue(`${chapter}-${ending?'end':'intro'}`);}
  speakCue(key:NarrationCueId){
    if(this.disposed||this.settings.voice===0)return;
    if(key===this.voiceKey&&this.voice&&!this.voice.ended)return;
    this.stopVoice();this.voiceKey=key;
    const voice=new Audio(assetUrl(`/assets/audio/${key}.mp3`)),token=this.speech;
    this.voice=voice;voice.volume=this.settings.voice;
    const finish=()=>{if(token===this.speech&&voice===this.voice)this.stopVoice();};
    voice.onended=finish;voice.onerror=finish;
    if(this.enabled&&this.wanted)this.playVoice(voice,token);else this.resumeNarration=true;
  }
  private note(freq:number,start:number,duration:number,volume:number,type:OscillatorType,dest:AudioNode){
    if(!this.context||this.disposed)return;
    const o=this.context.createOscillator(),g=this.context.createGain();o.type=type;o.frequency.value=freq;
    g.gain.setValueAtTime(.001,start);g.gain.exponentialRampToValueAtTime(Math.max(.002,volume),start+.008);g.gain.exponentialRampToValueAtTime(.001,start+duration);
    o.connect(g);g.connect(dest);o.start(start);o.stop(start+duration+.01);o.onended=()=>{o.disconnect();g.disconnect();};
  }
  private music(){
    if(!this.context||!this.musicGain||!this.enabled)return;
    const tune=[0,4,7,12,7,4,2,7,0,4,9,12,11,7,4,2],base=this.chapter==='rocket'?146.83:this.chapter==='lake'?174.61:164.81,t=this.context.currentTime;
    this.note(base*2**(tune[this.beat%16]/12),t,.45,.2,'sine',this.musicGain);if(this.beat%4===0)this.note(base/2,t,1.1,.12,'triangle',this.musicGain);this.beat++;
  }
  private stopEffects(){for(const source of this.sources){source.onended=null;try{source.stop();}catch{}source.disconnect();}this.sources.clear();}
  private playSound(kind:SoundKind,intensity:number){
    if(!this.context||!this.soundGain||this.settings.sound<=0)return;
    const level=Math.max(0,Math.min(1,Number.isFinite(intensity)?intensity:0));
    const bucket=Math.round(level*20)/20,key=`${kind}:${bucket}:${this.context.sampleRate}`;
    let pcm=this.pcmCache.get(key);if(!pcm){pcm=synthesizeSound(kind,this.context.sampleRate,bucket);if(this.pcmCache.size>=96)this.pcmCache.delete(this.pcmCache.keys().next().value!);this.pcmCache.set(key,pcm);}
    while(this.sources.size>=20){const oldest=this.sources.values().next().value!;oldest.onended=null;oldest.stop();oldest.disconnect();this.sources.delete(oldest);}
    const buffer=this.context.createBuffer(1,pcm.length,this.context.sampleRate);buffer.copyToChannel(pcm,0);
    const source=this.context.createBufferSource();source.buffer=buffer;source.connect(this.soundGain);this.sources.add(source);
    source.onended=()=>{source.disconnect();this.sources.delete(source);};source.start();
  }
  contact(strength:number,material:string){
    if(!this.context||!this.enabled||this.disposed||!Number.isFinite(strength)||strength<=.05)return;
    const t=this.context.currentTime;if(t<this.feedbackUntil)return;const kind=contactMaterial(material),last=this.lastSounds.get(`contact:${kind}`)??-Infinity;
    if(t-this.lastHit<.035||t-last<(kind==='bumper'?.09:.065))return;
    this.lastHit=t;this.lastSounds.set(`contact:${kind}`,t);
    this.playSound(`contact:${kind}`,Math.max(0,strength)/(Math.max(0,strength)+2));
  }
  effect(kind:EffectKind,intensity=1){
    if(this.disposed)return;
    if(!this.enabled){
      if(this.wanted){if(kind==='charge')this.pendingEffects=this.pendingEffects.filter(e=>e.kind!=='charge');if(kind==='launch')this.pendingEffects=this.pendingEffects.filter(e=>e.kind!=='charge');this.pendingEffects.push({kind,intensity});this.pendingEffects=this.pendingEffects.slice(-6);}
      return;
    }
    if(!this.context)return;
    const t=this.context.currentTime,last=this.lastSounds.get(kind)??-Infinity;
    const mechanical=kind==='charge'||kind==='launch'||kind==='flipper'||kind==='flipper-release';
    const priority=['success','failure','multiball','qualified','progress','capture','tilt'].includes(kind)?3:kind==='combo'||kind==='combo-max'?2:1;
    if(!mechanical&&t<this.feedbackUntil&&priority<this.feedbackPriority)return;
    const delay=kind==='charge'?.09:kind==='flipper'||kind==='flipper-release'?.018:kind==='target'?.065:.075;
    if(t-last<delay)return;this.lastSounds.set(kind,t);if(!mechanical){this.feedbackPriority=priority;this.feedbackUntil=t+(priority===3?.4:priority===2?.24:.1);}this.playSound(kind,intensity);
  }
  pause(){
    if(this.disposed)return;
    this.activation++;this.playback++;this.wanted=false;this.enabled=false;this.pendingEffects=[];this.stopEffects();this.feedbackUntil=-Infinity;this.feedbackPriority=0;this.lastSounds.clear();this.lastHit=-Infinity;
    this.resumeNarration=!!this.voice&&!this.voice.ended&&(this.narrationActive||this.resumeNarration);
    this.narrationActive=false;this.voice?.pause();this.musicLevel();void this.context?.suspend().catch(()=>{});
  }
  resume(){if(!this.disposed)void this.start().catch(()=>{});}
  dispose(){
    if(this.disposed)return;this.disposed=true;this.wanted=false;this.enabled=false;this.activation++;this.pendingEffects=[];this.stopEffects();this.feedbackUntil=-Infinity;this.feedbackPriority=0;this.lastSounds.clear();this.lastHit=-Infinity;
    if(this.timer!==null){clearInterval(this.timer);this.timer=null;}
    this.stopVoice();void this.context?.close().catch(()=>{});
  }
}
