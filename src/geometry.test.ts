import { describe, expect, it } from 'vitest';
import { geometry, sampleTrack, trackEdges } from './geometry';

describe('registered Home Edition geometry',()=>{
  it('uses two continuous banks with six distinct story hit zones',()=>{
    expect(geometry.banks).toHaveLength(2);
    expect(geometry.bumpers).toHaveLength(2);
    const zones=geometry.banks.flatMap(b=>b.zones);
    expect(new Set(zones).size).toBe(6);
    for(const b of geometry.banks){
      const targets=geometry.targets.filter(t=>t.boardId===b.id);
      expect(targets.map(t=>t.id)).toEqual(b.zones);
      for(const [i,t] of targets.entries()){
        const localX=(t.pos.x-b.center.x)*Math.cos(b.yaw)-(t.pos.z-b.center.z)*Math.sin(b.yaw);
        expect(localX).toBeCloseTo((i-1)*b.width/3,10);
        expect(t.width).toBeCloseTo(b.width/3,10);
      }
    }
  });
  it('shares finite ramp ribbons with exact surface height and traversable width',()=>{
    for(const track of geometry.tracks){
      const edges=trackEdges(track),sample=sampleTrack(track);
      expect(track.width).toBeGreaterThan(geometry.dimensions.ballRadius*2+.006);
      edges.forEach((e,i)=>{
        expect(e.center.toArray().every(Number.isFinite)).toBe(true);
        expect(e.left.distanceTo(e.right)).toBeCloseTo(track.width,10);
        expect(e.center.distanceTo(sample[i])).toBeLessThan(1e-10);
        expect(e.left.y).toBe(e.center.y);expect(e.right.y).toBe(e.center.y);
      });
    }
  });
  it('clears the Pikachu island when the right ramp reaches its elevated loop',()=>{
    const island=geometry.solids.find(s=>s.id==='pikachu-base')!;
    const ramp=geometry.tracks.find(t=>t.id==='right-ramp')!;
    for(const p of sampleTrack(ramp)){
      if(p.y+geometry.dimensions.ballRadius*2<island.pos.y||p.y>island.pos.y+island.height)continue;
      expect(Math.hypot(p.x-island.pos.x,p.z-island.pos.z)).toBeGreaterThan(island.radius+geometry.dimensions.ballRadius+.001);
    }
  });
  it('separates the two left channels and gives the right crossing a full ball-height gap',()=>{
    const left=geometry.tracks.find(t=>t.id==='left-ramp')!,returnTrack=geometry.tracks.find(t=>t.id==='left-return')!,right=geometry.tracks.find(t=>t.id==='right-ramp')!;
    const main=trackEdges(left),returnEdges=trackEdges(returnTrack),rightEdges=trackEdges(right);
    const footprintDistance=(a:typeof main[number],b:typeof main[number])=>Math.hypot(a.center.x-b.center.x,a.center.z-b.center.z);
    for(const a of main)for(const b of returnEdges)expect(footprintDistance(a,b)).toBeGreaterThanOrEqual((left.width+returnTrack.width)/2);
    let crossingSamples=0;
    for(let i=0;i<rightEdges.length;i++)for(let j=i+16;j<rightEdges.length;j++){
      const a=rightEdges[i],b=rightEdges[j];
      if(footprintDistance(a,b)>=right.width)continue;
      crossingSamples++;
      expect(Math.abs(a.center.y-b.center.y),`right-ramp samples ${i}/${j}`).toBeGreaterThanOrEqual(2*geometry.dimensions.ballRadius+.005);
    }
    expect(crossingSamples).toBeGreaterThan(0);
    for(const [id,z] of [['left-return',.602],['right-ramp',.578]] as const){
      const track=geometry.tracks.find(t=>t.id===id)!,p=geometry.point(.5,z),sample=trackEdges(track).reduce((best,e)=>Math.abs(e.center.z-p.z)<Math.abs(best.center.z-p.z)?e:best);
      expect(sample.center.y,`${id} ground underpass`).toBeGreaterThan(2*geometry.dimensions.ballRadius+.008);
    }
  });
  it('keeps cabinet brackets above the ball and outside floor travel',()=>{
    for(const beam of geometry.supportBeams){
      expect(Math.min(beam.a.y,beam.b.y)-beam.radius).toBeGreaterThan(geometry.dimensions.ballRadius*2+.002);
      expect(Math.abs(beam.a.x)).toBeGreaterThan(geometry.dimensions.width*.43);
    }
  });
  it('keeps the shooter floor flush without overlapping ground contacts or a low cross-lane bracket',()=>{
    const [field,lane]=geometry.surfaces;
    expect(field.pos.y+field.halfExtents.y).toBeCloseTo(lane.pos.y+lane.halfExtents.y,9);
    expect(field.pos.x+field.halfExtents.x).toBeCloseTo(lane.pos.x-lane.halfExtents.x,9);
    expect(lane.pos.x-lane.halfExtents.x).toBeLessThan(geometry.spawn.x-geometry.dimensions.ballRadius);
    expect(lane.pos.x+lane.halfExtents.x).toBeGreaterThan(geometry.spawn.x+geometry.dimensions.ballRadius);
    expect(lane.pos.z+lane.halfExtents.z).toBeGreaterThan(geometry.shooter.stop[0].z);
    const r=geometry.dimensions.ballRadius;
    for(const beam of geometry.supportBeams){
      const left=Math.min(beam.a.x,beam.b.x),right=Math.max(beam.a.x,beam.b.x);
      if(left<geometry.spawn.x-r&&right>geometry.spawn.x+r&&beam.a.z>geometry.shooter.gate.pos.z&&beam.a.z<geometry.shooter.stop[0].z){
        expect(Math.min(beam.a.y,beam.b.y)-beam.radius,beam.id).toBeGreaterThanOrEqual(2*r+.020);
      }
    }
  });
  it('gives every route a forward entry and exit without ID-derived semantics',()=>{
    for(const route of ['left-ramp','right-ramp','left-orbit','right-orbit']){
      const gates=geometry.gates.filter(g=>g.route===route);
      expect(gates.map(g=>g.stage)).toEqual(['entry','exit']);
      gates.forEach(g=>expect(Math.hypot(g.direction.x,g.direction.y,g.direction.z)).toBeCloseTo(1));
    }
  });
});
