import * as THREE from 'three';
import type {TableGeometry} from './geometry';
import type {LampId,TableVisualState} from './tablePresentation';
import type {Vec} from './types';
export type InsertRegistration={id:LampId;position:Vec;shape:'star'|'rectangle'|'arrow'|'circle'|'halo';width:number;height:number;color:number;yaw:number;source:'photo-flat'|'geometry-target'|'geometry-bumper'};
// Registered against the existing 1136×2134 official plan. The Costco front photograph
// confirms local appearance only; its perspective pixels are never used as planar UVs.
export function registerTableInserts(layout:TableGeometry):InsertRegistration[]{
 const registrations:InsertRegistration[]=[],p=layout.point;
 const photo=(id:LampId,u:number,v:number,shape:InsertRegistration['shape'],width:number,height:number,color:number,yaw=0)=>registrations.push({id,position:p(u,v,.0015),shape,width,height,color,yaw,source:'photo-flat'});
 // The physical hit planes sit behind the printed stars. In this calibrated model,
 // the front apron of each bank also extends outboard by 20 mm: keeping the old
 // 14 mm normal-only offset put four lamps under the sculpture/return rail.
 for(const id of ['battle-B','battle-A','battle-T1','battle-T2','battle-L','battle-E'] as const){
  const target=layout.targets.find(t=>t.id===id);if(!target)continue;
  const normal=id==='battle-E'?.048:.038;
  const outboard=target.boardId==='battle-BAT'?-.020:.020;
  registrations.push({id,position:{x:target.pos.x+Math.sin(target.yaw)*normal+Math.cos(target.yaw)*outboard,y:.0015,z:target.pos.z+Math.cos(target.yaw)*normal-Math.sin(target.yaw)*outboard},shape:'star',width:.018,height:.018,color:0xff5720,yaw:target.yaw,source:'geometry-target'});
 }
 photo('training-1',.278,.499,'rectangle',.029,.012,0xffac25,.45);photo('training-2',.266,.522,'rectangle',.029,.012,0xffac25,.45);photo('training-3',.254,.545,'rectangle',.029,.012,0xffac25,.45);
 photo('route-left-orbit',.218,.371,'arrow',.022,.048,0x38f477,.3);photo('route-left-ramp',.331,.390,'arrow',.022,.050,0x25bdff,.25);photo('route-right-ramp',.682,.369,'arrow',.022,.050,0xffdc32,-.28);photo('route-right-orbit',.718,.519,'arrow',.023,.046,0xff9d26,-.6);
 photo('combo-left-orbit',.253,.432,'circle',.015,.015,0x7feb95);photo('combo-left-ramp',.379,.478,'circle',.015,.015,0x7aceff);photo('combo-right-ramp',.625,.455,'circle',.015,.015,0xffe074);photo('combo-right-orbit',.747,.417,'circle',.015,.015,0xffb361);
 photo('progress-discover',.635,.574,'circle',.014,.014,0x95ed76);photo('progress-catch',.615,.594,'circle',.014,.014,0xffd779);photo('progress-train',.595,.614,'circle',.014,.014,0x6fcbf5);photo('progress-battle',.575,.635,'circle',.014,.014,0xff9e5b);
 // Bumper inserts are on the actual cap, not below its opaque skirt. The Meowth
 // helper is the collar of the shared base; neither creates a contact surface.
 for(const bumper of layout.bumpers)registrations.push({id:bumper.id as LampId,position:{x:bumper.x,y:bumper.y+layout.bumperShape.height+.0005,z:bumper.z},shape:'halo',width:layout.bumperShape.radius*2.1,height:layout.bumperShape.radius*2.1,color:bumper.id==='bumper-0'?0x6dff9e:0x78dcff,yaw:0,source:'geometry-bumper'});
 for(const id of ['capture','meowth'] as const){const target=layout.targets.find(t=>t.id===id),base=layout.solids.find(s=>s.targetId===id);if(target)registrations.push({id,position:{x:target.pos.x,y:base?base.pos.y+base.height+.0005:target.pos.y+.002,z:target.pos.z+(base?0:.025)},shape:'halo',width:id==='capture'?.043:.049,height:id==='capture'?.043:.049,color:id==='capture'?0xffda6e:0xb9a0ff,yaw:0,source:'geometry-target'});}
 return registrations;
}
function insertShape(type:InsertRegistration['shape']):THREE.BufferGeometry{
 if(type==='circle')return new THREE.CircleGeometry(.5,24);
 if(type==='halo')return new THREE.RingGeometry(.38,.5,32);
 const shape=new THREE.Shape();
 if(type==='star'){for(let i=0;i<16;i++){const angle=Math.PI/2+i*Math.PI/8,r=i%2?.24:.5,x=Math.cos(angle)*r,y=Math.sin(angle)*r;if(!i)shape.moveTo(x,y);else shape.lineTo(x,y);}shape.closePath();}
 if(type==='rectangle'){shape.moveTo(-.5,-.5);shape.lineTo(.5,-.5);shape.lineTo(.5,.5);shape.lineTo(-.5,.5);shape.closePath();}
 if(type==='arrow'){shape.moveTo(0,.5);shape.lineTo(.5,-.35);shape.lineTo(.32,-.5);shape.lineTo(-.32,-.5);shape.lineTo(-.5,-.35);shape.closePath();}
 return new THREE.ShapeGeometry(shape);
}
function filamentShape(type:InsertRegistration['shape']):THREE.BufferGeometry {
 if(type!=='rectangle'&&type!=='arrow')return insertShape(type);
 const shapes:THREE.Shape[]=[];
 for(let i=0;i<3;i++){
  const y=(i-1)*.19,shape=new THREE.Shape();
  if(type==='rectangle'){shape.moveTo(-.35,y-.025);shape.lineTo(.35,y-.025);shape.lineTo(.35,y+.025);shape.lineTo(-.35,y+.025);}
  else{shape.moveTo(-.22,y-.065);shape.lineTo(0,y+.065);shape.lineTo(.22,y-.065);shape.lineTo(.22,y-.015);shape.lineTo(0,y+.115);shape.lineTo(-.22,y-.015);}
  shape.closePath();shapes.push(shape);
 }
 return new THREE.ShapeGeometry(shapes);
}
type LampMesh={registration:InsertRegistration;root:THREE.Group;color:THREE.Color;backing:THREE.Mesh<THREE.BufferGeometry,THREE.MeshBasicMaterial>;face:THREE.Mesh<THREE.BufferGeometry,THREE.MeshBasicMaterial>;glow:THREE.Mesh<THREE.BufferGeometry,THREE.MeshBasicMaterial>;accent:THREE.Mesh<THREE.BufferGeometry,THREE.MeshBasicMaterial>;hit:number};
/** Opaque diffusers retain their own contrast against the busy printed playfield.
 * Only the restrained outer spill is transparent. All layers keep depth testing,
 * so balls, sculptures and tracks occlude inserts normally. */
export class TableInserts {
 readonly group=new THREE.Group();readonly lamps=new Map<LampId,LampMesh>();private disposed=false;
 private readonly warm=new THREE.Color(0xfff3ca);private readonly dark=new THREE.Color(0x21150f);
 constructor(layout:TableGeometry){
  this.group.name='registered-playfield-inserts';
  for(const registration of registerTableInserts(layout)){
   const root=new THREE.Group();root.name='lamp:'+registration.id;root.position.copy(registration.position);root.rotation.y=registration.yaw;
   const geometry=insertShape(registration.shape),material=new THREE.MeshBasicMaterial({color:0x21150f,side:THREE.DoubleSide,toneMapped:false});
   const backing=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({color:0x0b1118,side:THREE.DoubleSide,toneMapped:false}));
   const face=new THREE.Mesh(geometry,material);
   const glow=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({color:registration.color,transparent:true,opacity:0,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,toneMapped:false}));
   const accent=new THREE.Mesh(filamentShape(registration.shape),new THREE.MeshBasicMaterial({color:0xfff3ca,transparent:true,opacity:0,depthWrite:false,side:THREE.DoubleSide,toneMapped:false}));
   backing.rotation.x=face.rotation.x=glow.rotation.x=accent.rotation.x=-Math.PI/2;
   face.scale.set(registration.width,registration.height,1);backing.scale.set(registration.width*1.14,registration.height*1.14,1);backing.position.y=-.00025;
   glow.scale.set(registration.width*1.32,registration.height*1.32,1);glow.position.y=-.0001;
   const filament=registration.shape==='rectangle'||registration.shape==='arrow';accent.scale.set(registration.width*(filament?1:.38),registration.height*(filament?1:.38),1);accent.position.y=.00025;
   root.add(backing,face,glow,accent);this.group.add(root);this.lamps.set(registration.id,{registration,root,color:new THREE.Color(registration.color),backing,face,glow,accent,hit:-Infinity});
  }
 }
 hit(ids:readonly LampId[],time:number){if(this.disposed)return;for(const id of ids){const lamp=this.lamps.get(id);if(lamp)lamp.hit=time;}}
 update(state:TableVisualState,time:number,reducedMotion:boolean){
  if(this.disposed)return;
  for(const [id,lamp]of this.lamps){
   const status=state.lamps[id],level=THREE.MathUtils.clamp(status.level,0,1),age=time-lamp.hit;
   const pulse=!reducedMotion&&age>=0&&age<.58?Math.exp(-age*6):0;
   const breath=!reducedMotion&&status.mode==='active'?.96+.04*Math.sin(time*2.4):1;
   // A completed insert stays solid and readable even with animation disabled.
   const brightness=level===0?0:status.mode==='available'?.23:status.mode==='completed'?.82:Math.min(1,level*1.25)*breath;
   lamp.face.material.color.copy(this.dark).lerp(lamp.color,brightness).lerp(this.warm,pulse*.55);
   lamp.glow.material.opacity=brightness*.16+pulse*.12;
   lamp.accent.visible=level>.3||pulse>.015;lamp.accent.material.opacity=lamp.accent.visible?Math.min(.92,brightness*.78+pulse*.5):0;
   const flow=!reducedMotion&&lamp.registration.shape==='arrow'&&status.mode==='active';
   lamp.accent.position.z=flow?lamp.registration.height*(.05-(time*.4%1)*.1):0;
  }
 }
 clear(){for(const lamp of this.lamps.values())lamp.hit=-Infinity;}
 dispose(){if(this.disposed)return;this.disposed=true;this.group.removeFromParent();for(const lamp of this.lamps.values()){lamp.face.geometry.dispose();lamp.accent.geometry.dispose();lamp.backing.material.dispose();lamp.face.material.dispose();lamp.glow.material.dispose();lamp.accent.material.dispose();}this.group.clear();this.lamps.clear();}
}
