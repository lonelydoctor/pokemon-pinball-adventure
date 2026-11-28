import * as THREE from 'three';

/** A small, fully modelled playfield toy. Its face is projected onto the head surface. */
export function buildPikachuModel():THREE.Group {
  const toy=new THREE.Group();toy.name='pikachu-sculpture';
  const yellow=new THREE.MeshStandardMaterial({color:0xffd51c,roughness:.42});
  const black=new THREE.MeshStandardMaterial({color:0x191820,roughness:.45,side:THREE.DoubleSide});
  const red=new THREE.MeshStandardMaterial({color:0xe32935,roughness:.52});
  const mouth=new THREE.MeshStandardMaterial({color:0x432132,roughness:.65,side:THREE.DoubleSide});
  const tongue=new THREE.MeshStandardMaterial({color:0xf6819d,roughness:.58,side:THREE.DoubleSide});
  const white=new THREE.MeshStandardMaterial({color:0xfffbeb,roughness:.32});
  const brown=new THREE.MeshStandardMaterial({color:0x77442c,roughness:.6,side:THREE.DoubleSide});
  const part=(geometry:THREE.BufferGeometry,material:THREE.Material,parent:THREE.Object3D=toy)=>{
    const mesh=new THREE.Mesh(geometry,material);mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh;
  };
  const ellipsoid=(at:[number,number,number],size:[number,number,number],material:THREE.Material,parent:THREE.Object3D=toy)=>{
    const mesh=part(new THREE.SphereGeometry(1,40,28),material,parent);mesh.position.set(...at);mesh.scale.set(...size);return mesh;
  };

  // The broad head overlaps a full torso, so its silhouette reads as one character.
  ellipsoid([0,.029,-.001],[.031,.034,.025],yellow);
  const head:[number,number,number]=[0,.073,.004];
  const headRadius:[number,number,number]=[.039,.035,.031];
  ellipsoid(head,headRadius,yellow);
  for(const side of [-1,1]){
    const arm=ellipsoid([side*.035,.032,.006],[.019,.011,.015],yellow);
    arm.rotation.z=side*.20;
    ellipsoid([side*.018,.004,.012],[.011,.007,.013],yellow);
  }

  // Rounded, curved ears share a continuous mesh with colored tips. The cross-section
  // narrows gradually instead of ending in a separate cone.
  function ear(side:number){
    const stations=[
      {x:side*.024,y:.096,z:-.003,w:.011,d:.008,color:0xffd51c},
      {x:side*.031,y:.114,z:-.005,w:.010,d:.007,color:0xffd51c},
      {x:side*.044,y:.136,z:-.007,w:.0072,d:.0057,color:0xffd51c},
      {x:side*.051,y:.147,z:-.008,w:.0054,d:.0045,color:0x24232a},
      {x:side*.059,y:.158,z:-.009,w:.001,d:.001,color:0x24232a},
    ];
    const positions:number[]=[],colors:number[]=[],indices:number[]=[];
    for(let i=0;i<stations.length;i++){
      const s=stations[i],before=stations[Math.max(0,i-1)],after=stations[Math.min(stations.length-1,i+1)];
      const direction=new THREE.Vector2(after.x-before.x,after.y-before.y).normalize();
      const across=new THREE.Vector2(direction.y,-direction.x);const c=new THREE.Color(s.color);
      for(let j=0;j<=16;j++){
        const theta=j*Math.PI/8;
        positions.push(s.x+across.x*Math.cos(theta)*s.w,s.y+across.y*Math.cos(theta)*s.w,s.z+Math.sin(theta)*s.d);
        colors.push(c.r,c.g,c.b);
        if(i&&j){const n=i*17+j;indices.push(n-18,n-17,n-1,n-17,n,n-1);}
      }
    }
    const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geometry.setIndex(indices);geometry.computeVertexNormals();
    part(geometry,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.43,side:THREE.DoubleSide}));
  }
  ear(-1);ear(1);

  // Face patches follow the ellipsoid, including their rims, so features stay attached
  // when the toy tips during celebration. No separate forward-floating spheres.
  const front=(x:number,y:number,offset=.0005)=>{
    const u=(x-head[0])/headRadius[0],v=(y-head[1])/headRadius[1];
    return head[2]+headRadius[2]*Math.sqrt(Math.max(.02,1-u*u-v*v))+offset;
  };
  function patch(points:[number,number][],material:THREE.Material,offset=.0006){
    const shape=new THREE.Shape();shape.moveTo(...points[0]);for(const p of points.slice(1))shape.lineTo(...p);shape.closePath();
    const flat=new THREE.ShapeGeometry(shape,20),source=flat.getAttribute('position'),index=flat.getIndex(),vertices:number[]=[];
    const emit=(a:[number,number],b:[number,number],c:[number,number],depth:number):void=>{
      if(depth){const mid=(p:[number,number],q:[number,number]):[number,number]=>[(p[0]+q[0])/2,(p[1]+q[1])/2];
        const ab=mid(a,b),bc=mid(b,c),ca=mid(c,a);emit(a,ab,ca,depth-1);emit(ab,b,bc,depth-1);emit(ca,bc,c,depth-1);emit(ab,bc,ca,depth-1);return;}
      for(const [x,y] of [a,b,c])vertices.push(x,y,front(x,y,offset));
    };
    const count=index?index.count:source.count;
    for(let i=0;i<count;i+=3){const tri=[0,1,2].map(j=>{const n=index?index.getX(i+j):i+j;return [source.getX(n),source.getY(n)] as [number,number];});emit(tri[0],tri[1],tri[2],2);}
    flat.dispose();const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));geometry.computeVertexNormals();return part(geometry,material);
  }
  function oval(cx:number,cy:number,rx:number,ry:number,material:THREE.Material,offset=.0006){
    const points:[number,number][]=[];for(let i=0;i<40;i++){const a=i*Math.PI/20;points.push([cx+Math.cos(a)*rx,cy+Math.sin(a)*ry]);}return patch(points,material,offset);
  }
  for(const side of [-1,1]){
    oval(side*.0205,.076,.0061,.0087,black,.0008);
    oval(side*.0192,.0795,.0023,.003,white,.0012);
    oval(side*.028,.052,.0082,.0085,red,.0009);
  }
  patch([[0,.063],[-.0031,.066],[-.0018,.0683],[.0018,.0683],[.0031,.066]],brown,.001);
  // A recessed open smile stays within the round head; the two upper arcs
  // join beneath the nose and turn up at the cheeks like the cabinet toy.
  patch([[-.0125,.055],[-.008,.052],[-.003,.052],[0,.0535],[.003,.052],[.008,.052],[.0125,.055],[.009,.047],[.005,.0425],[0,.041],[-.005,.0425],[-.009,.047]],black,.00085);
  patch([[-.009,.051],[-.004,.0505],[0,.0515],[.004,.0505],[.009,.051],[.007,.046],[.003,.043],[0,.0425],[-.003,.043],[-.007,.046]],mouth,.0011);
  patch([[-.0058,.0445],[-.003,.046],[0,.0465],[.003,.046],[.0058,.0445],[.003,.043],[0,.0425],[-.003,.043]],tongue,.00145);
  for(const side of [-1,1]){
    const points:[number,number][]=[[0,.0538],[side*.005,.0525],[side*.009,.0525],[side*.0135,.056]];
    const line=new THREE.CatmullRomCurve3(points.map(([x,y])=>new THREE.Vector3(x,y,front(x,y,.0015))));
    part(new THREE.TubeGeometry(line,20,.00075,6,false),black);
  }

  // Wide lightning silhouette sits behind the head, as on the cabinet sculpture.
  const tail=new THREE.Shape();tail.moveTo(-.019,.022);tail.lineTo(-.037,.032);tail.lineTo(-.031,.047);tail.lineTo(-.068,.060);tail.lineTo(-.081,.106);tail.lineTo(-.038,.089);tail.lineTo(-.036,.070);tail.lineTo(-.057,.070);tail.lineTo(-.041,.052);tail.lineTo(-.028,.050);tail.closePath();
  const tailMesh=part(new THREE.ExtrudeGeometry(tail,{depth:.006,bevelEnabled:true,bevelThickness:.0018,bevelSize:.0018,bevelSegments:2,steps:1}),yellow);
  tailMesh.position.z=-.029;
  const root=ellipsoid([-.028,.039,-.023],[.008,.013,.008],brown);root.rotation.z=-.4;
  return toy;
}
