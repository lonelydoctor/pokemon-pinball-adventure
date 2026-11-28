/** One production PCM synthesizer, shared by Web Audio playback and lossless WAV previews. */
export const effectKinds=['bumper-score','progress','capture','qualified','combo-max','charge','launch','flipper','flipper-release','target','route','combo','save','multiball','drain','tilt','failure','success'] as const;
export type EffectKind=typeof effectKinds[number];
import type {ContactMaterial} from './types';
export type {ContactMaterial} from './types';
export type SoundKind=EffectKind|`contact:${ContactMaterial}`;
type Layer={wave:'sine'|'triangle'|'square'|'noise';hz:number;end?:number;duration:number;gain:number;delay?:number;attack?:number;lowpass?:number;highpass?:number};
const tone=(hz:number,duration:number,gain:number,extra:Partial<Layer>={}):Layer=>({wave:'sine',hz,duration,gain,...extra});
const noise=(duration:number,gain:number,lowpass:number,extra:Partial<Layer>={}):Layer=>({wave:'noise',hz:0,duration,gain,lowpass,...extra});
export function contactMaterial(value:string):ContactMaterial{
 if(value==='rubber'||value==='bumper'||value==='flipper'||value==='target'||value==='plastic')return value;
 if(['ramp','track'].includes(value))return 'plastic';
 if(['bank','training','battle','capture','meowth'].includes(value))return 'target';
 return 'metal';
}
function layers(kind:SoundKind,p:number):Layer[]{
 switch(kind){
  case 'charge':return [tone(240+p*360,.11,.14,{end:340+p*460,wave:'triangle'}),tone(1320+p*420,.1,.05),noise(.025,.13,2000,{highpass:450})];
  case 'launch':return [noise(.06,.65,4500,{highpass:250}),tone(115,.2,.52,{end:45}),tone(760,.32,.17,{end:310,wave:'triangle'}),tone(1740,.15,.07,{delay:.01})];
  case 'flipper':case 'contact:flipper':return [noise(.022,.52,4500,{highpass:650}),tone(105,.09,.43,{end:62}),tone(1380,.11,.13),tone(680,.07,.11,{wave:'triangle'})];
  case 'flipper-release':return [noise(.018,.38,2700,{highpass:480}),tone(88,.065,.31,{end:48}),tone(470,.1,.1,{end:350})];
  case 'contact:metal':return [noise(.016,.4,5000,{highpass:1200}),tone(1217,.18,.18),tone(2093,.11,.09),tone(343,.085,.12)];
  case 'contact:plastic':return [noise(.024,.35,3000,{highpass:400}),tone(430,.08,.28,{end:330}),tone(870,.055,.11)];
  case 'contact:rubber':return [tone(280,.12,.53,{end:105}),noise(.03,.2,1000),tone(470,.045,.1,{end:270})];
  case 'contact:bumper':return [tone(150,.18,.48,{end:65}),noise(.045,.35,2200),tone(720,.18,.28,{end:900,wave:'triangle'}),tone(1490,.095,.11)];
  case 'contact:target':return [noise(.025,.36,3900,{highpass:650}),tone(910,.14,.27),tone(1567,.1,.12),tone(210,.065,.2,{end:120})];
  case 'bumper-score':return [tone(580+p*300,.18,.29,{wave:'triangle',end:780+p*420}),tone(1740,.12,.10,{delay:.025}),noise(.014,.12,3300)];
  case 'progress':return [659,784,988,1318].flatMap((hz,i)=>[tone(hz,.25,.28,{delay:i*.095,wave:'triangle'}),tone(hz*2,.14,.07,{delay:i*.095})]).concat([tone(165,.28,.16,{end:82})]);
  case 'capture':return [tone(310,.3,.25,{end:1240,wave:'triangle',attack:.012}),noise(.15,.16,2400,{highpass:600}),tone(1047,.26,.3,{delay:.25}),tone(1568,.3,.22,{delay:.36}),tone(2093,.2,.08,{delay:.36})];
  case 'qualified':return [523,784,523,1047].map((hz,i)=>tone(hz,.20,.26,{delay:i*.12,wave:'triangle'})).concat([noise(.025,.2,3500,{delay:.36}),tone(131,.18,.2)]);
  case 'combo-max':return [784,1047,1568,2093].map((hz,i)=>tone(hz,.27,.28,{delay:i*.07,wave:i%2?'triangle':'sine',end:hz*1.025})).concat([tone(196,.22,.18)]);
  case 'target':return [tone(880,.14,.33,{wave:'triangle'}),tone(1320,.2,.2,{delay:.07}),noise(.015,.15,3500)];
  case 'route':return [tone(440,.18,.28,{wave:'triangle'}),tone(660,.25,.3,{delay:.1}),tone(1320,.2,.08,{delay:.12})];
  case 'combo':return [659,988,1318].map((f,i)=>tone(f,.2,.3,{delay:i*.065,wave:'triangle',end:f*1.08}));
  case 'save':return [noise(.24,.23,1900,{highpass:220,attack:.025}),tone(330,.27,.24,{end:990,attack:.015}),tone(880,.19,.23,{delay:.18})];
  case 'multiball':return [523,659,784,1047,1568].map((f,i)=>tone(f,.28,.28,{delay:i*.075,wave:i%2?'triangle':'sine'})).concat([noise(.04,.38,3000),tone(110,.18,.35,{end:55})]);
  case 'drain':return [tone(330,.27,.24,{end:120,wave:'triangle'}),tone(196,.22,.24,{delay:.15,end:98}),noise(.045,.17,900)];
  case 'tilt':return [0,.16,.32].flatMap(delay=>[tone(110,.12,.3,{delay,wave:'square',end:88}),noise(.045,.18,1400,{delay})]);
  case 'failure':return [392,311,261,130].map((hz,i)=>tone(hz,.36,.24,{delay:i*.16,wave:'triangle'}));
  case 'success':return [523,659,784,1047,1318,1568].map((hz,i)=>tone(hz,.37,.28,{delay:i*.105,wave:i%2?'triangle':'sine'})).concat([tone(262,.65,.15,{delay:.42}),tone(392,.65,.1,{delay:.42})]);
 }
}
export function synthesizeSound(kind:SoundKind,sampleRate=48000,intensity=1):Float32Array<ArrayBuffer>{
 const p=Number.isFinite(intensity)?Math.max(0,Math.min(1,intensity)):0;
 const parts=layers(kind,p),duration=Math.max(...parts.map(x=>(x.delay??0)+x.duration))+.015;
 const result=new Float32Array(Math.ceil(duration*sampleRate));let seed=0x12345;
 for(const c of kind)seed=(Math.imul(seed,31)+c.charCodeAt(0))>>>0;
 for(const part of parts){
  const start=Math.round((part.delay??0)*sampleRate),count=Math.ceil(part.duration*sampleRate),attack=part.attack??.0015;
  let phase=0,low=0,highLow=0;const lowA=part.lowpass?1-Math.exp(-2*Math.PI*part.lowpass/sampleRate):1,highA=part.highpass?1-Math.exp(-2*Math.PI*part.highpass/sampleRate):0;
  for(let n=0;n<count;n++){
   const time=n/sampleRate,u=time/part.duration,freq=part.hz*((part.end??part.hz)/Math.max(1,part.hz))**u;phase+=2*Math.PI*freq/sampleRate;
   let wave:number;if(part.wave==='noise'){seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;wave=(seed>>>0)/2147483648-1;}else if(part.wave==='triangle')wave=2/Math.PI*Math.asin(Math.sin(phase));else if(part.wave==='square')wave=Math.tanh(Math.sin(phase)*3);else wave=Math.sin(phase);
   low+=lowA*(wave-low);highLow+=highA*(low-highLow);wave=low-highLow;
   const envelope=Math.min(1,time/attack)*Math.exp(-5*u)*Math.min(1,(part.duration-time)/.008);
   result[start+n]+=wave*envelope*part.gain*(.25+.75*p);
  }
 }
 // Per-event soft saturation keeps transients intact without unconstrained stacking.
 for(let n=0;n<result.length;n++)result[n]=Math.tanh(result[n]*1.12)*.8;
 return result;
}
export function soundCurve(){return Float32Array.from({length:4097},(_,i)=>Math.tanh((i/2048-1)*1.5)*.88/Math.tanh(1.5));}
export const SOUND_GAIN=.55;
export function renderSoundBus(samples:Float32Array,volume:number){
 const curve=soundCurve(),out=new Float32Array(samples.length);
 for(let i=0;i<samples.length;i++){const x=Math.max(-1,Math.min(1,samples[i]*Math.max(0,Math.min(1,volume))*SOUND_GAIN)),u=(x+1)*2048,j=Math.floor(u);out[i]=j===4096?curve[j]:curve[j]+(curve[j+1]-curve[j])*(u-j);}
 return out;
}
export function encodeWav(samples:Float32Array,sampleRate:number):Uint8Array{
 const data=new Uint8Array(44+samples.length*2),view=new DataView(data.buffer),label=(at:number,text:string)=>{for(let i=0;i<text.length;i++)view.setUint8(at+i,text.charCodeAt(i));};
 label(0,'RIFF');view.setUint32(4,data.length-8,true);label(8,'WAVE');label(12,'fmt ');view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,1,true);view.setUint32(24,sampleRate,true);view.setUint32(28,sampleRate*2,true);view.setUint16(32,2,true);view.setUint16(34,16,true);label(36,'data');view.setUint32(40,samples.length*2,true);
 samples.forEach((s,i)=>view.setInt16(44+i*2,Math.round(Math.max(-1,Math.min(1,s))*32767),true));return data;
}
