import {describe,it,expect} from 'vitest';
import {TableMotion} from './TableMotion';
import {geometry,sampleTrack} from './geometry';
const ball=(id:number,x:number)=>({id,position:{x,y:.014,z:.1}});
describe('bounded presentation motion',()=>{
 it('keeps short recent ball history by stable handle and clears on removal or reduced motion',()=>{
  const motion=new TableMotion(geometry);
  for(let i=0;i<8;i++)motion.balls([ball(42,i*.004),ball(17,-i*.004)],i*.015,false,false);
  const a=motion.trails.get(42)!;expect(a.dots.some(d=>d.visible)).toBe(true);expect(a.dots.every(d=>!d.visible||d.position.distanceTo({x:.028,y:.014,z:.1} as never)<.035)).toBe(true);
  const before=a.samples.map(s=>s.position.x);motion.balls([ball(17,-.03),ball(42,.5)],.105,false,true);expect(a.samples.map(s=>s.position.x)).toEqual(before);
  motion.balls([ball(42,.5)],.13,false,false);expect(motion.trails.has(17)).toBe(false);expect(a.dots.every(d=>!d.visible)).toBe(true);
  motion.balls([ball(42,.5)],.14,true,false);expect(motion.trails.size).toBe(0);motion.dispose();
 });
 it('lights only accepted shared ramp identities and disables all moving traces in reduced motion',()=>{
  const motion=new TableMotion({...geometry,tracks:[...geometry.tracks].reverse()});motion.route('unknown',0,3);motion.update(.1,false);expect([...motion.traces.values()].every(t=>!t.line.visible)).toBe(true);
  motion.route('left-ramp',0,3);motion.update(.2,false);const trace=motion.traces.get('left-ramp')!;expect(trace.line.visible).toBe(true);expect(trace.line.geometry.attributes.position.count).toBe(sampleTrack(geometry.tracks.find(t=>t.route==='left-ramp')!).length);expect(trace.line.geometry.drawRange.start).toBeGreaterThanOrEqual(0);
  const range={...trace.line.geometry.drawRange};motion.update(.2,false);expect(trace.line.geometry.drawRange).toEqual(range);motion.update(.2,true);expect(trace.line.visible).toBe(false);motion.update(2,false);expect(trace.line.visible).toBe(false);motion.clear();expect(motion.traces.get('left-ramp')!.born).toBe(-Infinity);motion.dispose();motion.dispose();
 });
});
