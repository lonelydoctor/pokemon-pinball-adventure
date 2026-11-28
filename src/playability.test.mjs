import { beforeAll, expect, it } from 'vitest';
import { mkdirSync, writeFileSync } from 'node:fs';
import { initializePhysics, PinballPhysics } from './physics';
import { geometry } from './geometry';

// Fixed ordinary launch/input scripts, not route-entry fixtures or an automatic aim policy.
// Each trial stops on its first natural drain/weak return, with no replacement or protection.
const powers=[.1,.5,.65,.75,.85,.95,1];
const strategies=['alternating','held'];
const duration=25,step=1/240;
const evidence=new URL('../artifacts/physics/',import.meta.url);
const round=(n)=>+n.toFixed(6);
const pose=(p,b)=>{const q=b.body.translation(),v=b.body.linvel();return {t:round(p.time),x:round(q.x),y:round(q.y),z:round(q.z),vx:round(v.x),vz:round(v.z)};};
function trial(layout,power,strategy){
 const p=new PinballPhysics(layout),ball=p.addBall(),shots=[],contacts=[],impacts=[],trace=[],inputs=[];
 let last=pose(p,ball),drain=null,weakReturn=false,opportunities=0,reboundEpisodes=0,inOpportunity=false,inRebound=false,entered=false,maxLive=1;
 p.onShot=e=>shots.push({...e,position:pose(p,ball)});p.onImpact=e=>impacts.push(e);
 p.onContact=(_,material)=>{const id=[...ball.last].filter(([,time])=>time===p.time).at(-1)?.[0]??'unknown';contacts.push({id,material,position:pose(p,ball)});};
 p.onDrain=()=>{drain={time:round(p.time),lastPosition:last,exit:last.x<-.13?'left-side':last.x>.105?'right-side':'central',lastHardware:contacts.at(-1)};};
 p.onShooterReturn=returned=>{expect(returned).toBe(ball);weakReturn=true;p.enabled=false;};
 const pulse=power===1?.8:.7;
 if(strategy==='held')for(const side of ['left','right']){p.setFlipper(side,true,pulse);inputs.push({time:pulse,side,pressed:true});}
 else for(let t=pulse;t<duration;t+=.5){
  for(const [side,at] of [['left',t],['right',t+.25]]){p.setFlipper(side,true,at);p.setFlipper(side,false,at+.16);inputs.push({time:round(at),side,pressed:true},{time:round(at+.16),side,pressed:false});}
 }
 expect(p.launch(power)).toBe(ball);trace.push(last);
 for(let tick=0;tick<duration/step&&p.enabled&&p.balls.includes(ball);tick++){
  last=pose(p,ball);p.step(step);if(!p.balls.includes(ball))break;
  const q=pose(p,ball),left=layout.flippers.find(f=>f.id==='left'),right=layout.flippers.find(f=>f.id==='right');
  maxLive=Math.max(maxLive,p.balls.length);
  if(q.x<layout.shooter.bounds.minX&&q.z<layout.point(.5,.4).z)entered=true;
  const canReach=q.z>left.z-.11&&q.z<left.z+.04&&q.x>left.x-.03&&q.x<right.x+.03&&q.y<.035;
  if(canReach&&!inOpportunity)opportunities++;inOpportunity=canReach;
  const powered=q.vz<-1.2&&contacts.some(c=>c.material==='flipper'&&q.t-c.position.t<.2);
  if(powered&&!inRebound)reboundEpisodes++;inRebound=powered;
  if((tick+1)%24===0)trace.push(q);
 }
 const result={power,strategy,inputs,seconds:round(p.time),drain,weakReturn,entered,maxLive,censored:p.balls.includes(ball)&&!weakReturn,shots:[...shots],contacts:[...contacts],impacts:[...impacts],opportunities,reboundEpisodes,trace};
 if(result.censored){
  const before=pose(p,ball),releaseTrace=[];let releaseDrain=null;
  p.onDrain=()=>{releaseDrain={time:round(p.time),lastPosition:last};};p.releaseControls();
  for(let tick=0;tick<3/step&&p.balls.includes(ball);tick++){last=pose(p,ball);p.step(step);if(!p.balls.includes(ball))break;if((tick+1)%24===0)releaseTrace.push(pose(p,ball));}
  result.postRelease={before,trace:releaseTrace,drain:releaseDrain,stillPresent:p.balls.includes(ball)};
 }
 p.dispose();return result;
}
function batch(layout){return powers.flatMap(power=>strategies.map(strategy=>trial(layout,power,strategy)));}
const summary=(rows)=>({trials:rows.length,sideDrains:rows.filter(r=>r.drain&&r.drain.exit!=='central').length,centralDrains:rows.filter(r=>r.drain&&r.drain.exit==='central').length,weakReturns:rows.filter(r=>r.weakReturn).length,censored:rows.filter(r=>r.censored).length,shots:rows.reduce((s,r)=>s+r.shots.length,0),hardwareContacts:rows.reduce((s,r)=>s+r.contacts.length,0),opportunities:rows.reduce((s,r)=>s+r.opportunities,0),poweredRebounds:rows.reduce((s,r)=>s+r.reboundEpisodes,0),meanSeconds:round(rows.reduce((s,r)=>s+r.seconds,0)/rows.length)});
beforeAll(async()=>{await initializePhysics();});
it('replays fixed natural-ball playability scripts with no replacement launches',()=>{
 const rows=batch(geometry),result={parameters:{powers,strategies,duration,step,launchesPerTrial:1},summary:summary(rows),rows};
 console.log(JSON.stringify({playability:result.summary,trials:rows.map(r=>({power:r.power,strategy:r.strategy,seconds:r.seconds,entered:r.entered,exit:r.drain?.exit,postReleaseDrain:!!r.postRelease?.drain,weakReturn:r.weakReturn,shots:r.shots.length,contacts:r.contacts.length,opportunities:r.opportunities,poweredRebounds:r.reboundEpisodes,censored:r.censored}))}));
 expect(rows).toHaveLength(powers.length*strategies.length);
 expect(rows.every(r=>r.seconds>0&&r.maxLive===1&&r.contacts.every(c=>Number.isFinite(c.position.x)))).toBe(true);
 for(const row of rows.filter(r=>r.power===.1)){
  expect(row.weakReturn).toBe(true);expect(row.drain).toBeNull();expect(row.censored).toBe(false);
 }
 for(const row of rows.filter(r=>r.power>.1)){
  expect(row.entered,`${row.power}/${row.strategy} reached the upper playfield`).toBe(true);
  expect(row.drain||row.postRelease?.drain,`${row.power}/${row.strategy} drained by the end of the finite run and release`).toBeTruthy();
  expect(row.postRelease?.stillPresent??false,`${row.power}/${row.strategy} left a ball after release`).toBe(false);
  expect(row.weakReturn).toBe(false);
 }
 for(const power of [.5,.85,1]){
  const row=rows.find(r=>r.power===power&&r.strategy==='alternating');
  expect(row.opportunities,`${power} reached a flipper`).toBeGreaterThan(0);
  expect(row.reboundEpisodes,`${power} physically returned from a flipper`).toBeGreaterThan(0);
 }
 expect(rows.some(r=>r.shots.length>0)).toBe(true);
 if(process.env.PINBALL_METRICS==='current'){
  mkdirSync(evidence,{recursive:true});
  writeFileSync(new URL('current-playability.json',evidence),JSON.stringify(result,null,2)+'\n');
 }
});
