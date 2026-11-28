import * as THREE from 'three';
import {trackEdges,type TableGeometry} from './geometry';
import type {Vec} from './types';

type Trace={line:THREE.Line<THREE.BufferGeometry,THREE.LineBasicMaterial>;born:number;duration:number;count:number};
type Trail={samples:{position:THREE.Vector3;time:number}[];dots:THREE.Mesh<THREE.SphereGeometry,THREE.MeshBasicMaterial>[];last:number};
/** Decorative light only: paths come from the same registered ramp geometry.
 * Ball history uses stable rigid-body handles and never feeds back into physics. */
export class TableMotion {
 readonly group=new THREE.Group();readonly traces=new Map<string,Trace>();readonly trails=new Map<number,Trail>();
 private sphere=new THREE.SphereGeometry(.0034,8,6);private disposed=false;
 constructor(layout:TableGeometry){
  this.group.name='short-ball-history-and-route-lights';
  for(const track of layout.tracks){if(!track.route)continue;
   // At the rim, so the rolling surface and the chrome ball remain unobscured.
   const points=trackEdges(track).map(edge=>(track.route!.startsWith('left')?edge.left:edge.right).clone().add(new THREE.Vector3(0,.005,0)));
   const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints(points),new THREE.LineBasicMaterial({color:0x7eeaff,transparent:true,opacity:0,depthWrite:false,toneMapped:false}));
   line.visible=false;this.group.add(line);this.traces.set(track.route,{line,born:-Infinity,duration:.72,count:points.length});
  }
 }
 route(id:string,time:number,combo:number){const trace=this.traces.get(id);if(!trace||this.disposed)return;trace.born=time;trace.duration=combo>1?.95:.72;trace.line.material.color.setHex(combo>=3?0xffbb62:combo===2?0xffe68a:id.startsWith('left')?0x62ddff:0xffdc59);}
 balls(balls:readonly {id:number;position:Vec}[],time:number,reduced:boolean,suspended:boolean){
  if(this.disposed)return;
  const live=new Set(balls.map(b=>b.id));
  for(const [id,trail]of this.trails)if(!live.has(id)||reduced){trail.dots.forEach(dot=>{dot.removeFromParent();dot.material.dispose();});this.trails.delete(id);}
  if(reduced||suspended)return;
  for(const ball of balls){if(![ball.position.x,ball.position.y,ball.position.z].every(Number.isFinite))continue;
   let trail=this.trails.get(ball.id);
   if(!trail){if(this.trails.size>=3)continue;const dots=Array.from({length:7},()=>{const dot=new THREE.Mesh(this.sphere,new THREE.MeshBasicMaterial({color:0x9cecff,transparent:true,opacity:0,depthWrite:false,toneMapped:false}));dot.visible=false;this.group.add(dot);return dot;});trail={samples:[],dots,last:-Infinity};this.trails.set(ball.id,trail);}
   if(trail.samples[0]&&trail.samples[0].position.distanceTo(ball.position)>.16)trail.samples=[];
   if(time-trail.last>=.012){trail.samples.unshift({position:new THREE.Vector3(ball.position.x,ball.position.y,ball.position.z),time});trail.last=time;}
   trail.samples=trail.samples.filter(p=>time-p.time<=.105).slice(0,9);
   const head=new THREE.Vector3(ball.position.x,ball.position.y,ball.position.z);
   trail.dots.forEach((dot,index)=>{
    const distance=.008+index*.004;let length=0,previous=head;dot.visible=false;
    for(const sample of trail!.samples){const segment=previous.distanceTo(sample.position);if(length+segment>=distance&&segment>0){dot.position.copy(previous).lerp(sample.position,(distance-length)/segment);dot.visible=true;break;}length+=segment;previous=sample.position;}
    dot.scale.setScalar(.85-index*.075);dot.material.opacity=.27*(1-index/9);
   });
  }
 }
 update(time:number,reduced:boolean){for(const trace of this.traces.values()){const progress=(time-trace.born)/trace.duration;trace.line.visible=!reduced&&progress>=0&&progress<1;if(!trace.line.visible)continue;const head=Math.floor(Math.min(1,progress*1.45)*trace.count),tail=Math.max(0,head-Math.ceil(trace.count*.28));trace.line.geometry.setDrawRange(tail,Math.max(2,head-tail));trace.line.material.opacity=.85*(1-progress*.6);}}
 clear(){for(const trace of this.traces.values()){trace.born=-Infinity;trace.line.visible=false;}for(const trail of this.trails.values())trail.dots.forEach(dot=>{dot.removeFromParent();dot.material.dispose();});this.trails.clear();}
 dispose(){if(this.disposed)return;this.clear();this.disposed=true;this.traces.forEach(t=>{t.line.geometry.dispose();t.line.material.dispose();});this.sphere.dispose();this.group.clear();this.group.removeFromParent();}
}
