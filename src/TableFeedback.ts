import * as THREE from 'three';
import {TableMotion} from './TableMotion';
import type {TableGeometry} from './geometry';
import type {TableImpact,Vec,ChapterId} from './types';
import type {TableShotFeedback,TableVisualState,LampId} from './tablePresentation';
type Pulse={ring:THREE.Mesh<THREE.RingGeometry,THREE.MeshBasicMaterial>;flare:THREE.Mesh<THREE.ShapeGeometry,THREE.MeshBasicMaterial>;arrow:THREE.LineSegments;born:number;duration:number;strength:number;id:string;kind:'impact'|'target'|'route'|'combo';bolt:THREE.LineSegments<THREE.BufferGeometry,THREE.LineBasicMaterial>;};
type Particle={born:number;duration:number;origin:THREE.Vector3;velocity:THREE.Vector3;color:THREE.Color};
type Hardware={object:THREE.Object3D;restY:number;restScale:THREE.Vector3;restRotation:THREE.Euler;born:number;duration:number;strength:number;kind:'cap'|'skirt'|'sling'|'glow'|'toy';lampId?:LampId;staticLevel:number;material?:THREE.MeshStandardMaterial;original?:THREE.MeshStandardMaterial;restEmission?:THREE.Color;restIntensity:number};
const finite=(p:Vec)=>[p.x,p.y,p.z].every(Number.isFinite);
const colorOf=(material:TableImpact['material'])=>material==='bumper'?0xf5d76e:material==='rubber'?0xffb857:material==='target'?0x86e0a3:material==='plastic'?0x9ad3e8:0x92c8f0;
/** Fixed transient pools. The presentation clock advances independently of Rapier after a win. */
export class TableFeedback {
 readonly group=new THREE.Group();readonly motion:TableMotion;readonly pulses:Pulse[]=[];readonly particles:Particle[]=[];
 readonly particlePositions=new Float32Array(72*3);readonly particleColors=new Float32Array(72*3);
 readonly particleGeometry=new THREE.BufferGeometry();readonly particleMaterial=new THREE.PointsMaterial({size:.0018,vertexColors:true,transparent:true,opacity:.65,depthWrite:false,sizeAttenuation:true});
 readonly points=new THREE.Points(this.particleGeometry,this.particleMaterial);
 private arrowGeometry:THREE.BufferGeometry;private comboGeometry:THREE.BufferGeometry;
 readonly hardware=new Map<string,Hardware[]>();private recent=new Map<string,number>();private revisions=new Map<ChapterId,number>();private cursor=0;private particleCursor=0;private disposed=false;
 constructor(private layout:TableGeometry,models:THREE.Object3D){
  this.group.name='actual-table-feedback';this.motion=new TableMotion(layout);this.group.add(this.motion.group);
  const ringGeometry=new THREE.RingGeometry(.014,.017,32),star=new THREE.Shape();star.moveTo(0,.004);star.lineTo(.001,.001);star.lineTo(.004,0);star.lineTo(.001,-.001);star.lineTo(0,-.004);star.lineTo(-.001,-.001);star.lineTo(-.004,0);star.lineTo(-.001,.001);star.closePath();const flareGeometry=new THREE.ShapeGeometry(star);flareGeometry.scale(2.6,2.6,1);
  const rays:THREE.Vector3[]=[];for(let i=0;i<8;i++){const a=i*Math.PI/4;for(const [r,bend]of [[.010,0],[.018,.08],[.018,.08],[.025,-.035]])rays.push(new THREE.Vector3(Math.cos(a+bend)*r,.002,Math.sin(a+bend)*r));}const boltGeometry=new THREE.BufferGeometry().setFromPoints(rays);
  const arrowGeometry=new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-.008,0,.008),new THREE.Vector3(0,0,-.012),new THREE.Vector3(0,0,-.012),new THREE.Vector3(.008,0,.008),new THREE.Vector3(-.008,0,.022),new THREE.Vector3(0,0,.002),new THREE.Vector3(0,0,.002),new THREE.Vector3(.008,0,.022)]);
  this.arrowGeometry=arrowGeometry;this.comboGeometry=arrowGeometry.clone();this.arrowGeometry.setDrawRange(0,4);this.comboGeometry.setDrawRange(0,8);
  for(let n=0;n<16;n++){const ring=new THREE.Mesh(ringGeometry,new THREE.MeshBasicMaterial({color:0xffdb75,transparent:true,opacity:0,side:THREE.DoubleSide,depthWrite:false})),flare=new THREE.Mesh(flareGeometry,ring.material.clone()),arrow=new THREE.LineSegments(arrowGeometry,new THREE.LineBasicMaterial({color:0x8cdcff,transparent:true,opacity:0,depthWrite:false}));ring.rotation.x=flare.rotation.x=-Math.PI/2;ring.visible=flare.visible=arrow.visible=false;const bolt=new THREE.LineSegments(boltGeometry,new THREE.LineBasicMaterial({color:0xe7fbff,transparent:true,opacity:0,depthWrite:false,toneMapped:false}));bolt.visible=false;this.group.add(ring,flare,arrow,bolt);this.pulses.push({ring,flare,arrow,bolt,born:-Infinity,duration:0,strength:0,id:'',kind:'impact'});}
  this.particleGeometry.setAttribute('position',new THREE.BufferAttribute(this.particlePositions,3));this.particleGeometry.setAttribute('color',new THREE.BufferAttribute(this.particleColors,3));this.points.frustumCulled=false;this.points.visible=false;this.group.add(this.points);
  for(let n=0;n<72;n++)this.particles.push({born:-Infinity,duration:0,origin:new THREE.Vector3(),velocity:new THREE.Vector3(),color:new THREE.Color()});
  for(const bumper of layout.bumpers){this.register(bumper.id,models.getObjectByName(`${bumper.id}:cap`),'cap',bumper.id as LampId);this.register(bumper.id,models.getObjectByName(`${bumper.id}:skirt`),'skirt',bumper.id as LampId);}
  for(const sling of layout.slings){this.register(sling.id,models.getObjectByName(`${sling.id}:plate`),'sling');this.register(sling.id,models.getObjectByName(`${sling.id}:active-face`),'glow');}
  for(const target of layout.targets)if(target.kind==='training')this.register(target.id,models.getObjectByName(target.id),'glow',target.id as LampId);
  this.register('capture',models.getObjectByName('pokeball-capture'),'toy');this.register('meowth',models.getObjectByName('meowth-sculpture'),'toy');this.register('celebration',models.getObjectByName('pikachu-sculpture'),'toy');
 }
 register(id:string,object:THREE.Object3D|undefined,kind:Hardware['kind'],lampId?:LampId){
  if(!object)return;const item:Hardware={object,kind,lampId,restY:object.position.y,restScale:object.scale.clone(),restRotation:object.rotation.clone(),born:-Infinity,duration:.2,strength:0,staticLevel:0,restIntensity:0};
  if(object instanceof THREE.Mesh&&object.material instanceof THREE.MeshStandardMaterial){item.original=object.material;item.material=object.material.clone();object.material=item.material;item.restEmission=item.material.emissive.clone();item.restIntensity=item.restEmission.getHex()===0?0:item.material.emissiveIntensity;}
  const items=this.hardware.get(id)??[];items.push(item);this.hardware.set(id,items);
 }
 private animate(id:string,time:number,strength:number,duration=.2){for(const item of this.hardware.get(id)??[]){item.born=time;item.strength=strength;item.duration=duration;}}
 private pulse(id:string,position:Vec,time:number,strength:number,color:number,kind:Pulse['kind'],direction?:Vec,duration?:number){
  const pulse=this.pulses[this.cursor++%this.pulses.length];pulse.born=time;pulse.duration=duration??(kind==='combo'?.85:kind==='route'?.55:kind==='target'?.5:.24);pulse.strength=strength;pulse.id=id;pulse.kind=kind;
  pulse.ring.position.set(position.x,position.y+.0015,position.z);pulse.ring.material.color.setHex(color);pulse.flare.position.copy(pulse.ring.position);pulse.flare.material.color.setHex(color);pulse.arrow.position.copy(pulse.ring.position);pulse.bolt.position.copy(pulse.ring.position);pulse.bolt.material.color.setHex(color);(pulse.arrow.material as THREE.LineBasicMaterial).color.setHex(color);pulse.arrow.rotation.y=direction?Math.atan2(-direction.x,-direction.z):0;
  pulse.arrow.geometry=kind==='combo'?this.comboGeometry:this.arrowGeometry;pulse.ring.visible=pulse.flare.visible=true;pulse.arrow.visible=kind==='route'||kind==='combo';
 }
 impact(event:TableImpact,time=event.time){
  if(this.disposed||!finite(event.position)||!Number.isFinite(time)||!Number.isFinite(event.strength)||event.strength<.12)return;
  const key=`impact:${event.id}`,last=this.recent.get(key)??-Infinity;if(time-last<.07)return;this.remember(key,time);
  const strength=Math.min(1,event.strength/(event.strength+2));this.pulse(event.id,event.position,time,strength,colorOf(event.material),'impact');this.animate(event.id,time,strength,event.id==='capture'?.4:.2);
  if(event.material==='bumper'||event.material==='rubber'||event.material==='target')this.emit(event.position,time,colorOf(event.material),4);
 }
 private emit(position:Vec,time:number,color:number,count:number){for(let n=0;n<count;n++){const particle=this.particles[this.particleCursor++%this.particles.length],angle=n*Math.PI*2/count;particle.born=time;particle.duration=.32;particle.origin.set(position.x,position.y+.003,position.z);particle.velocity.set(Math.cos(angle)*.04,.025,Math.sin(angle)*.04);particle.color.setHex(color);}}
 private remember(key:string,time:number){if(this.recent.size>=128)this.recent.delete(this.recent.keys().next().value!);this.recent.set(key,time);}
 shot(payload:TableShotFeedback,time:number):boolean {
  if(this.disposed||!Number.isFinite(time)||!Number.isFinite(payload.revision)||payload.revision<0||payload.revision<=(this.revisions.get(payload.chapter)??-1))return false;
  const event=payload.shot,target=this.layout.targets.find(t=>t.id===event.id&&t.kind===event.kind),gate=this.layout.gates.find(g=>g.route===event.id&&g.stage==='exit');
  if(event.kind==='route'?!gate:event.kind==='bumper'?!this.layout.bumpers.some(b=>b.id===event.id):!target)return false;
  this.revisions.set(payload.chapter,payload.revision);
  if(event.kind==='route')this.motion.route(event.id,time,payload.combo);
  if(event.kind==='route'&&gate)this.pulse(event.id,gate.pos,time,.75,payload.combo>1?0xffdd77:0x70cfff,payload.combo>1?'combo':'route',gate.direction);
  else if(target){this.pulse(target.id,{...target.pos,y:target.pos.y+.007,z:target.pos.z+.024},time,.7,event.kind==='capture'?0xf7db6f:0x8ddda9,'target');this.animate(event.id,time,.55,.45);}
  for(const milestone of payload.milestones){
   if(milestone.kind==='discovery-complete'){for(const bumper of this.layout.bumpers)this.pulse(bumper.id,{...bumper,y:.002},time,.65,0x8ce6ac,'target',undefined,.7);}
   if(milestone.kind==='capture-progress'&&target){this.animate('capture',time,.9,1.05);this.pulse('capture-progress',{...target.pos,z:target.pos.z+.025},time,.85,0xffe18a,'target',undefined,.95);this.emit({...target.pos,z:target.pos.z+.025},time,0xffd773,8);}
   if(milestone.kind==='multiball-qualified'){this.animate('meowth',time,.45,.95);for(const bank of this.layout.banks)this.pulse(bank.id,{...bank.center,y:.002,z:bank.center.z+.02},time,.65,0xc5a4ff,'target',undefined,.75);}
   if(milestone.kind==='multiball-started'){this.animate('meowth',time,.9,1.3);for(const bank of this.layout.banks){this.pulse(bank.id,{...bank.center,y:.002,z:bank.center.z+.02},time,.85,0xffa557,'combo',undefined,1.05);this.emit({...bank.center,y:.02,z:bank.center.z+.02},time,0xffbf66,6);}}
   if(milestone.kind==='chapter-complete'){this.animate('celebration',time,.8,1.25);for(const bumper of this.layout.bumpers){this.pulse(bumper.id,{...bumper,y:.002},time,.7,0xffd773,'target',undefined,1.1);this.emit({...bumper,y:.004},time,0xffd773,6);}}
  }
  return true;
 }
 update(time:number,reducedMotion:boolean,visual?:TableVisualState){
  if(this.disposed)return;this.motion.update(time,reducedMotion);
  for(const pulse of this.pulses){const age=time-pulse.born,live=age>=0&&age<pulse.duration;pulse.ring.visible=pulse.flare.visible=live;pulse.bolt.visible=live&&!reducedMotion&&age<Math.min(.2,pulse.duration);pulse.arrow.visible=live&&(pulse.kind==='route'||pulse.kind==='combo');if(!live)continue;
   const progress=age/pulse.duration,scale=reducedMotion?1:1+progress*.85;pulse.ring.scale.set(scale,scale,scale);pulse.flare.scale.setScalar(reducedMotion?1:1+Math.sin(progress*Math.PI)*.4);pulse.ring.material.opacity=reducedMotion?.16:(1-progress)*(.42+.23*pulse.strength);pulse.flare.material.opacity=reducedMotion?.22:(1-progress)*(.72+.23*pulse.strength);(pulse.arrow.material as THREE.LineBasicMaterial).opacity=reducedMotion?.36:(1-progress)*.9;pulse.bolt.material.opacity=Math.max(0,1-age/.2)*.9;pulse.bolt.scale.setScalar(1+progress*.3);
  }
  let any=false;for(let i=0;i<this.particles.length;i++){const p=this.particles[i],age=time-p.born,active=!reducedMotion&&age>=0&&age<p.duration,offset=i*3;if(active){any=true;const fade=1-age/p.duration;this.particlePositions.set([p.origin.x+p.velocity.x*age,p.origin.y+p.velocity.y*age-.06*age*age,p.origin.z+p.velocity.z*age],offset);this.particleColors.set([p.color.r*fade,p.color.g*fade,p.color.b*fade],offset);}else{this.particlePositions.set([0,-2,0],offset);this.particleColors.set([0,0,0],offset);}}
  this.points.visible=any;this.particleGeometry.attributes.position.needsUpdate=true;this.particleGeometry.attributes.color.needsUpdate=true;
  for(const items of this.hardware.values())for(const item of items){const age=time-item.born,live=age>=0&&age<item.duration,kick=live?Math.sin(age/item.duration*Math.PI)*item.strength:0,motion=reducedMotion?0:kick;item.object.position.y=item.restY+(item.kind==='cap'?.003:item.kind==='sling'?.0015:item.kind==='toy'?.004:0)*motion;item.object.scale.copy(item.restScale);item.object.rotation.copy(item.restRotation);
   if(item.kind==='skirt'){item.object.scale.x*=1+.065*motion;item.object.scale.z*=1+.065*motion;}
   if(item.kind==='toy')item.object.rotation.z+=motion*.035;
   if(item.material){item.staticLevel=item.lampId&&visual?visual.lamps[item.lampId].level:item.staticLevel;item.material.emissive.copy(item.restEmission!);if(item.staticLevel>0||kick>0)item.material.emissive.lerp(item.material.color,.7);item.material.emissiveIntensity=item.restIntensity+item.staticLevel*.23+(reducedMotion?(live?.08:0):kick*.45);}
  }
 }
 clear(resetGuidance=false){this.motion.clear();this.recent.clear();this.revisions.clear();this.cursor=this.particleCursor=0;for(const p of this.pulses){p.born=-Infinity;p.ring.visible=p.flare.visible=p.arrow.visible=p.bolt.visible=false;}for(const p of this.particles)p.born=-Infinity;this.points.visible=false;for(const items of this.hardware.values())for(const item of items){item.born=-Infinity;if(resetGuidance)item.staticLevel=0;item.object.position.y=item.restY;item.object.scale.copy(item.restScale);item.object.rotation.copy(item.restRotation);if(item.material){item.material.emissive.copy(item.restEmission!);if(item.staticLevel>0)item.material.emissive.lerp(item.material.color,.7);item.material.emissiveIntensity=item.restIntensity+item.staticLevel*.23;}}}
 dispose(){if(this.disposed)return;this.clear();this.motion.dispose();this.disposed=true;this.group.removeFromParent();const geometry=new Set<THREE.BufferGeometry>([this.arrowGeometry,this.comboGeometry]);for(const pulse of this.pulses){geometry.add(pulse.ring.geometry);geometry.add(pulse.flare.geometry);geometry.add(pulse.bolt.geometry);pulse.bolt.material.dispose();pulse.ring.material.dispose();pulse.flare.material.dispose();(pulse.arrow.material as THREE.Material).dispose();}geometry.forEach(g=>g.dispose());this.particleGeometry.dispose();this.particleMaterial.dispose();for(const items of this.hardware.values())for(const item of items){if(item.original&&item.object instanceof THREE.Mesh){item.object.material=item.original;item.material!.dispose();}}this.group.clear();this.hardware.clear();this.recent.clear();this.revisions.clear();}
}
