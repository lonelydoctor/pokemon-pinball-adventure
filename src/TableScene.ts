import {assetUrl} from './runtimeAssets';
import * as THREE from 'three';
import type { PinballPhysics } from './physics';
import { table } from './theme';
import { buildTableModels } from './TableModels';
import { addOriginalPrintRegions } from './PlayfieldPrint';
import {TableFeedback} from './TableFeedback';
import {createPokeBall,disposePokeBall} from './PokeBall';
import {createTableEnvironment} from './TableEnvironment';
import {TableInserts} from './TableInserts';
import {PresentationClock} from './PresentationClock';
import {deriveTableVisualState,type TableShotFeedback,type TableFrameInput,type LampId,type ShotAward} from './tablePresentation';
import type { GameState,TableImpact,ChapterId } from './types';

export class TableScene {
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  private environment:THREE.WebGLRenderTarget;
  camera = new THREE.PerspectiveCamera(37,1,.01,10);
  ballMeshes=new Map<number,THREE.Mesh>();
  shooterGateMesh=new THREE.Group();
  flipperMeshes: THREE.Group[]=[];
  private flipperBindings:{body:PinballPhysics['flippers'][number];mesh:THREE.Group}[]=[];
  inserts:TableInserts;
  readonly presentationClock=new PresentationClock();
  private notice:{award:ShotAward;revision:number;born:number}|null=null;
  get feedbackCue(){const n=this.notice;if(!n)return null;const age=this.presentationClock.time-n.born;return age>=0&&age<(n.award.tier==='hit'?1.05:n.award.tier==='combo'?1.35:1.8)?{...n.award,revision:n.revision}:null;}
  private lastChapter:ChapterId|null=null;private lastPhase:GameState['phase']|null=null;private enabledEffects=true;
  get effectsEnabled(){return this.enabledEffects;}
  set effectsEnabled(value:boolean){if(this.enabledEffects===value)return;this.enabledEffects=value;this.notice=null;this.feedback.clear(!value);this.inserts.clear();this.feedback.group.visible=this.inserts.group.visible=value;}
  observer:ResizeObserver;
  feedback:TableFeedback;
  reducedMotion=false;
  disposed=false;
  debug=false; debugLines:THREE.LineSegments|null=null;
  constructor(public container:HTMLElement, public physics:PinballPhysics) {
    this.renderer=new THREE.WebGLRenderer({antialias:true,alpha:true,powerPreference:'high-performance'});
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio,2));
    this.renderer.setClearColor(0x061724,0);this.renderer.outputColorSpace=THREE.SRGBColorSpace;
    this.environment=createTableEnvironment(this.renderer);this.scene.environment=this.environment.texture;this.scene.environmentIntensity=.3;
    this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=THREE.PCFShadowMap;
    this.renderer.domElement.setAttribute('aria-label','宝可梦实体球台：左右方向键或 Z 和斜杠控制挡板，按住空格后松开手动发球，X、句点和上方向键分别向左、右、上轻推');
    this.renderer.domElement.setAttribute('role','img');container.appendChild(this.renderer.domElement);
    this.camera.position.set(0,1.15,1.05);this.camera.lookAt(0,.012,.05);
    this.scene.add(new THREE.HemisphereLight(0xdcefff,0x25383e,1.55));
    const light=new THREE.DirectionalLight(0xfff4d0,2.35);light.position.set(-.45,1.2,-.25);light.castShadow=true;
    light.shadow.mapSize.set(1024,1024);light.shadow.camera.left=-.5;light.shadow.camera.right=.5;light.shadow.camera.top=.7;light.shadow.camera.bottom=-.7;light.shadow.normalBias=.002;this.scene.add(light);
    const tex=new THREE.TextureLoader().load(assetUrl('/assets/playfield-print-reconstruction.png'));tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=this.renderer.capabilities.getMaxAnisotropy();
    // The image tool returned the flat artwork without the source photograph's outer rim.
    // UV registration restores that rim before overlaying preserved official print regions.
    tex.repeat.set(1/.92,1/.925);tex.offset.set(-.04/.92,-.05/.925);tex.wrapS=tex.wrapT=THREE.ClampToEdgeWrapping;
    const board=new THREE.Mesh(new THREE.PlaneGeometry(table.width,table.length),new THREE.MeshStandardMaterial({map:tex,roughness:.7,metalness:0}));board.rotation.x=-Math.PI/2;board.position.y=-.0007;this.scene.add(board);
    board.receiveShadow=true;
    addOriginalPrintRegions(this.scene,this.physics.layout,this.renderer.capabilities.getMaxAnisotropy());
    const models=buildTableModels(this.physics.layout);this.scene.add(models);this.feedback=new TableFeedback(this.physics.layout,models);this.scene.add(this.feedback.group);this.inserts=new TableInserts(this.physics.layout);this.scene.add(this.inserts.group);
    const flipperLength=this.physics.layout.flipperLength;
    const gate=this.physics.layout.shooter.gate;
    const leaf=new THREE.Mesh(new THREE.BoxGeometry(gate.width,gate.height,gate.thickness),new THREE.MeshPhysicalMaterial({color:0xcceaff,transparent:true,opacity:.25,roughness:.16,metalness:.2,depthWrite:false}));leaf.position.y=-gate.height/2;this.shooterGateMesh.add(leaf);
    const gateBar=new THREE.Mesh(new THREE.CylinderGeometry(.0018,.0018,gate.width,12),new THREE.MeshStandardMaterial({color:0xb9cbd4,metalness:.85,roughness:.22}));gateBar.rotation.z=Math.PI/2;this.shooterGateMesh.add(gateBar);this.shooterGateMesh.position.set(gate.pos.x,gate.pos.y,gate.pos.z);this.scene.add(this.shooterGateMesh);
    const rubber=new THREE.MeshStandardMaterial({color:0xffd437,roughness:.58,metalness:.02});
    const black=new THREE.MeshStandardMaterial({color:0x171d23,roughness:.46,metalness:.12});
    this.physics.flippers.forEach(body=>{
      const id=this.physics.tags.get(body.collider(0).handle)?.id;if(id!=='flipper-left'&&id!=='flipper-right')throw new Error('Flipper rendering requires a stable collider identity');
      const group=new THREE.Group(),dir=id==='flipper-left'?1:-1;group.name=id;
      const bat=new THREE.Mesh(new THREE.CapsuleGeometry(.009,flipperLength-.018,6,12),black);bat.rotation.z=Math.PI/2;bat.position.x=dir*(flipperLength-.018)/2;bat.castShadow=true;
      const top=new THREE.Mesh(new THREE.CapsuleGeometry(.0063,flipperLength-.020,6,12),rubber);top.scale.z=.72;top.rotation.z=Math.PI/2;top.position.set(dir*(flipperLength-.018)/2,.004,0);top.castShadow=true;top.name=id+':rubber';this.feedback.register(id,top,'glow');
      group.add(bat,top);this.scene.add(group);this.flipperMeshes.push(group);this.flipperBindings.push({body,mesh:group});
    });
    this.observer=new ResizeObserver(()=>this.resize());this.observer.observe(container);this.resize();
  }
  impact(event:TableImpact){if(!this.disposed&&this.effectsEnabled)this.feedback.impact(event,this.presentationClock.time);}
  shotFeedback(payload:TableShotFeedback){
    if(this.disposed||!this.effectsEnabled||!this.feedback.shot(payload,this.presentationClock.time))return;
    if(payload.award)this.notice={award:payload.award,revision:payload.revision,born:this.presentationClock.time};
    const ids=new Set<LampId>();
    const event=payload.shot;
    if(event.kind==='route'){ids.add(`route-${event.id}` as LampId);if(payload.combo>1)ids.add(`combo-${event.id}` as LampId);}
    else ids.add(event.id as LampId);
    for(const milestone of payload.milestones){
      if(milestone.kind==='discovery-complete'){ids.add('progress-discover');ids.add('capture');}
      if(milestone.kind==='training-complete')ids.add('progress-train');
      if(milestone.kind==='capture-progress'){ids.add('capture');ids.add('progress-catch');}
      if(milestone.kind==='multiball-qualified'||milestone.kind==='multiball-started'){ids.add('meowth');ids.add('progress-battle');}
    }
    this.inserts.hit([...ids],this.presentationClock.time);
    for(const milestone of payload.milestones){
      const sequence:LampId[]=milestone.kind==='chapter-complete'?['progress-discover','progress-train','progress-battle','progress-catch','capture']:
        milestone.kind==='multiball-started'?['route-left-orbit','route-left-ramp','route-right-ramp','route-right-orbit','meowth']:
        milestone.kind==='multiball-qualified'?['battle-B','battle-A','battle-T1','battle-T2','battle-L','battle-E','meowth']:
        milestone.kind==='training-complete'?['training-1','training-2','training-3','route-left-ramp','route-right-ramp']:
        milestone.kind==='discovery-complete'?['progress-discover','progress-catch','capture']:[];
      sequence.forEach((id,index)=>this.inserts.hit([id],this.presentationClock.time+index*.095));
    }
  }
  clearFeedback(){this.notice=null;this.feedback.clear();this.inserts.clear();}
  resize(){const w=this.container.clientWidth,h=this.container.clientHeight;if(!w||!h)return;this.renderer.setSize(w,h);const aspect=w/h;this.camera.aspect=aspect;this.camera.fov=2*Math.atan(Math.tan(37*Math.PI/360)*Math.max(1,.72/aspect))*180/Math.PI;this.camera.updateProjectionMatrix();}
  render(state:GameState,context:TableFrameInput) {
    if(this.disposed)return;
    if(this.lastChapter!==null&&this.lastChapter!==state.chapter||this.lastPhase!==null&&state.phase==='ready'&&this.lastPhase!=='ready')this.clearFeedback();
    this.lastChapter=state.chapter;this.lastPhase=state.phase;
    const time=this.presentationClock.advance(context.delta,context.suspended),visual=deriveTableVisualState(state);
    if(this.effectsEnabled){this.feedback.motion.balls(this.physics.balls.map(b=>({id:b.body.handle,position:b.body.translation()})),time,this.reducedMotion,context.suspended||state.phase!=='playing');this.feedback.update(time,this.reducedMotion,visual);this.inserts.update(visual,time,this.reducedMotion);}
    const live=new Set(this.physics.balls.map(b=>b.body.handle));
    for(const [id,mesh] of this.ballMeshes)if(!live.has(id)){this.scene.remove(mesh);disposePokeBall(mesh);this.ballMeshes.delete(id);}
    for(const ball of this.physics.balls){let mesh=this.ballMeshes.get(ball.body.handle);if(!mesh){mesh=createPokeBall(table.ballRadius);this.scene.add(mesh);this.ballMeshes.set(ball.body.handle,mesh);}mesh.position.copy(ball.body.translation());mesh.quaternion.copy(ball.body.rotation());}
    if(this.physics.shooterGateBody){this.shooterGateMesh.position.copy(this.physics.shooterGateBody.translation());this.shooterGateMesh.quaternion.copy(this.physics.shooterGateBody.rotation());}
    this.flipperBindings.forEach(({mesh,body})=>{mesh.position.copy(body.translation());mesh.quaternion.copy(body.rotation());});
    if(this.debug){
      const {vertices,colors}=this.physics.world.debugRender();
      if(!this.debugLines){this.debugLines=new THREE.LineSegments(new THREE.BufferGeometry(),new THREE.LineBasicMaterial({vertexColors:true,transparent:true,opacity:.65,depthTest:false}));this.scene.add(this.debugLines);}
      this.debugLines.geometry.setAttribute('position',new THREE.BufferAttribute(vertices,3));this.debugLines.geometry.setAttribute('color',new THREE.BufferAttribute(colors,4));this.debugLines.visible=true;
    }else if(this.debugLines)this.debugLines.visible=false;
    this.renderer.render(this.scene,this.camera);
  }
  dispose(){if(this.disposed)return;this.disposed=true;this.feedback.dispose();this.inserts.dispose();this.environment.dispose();this.scene.environment=null;this.observer.disconnect();this.scene.traverse(o=>{if(o instanceof THREE.Mesh||o instanceof THREE.LineSegments){o.geometry.dispose();const materials=Array.isArray(o.material)?o.material:[o.material];materials.forEach(m=>{if('map' in m)(m.map as THREE.Texture|null)?.dispose();m.dispose();});}});this.renderer.dispose();this.renderer.domElement.remove();}
}
