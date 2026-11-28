import {beforeAll,describe,it,expect} from 'vitest';
import {initializePhysics,PinballPhysics,sampleTrack} from './physics';
import {geometry,point,tracks,trackEdges} from './geometry';
import type {ShotEvent,TableImpact} from './types';
import { applyShot, newGame } from './story';
beforeAll(async()=>{await initializePhysics();});
// Route/target probes launch real bodies from known entrances. They verify collision
// reachability and semantic switches, not a human four-chapter playthrough.
const advance=(p:PinballPhysics,seconds:number,hz=60)=>{for(let i=0;i<seconds*hz;i++)p.step(1/hz);};
describe('real-machine calibration',()=>{
 it('has two actual pop bumpers and a separated capture ramp',()=>{
   expect(geometry.bumpers).toHaveLength(2);expect(tracks[0].end).toBe('target');
   expect(geometry.dimensions.step).toBe(1/240);expect(geometry.dimensions.ballRadius*2).toBeCloseTo(1.0625*.0254,8);
   expect(tracks[0].points.at(-1)!.z).toBeLessThan(point(.5,.10).z);
 });
 it('full launch leaves shooter lane and enters the upper playfield',()=>{
   const p=new PinballPhysics(geometry);p.launch(1);let entered=false,maxHeight=0;
   for(let i=0;i<1440;i++){p.step(1/240);for(const b of p.balls){const v=b.body.translation();maxHeight=Math.max(maxHeight,v.y);if(v.x<point(.87,.5).x&&v.z<point(.5,.4).z)entered=true;}}
   expect(entered).toBe(true);expect(maxHeight).toBeLessThan(.25);p.dispose();
 });
 it('repeated weak returns keep the original ball and allow normal or full relaunch at different settled times',()=>{
   const cases=[{weak:1,wait:0,power:.85},{weak:3,wait:.5,power:.85},{weak:9,wait:1.2,power:.85},{weak:6,wait:.2,power:1},{weak:9,wait:1.2,power:1}];
   for(const scenario of cases){
     const p=new PinballPhysics(geometry),ball=p.launch(.1),impacts:string[]=[];let returns=0,drains=0;
     p.onShooterReturn=b=>{expect(b).toBe(ball);returns++;};p.onDrain=()=>drains++;
     p.onImpact=e=>impacts.push(e.id);
     for(let cycle=0;cycle<scenario.weak;cycle++){
       if(cycle)expect(p.launch(.1)).toBe(ball);
       const wanted=cycle+1;
       for(let i=0;i<2400&&returns<wanted;i++)p.step(1/240);
       expect(returns,`weak cycle ${cycle+1}`).toBe(wanted);
       expect(p.balls).toEqual([ball]);expect(drains).toBe(0);
     }
     advance(p,scenario.wait,240);
     const before={...ball.body.translation()},at=p.time;expect(p.launch(scenario.power)).toBe(ball);
     let entered=false,maxLaneY=0;
     for(let i=0;i<600&&p.balls.includes(ball);i++){
       p.step(1/240);if(!p.balls.includes(ball))break;
       const q=ball.body.translation();
       if(q.x>=geometry.shooter.bounds.minX)maxLaneY=Math.max(maxLaneY,q.y);
       if(q.x<point(.87,.5).x&&q.z<point(.5,.4).z)entered=true;
       if(entered)break;
     }
     expect(entered,JSON.stringify(scenario)).toBe(true);
     expect(maxLaneY,JSON.stringify(scenario)).toBeLessThan(.030);
     expect(impacts.some(id=>id.includes('support:116')||id.includes('support:134'))).toBe(false);
     console.log(JSON.stringify({relaunch:scenario,originalBall:true,before,at,entered,maxLaneY,returns,drains}));
     p.dispose();
   }
 });
 it('rejects a positive-gap Meowth graze, then records a later true collision of that same ball',()=>{
   const target=geometry.targets.find(t=>t.id==='battle-B')!,base=geometry.solids.find(s=>s.id==='meowth-base')!;
   const normal={x:Math.sin(target.yaw),z:Math.cos(target.yaw)},shift=-.001;
   const p=new PinballPhysics(geometry),shots:ShotEvent[]=[],impacts:TableImpact[]=[];let actualDistance=Infinity;
   p.onShot=e=>{
     shots.push(e);
     if(e.id==='meowth'){
       const ball=p.balls[0],handle=[...p.tags].find(([,tag])=>tag.id==='meowth-base')?.[0];
       if(ball&&handle!==undefined)p.world.contactPair(ball.collider,p.world.getCollider(handle),m=>{
         for(let i=0;i<m.numContacts();i++)actualDistance=Math.min(actualDistance,m.contactDist(i));
       });
     }
   };p.onImpact=e=>impacts.push(e);
   const ball=p.addBall({x:target.pos.x+normal.x*.120+Math.cos(target.yaw)*shift,y:geometry.dimensions.ballRadius+.0005,z:target.pos.z+normal.z*.120-Math.sin(target.yaw)*shift},{x:-normal.x*1.2,y:0,z:-normal.z*1.2});
   let minimumGap=Infinity,predictiveDistance=Infinity,predictiveImpulse=0;
   const baseHandle=[...p.tags].find(([,tag])=>tag.id==='meowth-base')![0];
   for(let i=0;i<10;i++){
     p.step(1/240);const q=ball.body.translation();
     minimumGap=Math.min(minimumGap,Math.hypot(q.x-base.pos.x,q.z-base.pos.z)-base.radius-geometry.dimensions.ballRadius);
     if(i===8)p.world.contactPair(ball.collider,p.world.getCollider(baseHandle),m=>{
       for(let j=0;j<m.numContacts();j++){
         predictiveDistance=Math.min(predictiveDistance,m.contactDist(j));
         predictiveImpulse=Math.max(predictiveImpulse,m.contactImpulse(j));
       }
     });
   }
   expect(minimumGap).toBeGreaterThan(0);
   expect(predictiveDistance).toBeGreaterThan(0);
   expect(shots.some(e=>e.id==='meowth')).toBe(false);
   expect(impacts.some(e=>e.id==='meowth-base')).toBe(false);
   let q=ball.body.translation(),dx=base.pos.x-q.x,dz=base.pos.z-q.z,length=Math.hypot(dx,dz);
   // Directed velocities are test fixtures: the follow-up is a real Rapier
   // contact, not a claim that a graze naturally turns itself into a hit.
   ball.body.setLinvel({x:-dx/length*2,y:0,z:-dz/length*2},true);
   for(let i=0;i<12&&p.balls.includes(ball);i++)p.step(1/240);
   q=ball.body.translation();dx=base.pos.x-q.x;dz=base.pos.z-q.z;length=Math.hypot(dx,dz);
   ball.body.setLinvel({x:dx/length*12,y:0,z:dz/length*12},true);
   for(let i=0;i<24&&p.balls.includes(ball);i++)p.step(1/240);
   expect(shots.filter(e=>e.id==='meowth')).toHaveLength(1);
   expect(impacts.some(e=>e.id==='meowth-base')).toBe(true);
   expect(actualDistance).toBeLessThanOrEqual(0);
   console.log(JSON.stringify({meowthGraze:{minimumGap,predictiveDistance,predictiveImpulse,earlyShots:0,earlyImpacts:0,laterActualHits:shots.filter(e=>e.id==='meowth').length,actualDistance}}));
   p.dispose();
 });
 it('does not score a continuous Meowth near-pass while a separated B-bank shot remains live',()=>{
   const target=geometry.targets.find(t=>t.id==='battle-B')!,base=geometry.solids.find(s=>s.id==='meowth-base')!;
   const normal={x:Math.sin(target.yaw),z:Math.cos(target.yaw)};
   for(const shift of [-.001,-.003]){
     const p=new PinballPhysics(geometry),shots:ShotEvent[]=[],impacts:TableImpact[]=[];
     p.onShot=e=>shots.push(e);p.onImpact=e=>impacts.push(e);
     const ball=p.addBall({x:target.pos.x+normal.x*.120+Math.cos(target.yaw)*shift,y:geometry.dimensions.ballRadius+.0005,z:target.pos.z+normal.z*.120-Math.sin(target.yaw)*shift},{x:-normal.x*1.2,y:0,z:-normal.z*1.2});
     let minimumGap=Infinity;
     for(let i=0;i<120&&p.balls.includes(ball);i++){
       p.step(1/240);if(!p.balls.includes(ball))break;
       const q=ball.body.translation();minimumGap=Math.min(minimumGap,Math.hypot(q.x-base.pos.x,q.z-base.pos.z)-base.radius-geometry.dimensions.ballRadius);
     }
     expect(minimumGap,`shift ${shift}`).toBeGreaterThan(0);
     expect(shots.some(e=>e.id==='meowth')).toBe(false);
     expect(impacts.some(e=>e.id==='meowth-base')).toBe(false);
     if(shift===-.003)expect(shots.some(e=>e.id==='battle-B')).toBe(true);
     console.log(JSON.stringify({continuousNearPass:{shift,minimumGap,shots:shots.map(e=>e.id),meowthImpacts:0}}));
     p.dispose();
   }
 });
 it('keeps high-speed real objective impacts and their contact feedback',()=>{
   for(const id of ['training-3','battle-B','meowth','capture'] as const){
     const target=geometry.targets.find(t=>t.id===id)!,normal={x:Math.sin(target.yaw),z:Math.cos(target.yaw)};
     const p=new PinballPhysics(geometry),shots:ShotEvent[]=[],impacts:TableImpact[]=[];
     p.onShot=e=>shots.push(e);p.onImpact=e=>impacts.push(e);
     p.addBall({x:target.pos.x+normal.x*.060,y:target.pos.y+geometry.dimensions.ballRadius+.0005,z:target.pos.z+normal.z*.060},{x:-normal.x*12,y:0,z:-normal.z*12});
     for(let i=0;i<48;i++)p.step(1/240);
     expect(shots.some(e=>e.id===id),id).toBe(true);
     expect(impacts.some(e=>e.id===id||e.id===target.boardId||e.id==='meowth-base'),id).toBe(true);
     console.log(JSON.stringify({fastObjective:id,shotIds:shots.map(e=>e.id),impactIds:impacts.map(e=>e.id)}));
     p.dispose();
   }
 });
 it('three launch strengths complete an unattended ball without wedging in an inlane',()=>{for(const power of [.5,.85,1]){const p=new PinballPhysics(geometry);p.launch(power);advance(p,30);expect(p.balls).toHaveLength(0);p.dispose();}});
 it('low, near-gate, middle and full power give distinct repeatable real trajectories, and weak launches settle back as the same ball',()=>{
   const results: {power:number;initialSpeed:number;peakZ:number;maxY:number;returned:unknown;drains:number;trace:{t:number;x:number;y:number;z:number;vz:number}[]}[]=[];
   for(const power of [.1,.25,.5,1]){
     const runs:typeof results=[];
     for(let run=0;run<2;run++){
       const p=new PinballPhysics(geometry),ball=p.addBall(),trace:typeof results[number]['trace']=[];
       let peakZ=geometry.spawn.z,maxY=geometry.spawn.y,returned:unknown=null,drains=0;
       const sample=()=>{const q=ball.body.translation(),v=ball.body.linvel();return {t:+p.time.toFixed(6),x:+q.x.toFixed(6),y:+q.y.toFixed(6),z:+q.z.toFixed(6),vz:+v.z.toFixed(6)};};
       p.onDrain=()=>drains++;p.onShooterReturn=b=>{expect(b).toBe(ball);returned=sample();p.enabled=false;};
       expect(p.launch(power)).toBe(ball);const initialSpeed=Math.abs(ball.body.linvel().z);trace.push(sample());
       for(let i=0;i<7200&&p.balls.includes(ball)&&p.enabled;i++){
         p.step(1/240);if(!p.balls.includes(ball))break;const q=sample();peakZ=Math.min(peakZ,q.z);maxY=Math.max(maxY,q.y);
         if((i+1)%48===0&&p.time<2.001)trace.push(q);
       }
       if(power<=.25){
         expect(returned).not.toBeNull();expect(drains).toBe(0);expect(p.balls).toEqual([ball]);
         expect(ball.body.translation().x).toBeGreaterThan(geometry.shooter.bounds.minX);
         expect(peakZ).toBeGreaterThan(geometry.shooter.gate.pos.z);expect(Math.hypot(...Object.values(ball.body.linvel()))).toBeLessThan(.12);
       }else{expect(returned).toBeNull();expect(drains).toBe(1);expect(p.balls).toHaveLength(0);}
       runs.push({power,initialSpeed,peakZ,maxY,returned,drains,trace});p.dispose();
     }
     expect(runs[1]).toEqual(runs[0]);results.push(runs[0]);
   }
   expect(results[0].initialSpeed).toBeCloseTo(.55,6);expect(results[1].initialSpeed).toBeCloseTo(1.26,6);expect(results[2].initialSpeed).toBeCloseTo(2.443333333,6);expect(results[3].initialSpeed).toBeCloseTo(4.4,6);
   expect(geometry.spawn.z-results[0].peakZ).toBeLessThan(.15);expect(geometry.spawn.z-results[2].peakZ).toBeGreaterThan(.6);expect(geometry.spawn.z-results[3].peakZ).toBeGreaterThan(.6);
   expect(results[0].trace[1].z-results[2].trace[1].z).toBeGreaterThan(.2);expect(results[2].trace[1].z-results[3].trace[1].z).toBeGreaterThan(.2);
   console.log(JSON.stringify({actualPowerTrajectories:results,repeatRunsIdentical:true}));
 });
 it('normal default and full launches support repeated physical flipper returns, real scoring and a natural failure',()=>{
   for(const power of [.85,1]){
     const p=new PinballPhysics(geometry),ball=p.addBall(),shots:ShotEvent[]=[];let state=newGame('forest');state.phase='playing';let hit=false,rebound=false,returned=false,drainTime=0;
     p.onContact=(_,material)=>{if(material==='flipper')hit=true;};p.onShot=e=>{shots.push(e);state=applyShot(state,e).state;};p.onDrain=()=>{drainTime=p.time;};
     // Align queued controls with real key events delivered after advanceTo.
     // The changed transparent return lip alters where the full-power ball falls;
     // the stronger launch needs a later manual key pulse to make the same real return.
     for(let t=.7+(power===1?.1:0);t<25;t+=.5)for(const [side,at]of [['left',t],['right',t+.25]] as const){p.setFlipper(side,true,at+geometry.dimensions.step);p.setFlipper(side,false,at+.16+geometry.dimensions.step);}
     p.launch(power);
     for(let i=0;i<7200&&p.balls.includes(ball);i++){
       p.step(1/240);if(!p.balls.includes(ball))break;const pos=ball.body.translation(),v=ball.body.linvel();
       if(hit&&v.z<-1.2)rebound=true;if(rebound&&pos.z<point(.5,.4).z&&pos.x<geometry.shooter.bounds.minX)returned=true;
     }
     expect(hit).toBe(true);expect(rebound).toBe(true);expect(returned).toBe(true);expect(shots.length).toBeGreaterThan(0);expect(state.score).toBeGreaterThan(0);expect(p.balls).toHaveLength(0);
     const q=p.shooterGateBody.rotation(),gateAngleAfter=2*Math.atan2(q.x,q.w);expect(gateAngleAfter).toBeCloseTo(0,3);
     console.log(JSON.stringify({power,actualFlipperContact:hit,poweredReturn:rebound,upperPlayfield:returned,shots,score:state.score,drainTime,gateAngleAfter}));p.dispose();
   }
 });
 it('gives identical fixed-step results at 30,60,144 render Hz',()=>{
   const samples=[30,60,144].map(hz=>{const p=new PinballPhysics(geometry);const b=p.addBall(point(.48,.52,.014),{x:.15,y:0,z:.1});advance(p,.5,hz);const v=b.body.translation();const result=[v.x,v.y,v.z,p.time];p.dispose();return result;});
   for(const a of samples.slice(1))a.forEach((n,i)=>expect(n).toBeCloseTo(samples[0][i],5));
 });
 it('left capture ramp climbs to the target and emits one route event',()=>{
   const p=new PinballPhysics(geometry),shot:ShotEvent[]=[];p.onShot=e=>shot.push(e);
   const path=sampleTrack(tracks[0]),a=path[0],d=path[4].clone().sub(a).normalize().multiplyScalar(2.8);
   p.addBall({x:a.x,y:a.y+.014,z:a.z+.012},d);advance(p,2);
   expect(shot.some(e=>e.kind==='capture')).toBe(true);
   expect(shot.filter(e=>e.id==='left-ramp')).toHaveLength(1);p.dispose();
 });
 it('right ramp can be climbed and returns towards the right inlane',()=>{
   const p=new PinballPhysics(geometry),shot:ShotEvent[]=[];p.onShot=e=>shot.push(e);
   const path=sampleTrack(tracks[2]),a=path[0],d=path[4].clone().sub(a).normalize().multiplyScalar(2.8);
   p.addBall({x:a.x,y:.014,z:a.z+.010},d);let reached=false;
   for(let i=0;i<2400;i++){p.step(1/240);for(const b of p.balls){const v=b.body.translation();if(v.z>point(.5,.57).z&&v.x>point(.69,.5).x&&v.y>.014)reached=true;}}
   expect(shot.some(e=>e.id==='right-ramp')).toBe(true);expect(reached).toBe(true);p.dispose();
 });
 it('either loaded joint motor drives a slow descending ball harder than passive restitution',()=>{
   for(const side of ['left','right'] as const){const speeds:number[]=[];
     for(const pressed of [false,true]){
       const p=new PinballPhysics(geometry),a=geometry.flippers.find(f=>f.id===side)!,direction=side==='left'?1:-1;
       const angle=geometry.flipperShape.restAngles[side==='left'?0:1],along=direction*.040,front=-(geometry.dimensions.ballRadius+geometry.flipperShape.radius+.003);
       const b=p.addBall({x:a.x+Math.cos(angle)*along+Math.sin(angle)*front,y:.014,z:a.z-Math.sin(angle)*along+Math.cos(angle)*front},{x:0,y:0,z:.20});let hit=false,up=0;
       p.onContact=(_,kind)=>{if(kind==='flipper')hit=true;};
       if(pressed)p.setFlipper(side,true);
       for(let i=0;i<72;i++){p.step(1/240);if(p.balls.includes(b))up=Math.min(up,b.body.linvel().z);}
       if(pressed)expect(hit).toBe(true);speeds.push(up);p.dispose();
     }
     expect(speeds[1],`${side}: actual powered return`).toBeLessThan(-1.2);
     expect(speeds[1]).toBeLessThan(speeds[0]-1);
   }
 });
 it('return outlets feed the flippers without a pinched lane, and the guide walls clear both bat sweeps',()=>{
   for(const [id,side]of [['left-return','left'],['right-ramp','right']] as const){
     const p=new PinballPhysics(geometry),exit=geometry.tracks.find(t=>t.id===id)!.points.at(-1)!;
     p.addBall({...exit,y:exit.y+geometry.dimensions.ballRadius+.0005},{x:0,y:0,z:.5});let hit=false;
     p.onContact=(_,kind)=>{if(kind==='flipper')hit=true;};advance(p,20);
     expect(hit,`${id}: actual bat contact`).toBe(true);expect(p.balls).toHaveLength(0);
     let penetration=0;
     for(const pressed of [true,false,true,false]){
       p.setFlipper(side,pressed);
       for(let i=0;i<48;i++){
         p.step(1/240);
         const body=p.flippers[side==='left'?0:1],bat=body.collider(0);
         for(const [handle,tag]of p.tags)if(tag.kind==='wall'||tag.kind==='flipper'&&p.world.getCollider(handle).parent()!==body)p.world.contactPair(bat,p.world.getCollider(handle),m=>{
           for(let n=0;n<m.numContacts();n++)penetration=Math.min(penetration,m.contactDist(n));
         });
       }
       const q=p.flippers[side==='left'?0:1].rotation(),angle=2*Math.atan2(q.y,q.w),slot=side==='left'?0:1;
       expect(angle).toBeCloseTo((pressed?geometry.flipperShape.activeAngles:geometry.flipperShape.restAngles)[slot],2);
     }
     expect(penetration).toBeGreaterThan(-.0005);p.dispose();
   }
 });
 it('CCD catches a 12 m/s ball on either raised flipper',()=>{for(const side of ['left','right']){
   const p=new PinballPhysics(geometry);p.left=true;p.right=true;advance(p,.2);const a=geometry.flippers.find(f=>f.id===side)!,dir=side==='left'?1:-1;
   let hit=false;p.onContact=(_,kind)=>{if(kind==='flipper')hit=true;};
   p.addBall({x:a.x+dir*.030,y:.014,z:a.z-.09},{x:0,y:0,z:12});advance(p,.06);
   expect(hit).toBe(true);expect(p.balls).toHaveLength(1);p.dispose();
 }});
 it('central gap drains, and three balls have physical collision responses',()=>{
   const p=new PinballPhysics(geometry);let drained=0;p.onDrain=()=>drained++;
   p.addBall(point(.482,.78,.014),{x:0,y:0,z:1});advance(p,.5);expect(drained).toBe(1);
   const a=p.addBall(point(.40,.5,.014),{x:1,y:0,z:0}),b=p.addBall(point(.60,.5,.014),{x:-1,y:0,z:0});p.addBall(point(.5,.6,.014));advance(p,.12);
   expect(a.body.linvel().x).toBeLessThan(0);expect(b.body.linvel().x).toBeGreaterThan(0);expect(p.balls).toHaveLength(3);p.dispose();
 });
 it('both ground-level orbits physically cross their own ordered sensors once',()=>{for(const route of ['left-orbit','right-orbit']){
   const p=new PinballPhysics(geometry),shots:ShotEvent[]=[];p.onShot=e=>shots.push(e);
   const [entry,exit]=geometry.gates.filter(g=>g.route===route),a=entry.pos,b=exit.pos;
   p.addBall({x:a.x,y:geometry.dimensions.ballRadius+.0005,z:a.z+.020},{x:(b.x-a.x)/(a.z-b.z)*2.8,y:0,z:-2.8});advance(p,.4);
   expect(shots.filter(e=>e.kind==='route'&&e.id===route)).toHaveLength(1);p.dispose();
 }});
 it('backward orbit travel and an exit reached by a different ball cannot complete a route',()=>{
   const p=new PinballPhysics(geometry),shots:ShotEvent[]=[];p.onShot=e=>shots.push(e);
   const [entry,exit]=geometry.gates.filter(g=>g.route==='left-orbit');
   p.addBall({...exit.pos,y:.014,z:exit.pos.z-.030},{x:0,y:0,z:1.8});advance(p,.3);
   expect(shots.filter(e=>e.kind==='route')).toHaveLength(0);p.clearBalls();
   p.addBall({...entry.pos,y:.014,z:entry.pos.z+.025},{x:0,y:0,z:-.3});
   p.addBall({...exit.pos,y:.014,z:exit.pos.z+.025},{x:0,y:0,z:-.3});advance(p,.2);
   expect(shots.filter(e=>e.kind==='route')).toHaveLength(0);p.dispose();
 });
 it('two physical battle boards emit all six stable zones, and training/Meowth switches are exposed',()=>{
   const p=new PinballPhysics(geometry),shots:ShotEvent[]=[],materials:string[]=[];p.onShot=e=>shots.push(e);p.onContact=(_,material)=>materials.push(material);
   expect([...p.tags.values()].filter(t=>t.kind==='bank')).toHaveLength(2);
   for(const target of geometry.targets.filter(t=>t.kind==='battle'||t.kind==='training'||t.kind==='meowth')){
     p.clearBalls();const contactsBefore=materials.length,n={x:Math.sin(target.yaw),z:Math.cos(target.yaw)};
     const tangent=target.id==='training-2'?.030:0,dx=n.x*.045+Math.cos(target.yaw)*tangent,dz=n.z*.045-Math.sin(target.yaw)*tangent,length=Math.hypot(dx,dz);
     p.addBall({x:target.pos.x+dx,y:target.pos.y+geometry.dimensions.ballRadius+.0005,z:target.pos.z+dz},{x:-dx/length*1.2,y:0,z:-dz/length*1.2});
     advance(p,.12);expect(shots.some(e=>e.id===target.id),target.id).toBe(true);expect(materials.slice(contactsBefore),target.id).toContain('target');
   }
   p.dispose();
 });
 it('timestamped flipper presses produce identical shots across render rates',()=>{
   const samples=[30,60,144].map(hz=>{
     const p=new PinballPhysics(geometry),a=geometry.flippers.find(f=>f.id==='left')!,ball=p.addBall({x:a.x+.034,y:.014,z:a.z-.080},{x:0,y:0,z:1.3});
     p.setFlipper('left',true,.036);p.setFlipper('right',true,.071);p.setFlipper('left',false,.311);p.setFlipper('right',false,.347);
     advance(p,.5,hz);const pos=ball.body.translation(),velocity=ball.body.linvel(),result=[pos.x,pos.y,pos.z,velocity.x,velocity.y,velocity.z,p.time];p.dispose();return result;
   });
   for(const sample of samples.slice(1))sample.forEach((n,i)=>expect(n).toBeCloseTo(samples[0][i],5));
 });
 it('a drain callback stops the remaining render-frame steps before moving the next staged ball',()=>{
   const p=new PinballPhysics(geometry);p.addBall(point(.48,.86,-.11));
   p.onDrain=()=>{p.addBall();p.enabled=false;};p.step(.1);
   expect(p.time).toBeCloseTo(1/240,8);expect(p.balls).toHaveLength(1);expect(p.balls[0].body.translation().z).toBeCloseTo(geometry.spawn.z,6);
   expect(p.accumulator).toBe(0);p.dispose();
 });
 it('playfield and shooter surfaces support a sphere at their shared visual height',()=>{for(const surface of geometry.surfaces){
   const p=new PinballPhysics(geometry),top=surface.pos.y+surface.halfExtents.y;
   const position=surface.id==='shooter'?geometry.spawn:point(.48,.52,top+.020);
   const ball=p.addBall(position);advance(p,.15);
   expect(ball.body.translation().y).toBeCloseTo(top+geometry.dimensions.ballRadius,3);p.dispose();
 }});
 it('both physical bumpers emit distinct switch events on contact',()=>{for(const bumper of geometry.bumpers){
   const p=new PinballPhysics(geometry),shots:ShotEvent[]=[],materials:string[]=[],contact:{distance:number;impulse:number}[]=[];
   const ball=p.addBall({x:bumper.x-.05,y:.014,z:bumper.z},{x:1.5,y:0,z:0});
   p.onShot=e=>{shots.push(e);if(e.id===bumper.id){
     const handle=[...p.tags].find(([,tag])=>tag.id===bumper.id)![0];
     p.world.contactPair(ball.collider,p.world.getCollider(handle),m=>{
       for(let i=0;i<m.numContacts();i++)contact.push({distance:m.contactDist(i),impulse:m.contactImpulse(i)});
     });
   }};p.onContact=(_,material)=>materials.push(material);
   advance(p,.10);
   expect(shots.some(e=>e.kind==='bumper'&&e.id===bumper.id)).toBe(true);expect(materials).toContain('bumper');
   console.log(JSON.stringify({bumperSweep:bumper.id,contact}));p.dispose();
 }});
 it('raised return floors leave clearance for a ground-level ball below each inlane',()=>{for(const [track,uv]of [[tracks[1],[.190,.602]],[tracks[2],[.760,.578]]] as const){
   const p=new PinballPhysics(geometry),position=point(uv[0],uv[1],.014),ball=p.addBall(position,{x:.25,y:0,z:-.2});
   let maximum=0;for(let i=0;i<36;i++){p.step(1/240);maximum=Math.max(maximum,ball.body.translation().y);}
   expect(Math.min(...track.points.filter(v=>v.z>=position.z-.035&&v.z<=position.z+.035).map(v=>v.y))).toBeGreaterThan(geometry.dimensions.ballRadius*2);
   expect(maximum).toBeLessThan(.019);expect(p.balls).toContain(ball);p.dispose();
 }});
 it('real CCD contacts the visible ramp floors and both raised sidewalls at speed',()=>{
   const r=geometry.dimensions.ballRadius;
   for(const track of geometry.tracks){
     const edges=trackEdges(track);
     for(const fraction of [.35,.55]){
       const edge=edges[Math.floor(fraction*(edges.length-1))];
       const floor=new PinballPhysics(geometry),falling=floor.addBall({x:edge.center.x,y:edge.center.y+r+.020,z:edge.center.z},{x:0,y:-8,z:0});
       let minHeight=Infinity;
       for(let i=0;i<12;i++){floor.step(1/240);minHeight=Math.min(minHeight,falling.body.translation().y-edge.center.y);}
       expect(minHeight,`${track.id} floor ${fraction}`).toBeGreaterThan(r-.002);
       expect(falling.body.linvel().y).toBeGreaterThan(0);
       floor.dispose();
       for(const side of ['left','right'] as const){
         const lip=edge[side],dx=lip.x-edge.center.x,dz=lip.z-edge.center.z,length=Math.hypot(dx,dz),nx=dx/length,nz=dz/length;
         const p=new PinballPhysics(geometry),impacts:TableImpact[]=[];p.onImpact=e=>impacts.push(e);
         const ball=p.addBall({x:edge.center.x,y:edge.center.y+r,z:edge.center.z},{x:nx*6,y:0,z:nz*6});
         p.step(1/240);
         expect(impacts.some(e=>e.id===`${track.id}:wall`),`${track.id} ${side} ${fraction}`).toBe(true);
         const q=ball.body.translation(),outward=(q.x-edge.center.x)*nx+(q.z-edge.center.z)*nz;
         expect(outward,`${track.id} ${side} ${fraction}`).toBeLessThan(track.width/2-r+.003);
         expect(ball.body.linvel().x*nx+ball.body.linvel().z*nz).toBeLessThan(0);
         p.dispose();
       }
     }
   }
 });
 it('ground balls cross beneath both return bridges without climbing or scoring a ramp',()=>{
   const r=geometry.dimensions.ballRadius;
   for(const [id,z] of [['left-return',.556],['right-ramp',.578]] as const){
     const track=geometry.tracks.find(t=>t.id===id)!,edge=trackEdges(track).reduce((best,e)=>Math.abs(e.center.z-point(.5,z).z)<Math.abs(best.center.z-point(.5,z).z)?e:best);
     const dx=edge.left.x-edge.center.x,dz=edge.left.z-edge.center.z,length=Math.hypot(dx,dz),nx=dx/length,nz=dz/length;
     const start=track.width/2+r+.005,p=new PinballPhysics(geometry),shots:ShotEvent[]=[];p.onShot=e=>shots.push(e);
     const ball=p.addBall({x:edge.center.x+nx*start,y:r+.0005,z:edge.center.z+nz*start},{x:-nx*1.2,y:0,z:-nz*1.2});
     let maxHeight=0;for(let i=0;i<24;i++){p.step(1/240);maxHeight=Math.max(maxHeight,ball.body.translation().y);}
     const q=ball.body.translation(),after=(q.x-edge.center.x)*nx+(q.z-edge.center.z)*nz;
     expect(after,`${id} crossed`).toBeLessThan(-track.width/2-r);
     expect(maxHeight,`${id} remained under`).toBeLessThan(.019);
     expect(shots.filter(e=>e.kind==='route'&&(e.id==='left-ramp'||e.id==='right-ramp'))).toHaveLength(0);
     p.dispose();
   }
 });
 it('ground projection below an elevated ramp exit cannot complete a primed route',()=>{
   const r=geometry.dimensions.ballRadius;
   for(const gate of geometry.gates.filter(g=>g.stage==='exit'&&(g.route==='left-ramp'||g.route==='right-ramp'))){
     const p=new PinballPhysics(geometry),shots:ShotEvent[]=[];p.onShot=e=>shots.push(e);
     const ball=p.addBall({x:gate.pos.x,y:r+.0005,z:gate.pos.z});
     ball.gates.set(gate.route,p.time);
     for(let i=0;i<5;i++)p.step(1/240);
     expect(shots.filter(e=>e.kind==='route'&&e.id===gate.route),gate.id).toHaveLength(0);
     p.dispose();
   }
 });
 it('the shooter gate admits a launch and prevents a descending ball from becoming trapped in the plunger lane',()=>{
   const p=new PinballPhysics(geometry),gate=geometry.shooter.gate;
   const ball=p.addBall({x:gate.pos.x,y:.014,z:gate.pos.z-.050},{x:0,y:0,z:1.2});advance(p,.20);
   expect(ball.body.translation().z).toBeLessThan(gate.pos.z+.005);
   let returned=false;for(let i=0;i<2400;i++){p.step(1/240);if(!p.balls.includes(ball))break;const pos=ball.body.translation();if(pos.x<geometry.shooter.bounds.minX&&pos.z>gate.pos.z+.04)returned=true;}
   expect(returned).toBe(true);p.dispose();
 });
 it('reordering device definitions preserves left/right input, render slots and physical bumper identities',()=>{
   const layout={...geometry,flippers:[...geometry.flippers].reverse(),bumpers:[...geometry.bumpers].reverse(),slings:[...geometry.slings].reverse()};
   const p=new PinballPhysics(layout),baseline=new PinballPhysics(geometry),shots:ShotEvent[]=[];p.onShot=e=>shots.push(e);
   const angle=(world:PinballPhysics,slot:number)=>{const q=world.flippers[slot].rotation();return 2*Math.atan2(q.y,q.w);};
   const left=geometry.flippers.find(f=>f.id==='left')!,right=geometry.flippers.find(f=>f.id==='right')!;
   expect(p.flippers[0].translation().x).toBeCloseTo(left.x,6);
   expect(p.flippers[1].translation().x).toBeCloseTo(right.x,6);
   for(const sling of geometry.slings)expect([...p.tags.values()].filter(t=>t.id===sling.id)).toEqual(expect.arrayContaining([expect.objectContaining({material:'rubber',pos:sling[1]})]));
   for(const world of [p,baseline]){world.setFlipper('left',true);advance(world,.2);}
   expect(angle(p,0)).toBeGreaterThan(.3);expect(angle(p,1)).toBeGreaterThan(.5);
   for(const slot of [0,1])expect(angle(p,slot)).toBeCloseTo(angle(baseline,slot),6);
   for(const world of [p,baseline]){world.releaseControls();world.setFlipper('right',true);advance(world,.2);}
   expect(angle(p,0)).toBeLessThan(-.5);expect(angle(p,1)).toBeLessThan(-.3);
   for(const slot of [0,1])expect(angle(p,slot)).toBeCloseTo(angle(baseline,slot),6);
   for(const bumper of geometry.bumpers){
     p.clearBalls();const before=shots.length;
     p.addBall({x:bumper.x-.05,y:.014,z:bumper.z},{x:1.5,y:0,z:0});advance(p,.10);
     expect(shots.slice(before).filter(e=>e.kind==='bumper').map(e=>e.id)).toEqual([bumper.id]);
   }
   p.dispose();baseline.dispose();
 });
 it('active sling faces produce real inward/upward impulses and manifold impacts, while passive faces have no coil',()=>{
   for(const sling of geometry.slings){
     const outcomes:{x:number;z:number}[]=[];
     for(const powered of [false,true]){
       const layout={...geometry,slings:geometry.slings.map(s=>s.id===sling.id&&!powered?Object.assign([...s],{...s,activeContact:{...s.activeContact!,kick:0}}):s)};
       const p=new PinballPhysics(layout),edge=sling.activeEdges![0],a=sling[edge],b=sling[edge+1],direction=sling.activeContact!.kickDirection!;
       let nx=b.z-a.z,nz=a.x-b.x,length=Math.hypot(nx,nz);nx/=length;nz/=length;if(nx*direction.x+nz*direction.z<0){nx=-nx;nz=-nz;}
       const ball=p.addBall({x:(a.x+b.x)/2+nx*.04,y:.014,z:(a.z+b.z)/2+nz*.04},{x:-nx*1.2,y:0,z:-nz*1.2});
       let impact:TableImpact|undefined;p.onImpact=e=>{if(e.id===sling.id)impact=e;};
       for(let i=0;i<36&&!impact;i++)p.step(1/240);
       expect(impact,sling.id).toBeDefined();expect(impact!.material).toBe('rubber');expect(impact!.time).toBe(p.time);expect(impact!.strength).toBeGreaterThan(.8);expect(impact!.strength).toBeLessThan(1.5);
       const dx=impact!.position.x-(a.x+b.x)/2,dz=impact!.position.z-(a.z+b.z)/2;
       expect(Math.abs(dx*nx+dz*nz)).toBeLessThan(.008);expect(impact!.position.y).toBeGreaterThan(0);
       const v=ball.body.linvel();outcomes.push({x:v.x,z:v.z});
       const passive=[...p.tags.values()].filter(t=>t.id.startsWith(sling.id+':passive:'));expect(passive).toHaveLength(2);expect(passive.every(t=>!t.kick)).toBe(true);p.dispose();
     }
     expect(outcomes[1].z).toBeLessThan(outcomes[0].z-.5);
     expect((outcomes[1].x-outcomes[0].x)*Math.sign(sling.activeContact!.kickDirection!.x)).toBeGreaterThan(.5);
   }
 });
 it('generic hardware contact response and bank semantic kinds come from stable geometry mappings',()=>{
   const custom={...geometry,targets:geometry.targets.map(t=>t.boardId?{...t,kind:'training' as const}:t.id==='meowth'?{...t,id:'relay-target',kind:'training' as const}:t),solids:geometry.solids.map(s=>s.targetId==='meowth'?{...s,targetId:'relay-target'}:s)};
   const outputs:number[][]=[];
   for(const layout of [geometry,custom]){
     const p=new PinballPhysics(layout),shots:ShotEvent[]=[],impacts:TableImpact[]=[];p.onShot=e=>shots.push(e);p.onImpact=e=>impacts.push(e);
     const solid=layout.solids.find(s=>s.id==='meowth-base')!,ball=p.addBall({x:solid.pos.x+.05,y:.014,z:solid.pos.z},{x:-1.2,y:0,z:0});advance(p,.12);
     expect(shots).toContainEqual(expect.objectContaining({kind:layout===custom?'training':'meowth',id:layout===custom?'relay-target':'meowth'}));
     expect(impacts).toContainEqual(expect.objectContaining({id:'meowth-base',material:'target'}));const v=ball.body.linvel();outputs.push([v.x,v.y,v.z]);
     if(layout===custom){
       p.clearBalls();shots.length=0;const t=layout.targets.find(t=>t.boardId)!;
       p.addBall({x:t.pos.x+Math.sin(t.yaw)*.045,y:.014,z:t.pos.z+Math.cos(t.yaw)*.045},{x:-Math.sin(t.yaw)*1.2,y:0,z:-Math.cos(t.yaw)*1.2});advance(p,.12);
       expect(shots).toContainEqual(expect.objectContaining({kind:'training',id:t.id}));
     }
     p.dispose();
   }
   outputs[1].forEach((value,i)=>expect(value).toBeCloseTo(outputs[0][i],6));
 });
});
