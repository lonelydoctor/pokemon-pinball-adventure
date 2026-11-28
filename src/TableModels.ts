import * as THREE from 'three';
import { trackEdges, type TableGeometry, type Track, type Solid } from './geometry';
import type { Vec } from './types';
import {buildPikachuModel} from './PikachuModel';

// Newly shared contact posts are visible cylinders with the exact collision envelope.
export function buildContactPosts(solids:Solid[]):THREE.Group {
 const root=new THREE.Group();root.name='shared-contact-posts';
 for(const solid of solids.filter(s=>s.kind==='post'&&!s.attach)){
  const group=new THREE.Group();group.name=solid.id;group.position.set(solid.pos.x,solid.pos.y,solid.pos.z);
  const body=new THREE.Mesh(new THREE.CylinderGeometry(solid.radius,solid.radius,solid.height,24),new THREE.MeshStandardMaterial({color:solid.physical?.material==='rubber'?0xc5333c:0xb9cbd4,roughness:solid.physical?.material==='rubber'?.62:.24,metalness:solid.physical?.material==='rubber'?.02:.8}));body.name=solid.id+':contact-cylinder';body.position.y=solid.height/2;body.castShadow=body.receiveShadow=true;group.add(body);
  const collar=new THREE.Mesh(new THREE.TorusGeometry(solid.radius*.8,solid.radius*.2,8,24),new THREE.MeshStandardMaterial({color:0x272430,roughness:.7}));collar.rotation.x=-Math.PI/2;collar.position.y=solid.height*.45;group.add(collar);
  const cap=new THREE.Mesh(new THREE.CylinderGeometry(solid.radius*.68,solid.radius*.68,solid.height*.055,16),new THREE.MeshStandardMaterial({color:0xb9cbd4,metalness:.85,roughness:.24}));cap.position.y=solid.height*.9725;group.add(cap);root.add(group);
 }
 return root;
}

// Procedural sculptures and hardware based on the official Home Edition photographs.
// They are editable models, not captured images; dimensions remain calibrated estimates.
export function buildTableModels(layout:TableGeometry):THREE.Group {
  const root=new THREE.Group();root.name='home-edition-hardware';
  const material=(color:number,roughness=.4,metalness=0)=>new THREE.MeshStandardMaterial({color,roughness,metalness});
  const chrome=material(0xb9cbd4,.22,.85),black=material(0x10151b,.36,.2),red=material(0xb80c22,.42),white=material(0xf0eee7,.38),yellow=material(0xffcd14,.35),cream=material(0xffedb5,.42);
  const clear=new THREE.MeshPhysicalMaterial({color:0xcceaff,roughness:.12,metalness:0,transparent:true,opacity:.2,depthWrite:false,side:THREE.DoubleSide});
  // Acrylic bridge decks must still cover a ball passing below them. A separate
  // lighter guard keeps the lower playfield and the channel visible through it.
  const clearDeck=new THREE.MeshPhysicalMaterial({color:0xc9efff,roughness:.16,metalness:0,transparent:true,opacity:.36,depthWrite:true,side:THREE.DoubleSide});
  const clearGuard=new THREE.MeshPhysicalMaterial({color:0xd8f4ff,roughness:.12,metalness:0,transparent:true,opacity:.28,depthWrite:false,side:THREE.DoubleSide});
  const add=(g:THREE.BufferGeometry,m:THREE.Material|THREE.Material[],p:Vec,parent:THREE.Object3D=root)=>{const mesh=new THREE.Mesh(g,m);mesh.position.set(p.x,p.y,p.z);mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh;};
  const box=(x:number,y:number,z:number,p:Vec,m:THREE.Material,parent:THREE.Object3D=root)=>add(new THREE.BoxGeometry(x,y,z),m,p,parent);
  const sphere=(r:number,p:Vec,m:THREE.Material,scale:Vec={x:1,y:1,z:1},parent:THREE.Object3D=root)=>{const o=add(new THREE.SphereGeometry(r,32,20),m,p,parent);o.scale.set(scale.x,scale.y,scale.z);return o;};
  const cyl=(r:number,h:number,p:Vec,m:THREE.Material,parent:THREE.Object3D=root)=>add(new THREE.CylinderGeometry(r,r,h,24),m,p,parent);
  const line=(a:Vec,b:Vec,r:number,m:THREE.Material,parent:THREE.Object3D=root)=>{const delta=new THREE.Vector3(b.x-a.x,b.y-a.y,b.z-a.z);const o=add(new THREE.CylinderGeometry(r,r,delta.length(),12),m,{x:(a.x+b.x)/2,y:(a.y+b.y)/2,z:(a.z+b.z)/2},parent);o.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize());return o;};
  const screw=(p:Vec)=>{cyl(.0037,.0028,p,chrome);box(.004,.0005,.0007,{...p,y:p.y+.0015},black);};
  const tube=(points:THREE.Vector3[],r:number,m:THREE.Material)=>add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points,false,'centripetal'),Math.max(32,points.length*2),r,8,false),m,{x:0,y:0,z:0});
  const ribbon=(track:Track,wall=false)=>{const edges=trackEdges(track),vertices:number[]=[],uv:number[]=[],indices:number[]=[];edges.forEach((e,i)=>{const endpoints=wall?[e.left,e.left.clone().add(new THREE.Vector3(0,track.wallHeight??.03,0))]:[e.left,e.right];endpoints.forEach((p,j)=>{vertices.push(p.x,p.y,p.z);uv.push(j,i/(edges.length-1));});if(i){const k=i*2;indices.push(k-2,k,k-1,k,k+1,k-1);}});const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();return g;};
  // Cabinet has actual depth, side walls, metal glass channels and a rear panel.
  const t=layout.dimensions;
  box(t.width+.024,.055,t.length+.016,{x:0,y:-.032,z:0},black);
  for(const side of [-1,1]){box(.018,.060,t.length+.02,{x:side*(t.width/2+.008),y:.004,z:0},black);box(.007,.006,t.length+.024,{x:side*(t.width/2+.008),y:.036,z:0},chrome);}
  box(t.width+.027,.035,.025,{x:0,y:.012,z:t.length/2+.006},black);
  box(t.width+.022,.084,.011,{x:0,y:.025,z:-t.length/2},black);
  box(t.width-.025,.005,.016,{x:0,y:.069,z:-t.length/2},chrome);
  // All contact rails use the same centerlines as physics. Visual rail thickness is .006 m.
  function contactWall(a:Vec,b:Vec,width:number,height:number,m:THREE.Material){const d=new THREE.Vector3(b.x-a.x,b.y-a.y,b.z-a.z),forward=d.clone().normalize(),right=new THREE.Vector3(forward.z,0,-forward.x).normalize(),up=new THREE.Vector3().crossVectors(forward,right).normalize();const mesh=box(width*2,height*2,d.length(),{x:(a.x+b.x)/2,y:(a.y+b.y)/2,z:(a.z+b.z)/2},m);mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right,up,forward));return mesh;}
  for(const path of layout.rails)for(let i=1;i<path.length;i++){const rail=contactWall(path[i-1],path[i],.003,.027,chrome);rail.name=path.id+':segment:'+String(i-1);line({...path[i-1],y:path[i-1].y+.027},{...path[i],y:path[i].y+.027},.002,chrome);}
  root.add(buildContactPosts(layout.solids));
  line(layout.shooter.stop[0],layout.shooter.stop[1],.004,chrome);
  // Triangular sling assemblies: rubber perimeter, raised white plastic and fixing posts.
  layout.slings.forEach(path=>{
    const shape=new THREE.Shape();shape.moveTo(path[0].x,-path[0].z);path.slice(1).forEach(p=>shape.lineTo(p.x,-p.z));
    const plastic=add(new THREE.ExtrudeGeometry(shape,{depth:.003,bevelEnabled:true,bevelSize:.001,bevelThickness:.001,bevelSegments:2}),white,{x:0,y:.030,z:0});plastic.rotation.x=-Math.PI/2;plastic.name=path.id+':plate';
    for(let i=1;i<path.length;i++){const active=path.activeEdges?.includes(i-1)??false;const face=contactWall(path[i-1],path[i],.004,.020,active?new THREE.MeshStandardMaterial({color:0xffbd4c,emissive:0xb37424,emissiveIntensity:.12,roughness:.62}):red);face.name=path.id+(active?':active-face':':passive:'+String(i-1));line({...path[i-1],y:.038},{...path[i],y:.038},.003,white);}
    for(const p of path.slice(0,3)){cyl(.004,.031,{...p,y:.017},chrome);screw({...p,y:.034});}
  });
  // Registered non-symmetric ramps. The left blue ramp terminates at the elevated Poké Ball.
  for(const track of layout.tracks){
    const e=trackEdges(track);
    const pattern=document.createElement('canvas');pattern.width=128;pattern.height=512;const ctx=pattern.getContext('2d')!;const gradient=ctx.createLinearGradient(0,0,128,0);gradient.addColorStop(0,track.material==='blue'?'#75d8ff':'#ff9b12');gradient.addColorStop(.5,track.material==='blue'?'#1ca1e9':'#ffe682');gradient.addColorStop(1,track.material==='blue'?'#85dfff':'#ffae21');ctx.fillStyle=gradient;ctx.fillRect(0,0,128,512);ctx.globalAlpha=.26;ctx.strokeStyle='#ffffff';ctx.lineWidth=3;for(let x=0;x<16;x++){ctx.beginPath();ctx.moveTo(x*8,512);ctx.lineTo(64+(x-8)*2,0);ctx.stroke();}
    const print=new THREE.CanvasTexture(pattern);print.colorSpace=THREE.SRGBColorSpace;
    const surface=track.material==='clear'?clearDeck:new THREE.MeshStandardMaterial({map:print,roughness:.38,metalness:.06,side:THREE.DoubleSide});
    const floor=ribbon(track);if(track.printedUntil!==undefined){const count=floor.getIndex()!.count;for(let k=0;k<count;k+=6)floor.addGroup(k,6,k/count<track.printedUntil?0:1);}
    const ramp=add(floor,track.printedUntil!==undefined?[surface,clearDeck]:surface,{x:0,y:0,z:0});ramp.name=track.id+'-surface';
    const left=add(ribbon(track,true),clearGuard,{x:0,y:0,z:0});left.name=track.id+'-left-wall';
    const vertices:number[]=[],indices:number[]=[];e.forEach((edge,i)=>{vertices.push(edge.right.x,edge.right.y,edge.right.z,edge.right.x,edge.right.y+(track.wallHeight??.03),edge.right.z);if(i){const k=i*2;indices.push(k-2,k,k-1,k,k+1,k-1);}});const wall=new THREE.BufferGeometry();wall.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));wall.setIndex(indices);wall.computeVertexNormals();const right=add(wall,clearGuard,{x:0,y:0,z:0});right.name=track.id+'-right-wall';
    for(const side of ['left','right'] as const){tube(e.map(p=>p[side].clone().add(new THREE.Vector3(0,.004,0))),.0018,chrome);tube(e.map(p=>p[side].clone().add(new THREE.Vector3(0,track.wallHeight??.03,0))),.0011,chrome);}
    // Ramp entry has an open, flush steel tongue. Supports sit outside the ball channel.
    const p=e[0],q=e[2];for(const side of ['left','right'] as const)line(p[side],q[side],.003,chrome);
    for(const support of layout.solids.filter(s=>s.id.startsWith(track.id+':support:'))){cyl(support.radius,support.height,{...support.pos,y:support.pos.y+support.height/2},chrome);screw({...support.pos,y:support.pos.y+support.height+.002});}
    for(const beam of layout.supportBeams.filter(b=>b.id.startsWith(track.id+':support:')))line(beam.a,beam.b,beam.radius,chrome);
  }
  // Pop bumper bodies, illuminated skirts, caps, metal rings and central fixing screws.
  layout.bumpers.forEach(p=>{const h=layout.bumperShape.height,r=layout.bumperShape.radius;cyl(r*.85,h*.65,{...p,y:p.y+h*.325},chrome);const skirt=cyl(r*1.15,.004,{...p,y:p.y+.010},new THREE.MeshStandardMaterial({color:0xffee9d,emissive:0xffb929,emissiveIntensity:.55}));skirt.name=p.id+':skirt';const cap=cyl(r,.007,{...p,y:p.y+h-.0035},p.id==='bumper-0'?material(0x53b567):material(0x329ed5));cap.name=p.id+':cap';const ring=add(new THREE.TorusGeometry(r*.92,.0016,8,32),chrome,{...p,y:p.y+h});ring.rotation.x=-Math.PI/2;screw({...p,y:p.y+h+.002});});
  function labelTexture(text:string,bg:string,fg='#eef7ff') {const canvas=document.createElement('canvas');canvas.width=512;canvas.height=192;const c=canvas.getContext('2d')!;c.fillStyle=bg;c.fillRect(0,0,512,192);c.strokeStyle='#91d5ff';c.lineWidth=10;c.strokeRect(6,6,500,180);c.fillStyle=fg;c.font='italic 900 124px Arial';c.textAlign='center';c.textBaseline='middle';c.strokeStyle='#113560';c.lineWidth=9;c.strokeText(text,256,100);c.fillText(text,256,100);const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;return tex;}
  // Each bank is one physical rectangular assembly with three printed semantic hit zones.
  layout.banks.forEach(b=>{const bank=new THREE.Group();bank.name=b.id;bank.position.set(b.center.x,b.center.y,b.center.z);bank.rotation.y=b.yaw;root.add(bank);box(b.width,b.height,b.depth,{x:0,y:b.height/2,z:0},black,bank);const face=add(new THREE.PlaneGeometry(b.width*.97,b.height*.88),new THREE.MeshBasicMaterial({map:labelTexture(b.id.endsWith('BAT')?'B A T':'T L E','#16447b')}),{x:0,y:b.height/2,z:b.depth/2+.0002},bank);face.name=b.id+'-printed-face';box(b.width+.004,.004,b.depth+.004,{x:0,y:b.height+.002,z:0},red,bank);});
  layout.targets.filter(p=>!p.boardId&&p.kind!=='meowth'&&p.kind!=='capture').forEach(p=>{const target=new THREE.Group();target.position.set(p.pos.x,p.pos.y,p.pos.z);target.rotation.y=p.yaw;root.add(target);box(p.width,p.height*2,.008,{x:0,y:p.height,z:0},black,target);const panel=add(new THREE.PlaneGeometry(p.width*.86,p.height*1.65),new THREE.MeshStandardMaterial({map:labelTexture('✦','#692759'),roughness:.5}),{x:0,y:p.height,z:.0042},target);panel.name=p.id;});
  // Three upper assemblies use geometry identities; only non-contact sculptures sit above them.
  const capture=layout.targets.find(t=>t.id==='capture')!;
  const pokeball=new THREE.Group();pokeball.name='pokeball-capture';pokeball.position.set(capture.pos.x,capture.pos.y,capture.pos.z);pokeball.rotation.set(-.35,capture.yaw,0);root.add(pokeball);
  box(capture.width,.003,.038,{x:0,y:0,z:.01},clear,pokeball);
  const ball=add(new THREE.SphereGeometry(.027,32,20,0,Math.PI*2,0,Math.PI/2),red,{x:0,y:.032,z:0},pokeball);ball.scale.z=.30;
  const lower=add(new THREE.SphereGeometry(.027,32,20,0,Math.PI*2,Math.PI/2,Math.PI/2),white,{x:0,y:.032,z:0},pokeball);lower.scale.z=.30;
  box(.054,.004,.017,{x:0,y:.032,z:0},black,pokeball);
  sphere(.009,{x:0,y:.032,z:.009},black,{x:1,y:1,z:.3},pokeball);sphere(.0065,{x:0,y:.032,z:.012},white,{x:1,y:1,z:.3},pokeball);
  for(const s of [-1,1])line({x:s*.02,y:-capture.pos.y,z:0},{x:s*.02,y:0,z:0},.002,chrome,pokeball);
  function feature(parent:THREE.Group,p:Vec,scale:Vec,m:THREE.Material){return sphere(1,p,m,scale,parent);}
  function tapered(a:Vec,b:Vec,r:number,m:THREE.Material,parent:THREE.Group){const d=new THREE.Vector3(b.x-a.x,b.y-a.y,b.z-a.z);const o=add(new THREE.ConeGeometry(r,d.length(),16),m,{x:(a.x+b.x)/2,y:(a.y+b.y)/2,z:(a.z+b.z)/2},parent);o.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());}
  const meowthBase=layout.solids.find(s=>s.id==='meowth-base')!;
  cyl(meowthBase.radius,meowthBase.height,{...meowthBase.pos,y:meowthBase.pos.y+meowthBase.height/2},black);
  for(const h of [.012,.025,.038]){const ring=add(new THREE.TorusGeometry(.020,.0013,8,24),chrome,{...meowthBase.pos,y:meowthBase.pos.y+h});ring.rotation.x=-Math.PI/2;}
  const meowth=new THREE.Group();meowth.name='meowth-sculpture';meowth.position.set(meowthBase.pos.x,.075,meowthBase.pos.z);meowth.rotation.x=-.38;root.add(meowth);
  feature(meowth,{x:0,y:0,z:0},{x:.047,y:.031,z:.026},cream);
  for(const side of [-1,1]){tapered({x:side*.033,y:.018,z:-.009},{x:side*.041,y:.059,z:-.013},.017,black,meowth);tapered({x:side*.033,y:.023,z:-.006},{x:side*.039,y:.050,z:-.008},.012,material(0xe7a54b),meowth);feature(meowth,{x:side*.019,y:.004,z:.023},{x:.013,y:.016,z:.004},white);feature(meowth,{x:side*.019,y:.004,z:.027},{x:.0025,y:.013,z:.0018},black);feature(meowth,{x:side*.016,y:.010,z:.029},{x:.0015,y:.004,z:.001},white);for(const offset of [-1,1])tapered({x:side*.036,y:offset*.012,z:.01},{x:side*.077,y:offset*.019,z:.015},.003,cream,meowth);}
  feature(meowth,{x:0,y:.033,z:.023},{x:.009,y:.019,z:.004},yellow);for(let i=-2;i<=2;i++)box(.015,.001,.001,{x:0,y:.032+i*.006,z:.027},material(0xd99306),meowth);
  feature(meowth,{x:0,y:-.015,z:.020},{x:.032,y:.007,z:.014},cream);feature(meowth,{x:0,y:-.010,z:.032},{x:.004,y:.0025,z:.002},material(0x986a35));feature(meowth,{x:.046,y:-.023,z:.009},{x:.012,y:.015,z:.013},cream);
  const pikaBase=layout.solids.find(s=>s.id==='pikachu-base')!;cyl(pikaBase.radius,pikaBase.height,{...pikaBase.pos,y:pikaBase.pos.y+pikaBase.height/2},clear);
  const pikachu=buildPikachuModel();pikachu.position.set(pikaBase.pos.x,pikaBase.pos.y+pikaBase.height,pikaBase.pos.z);pikachu.rotation.x=-.16;root.add(pikachu);
  return root;
}
