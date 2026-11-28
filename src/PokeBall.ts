import * as THREE from 'three';

// A surface-only design keeps every visible point on the physical sphere.
// The initial button faces the ordinary table camera; body quaternion owns all
// subsequent orientation, including staged, launched and bonus balls.
export function createPokeBall(radius:number):THREE.Mesh {
  const width=512,height=256,data=new Uint8Array(width*height*4);
  const pole=new THREE.Vector3(0,.75,-Math.sqrt(1-.75**2));
  const front=new THREE.Vector3(0,-pole.z,pole.y);
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const theta=(1-(y+.5)/height)*Math.PI,phi=(x+.5)/width*Math.PI*2;
    const direction=new THREE.Vector3(-Math.cos(phi)*Math.sin(theta),Math.cos(theta),Math.sin(phi)*Math.sin(theta));
    const latitude=direction.dot(pole),buttonAngle=Math.acos(THREE.MathUtils.clamp(direction.dot(front),-1,1));
    let color=latitude>0?[226,24,38]:[245,248,251];
    if(Math.abs(latitude)<.115)color=[15,20,27];
    if(buttonAngle<.32)color=[15,20,27];
    if(buttonAngle<.225)color=[250,252,255];
    if(buttonAngle<.13)color=[220,230,238];
    const i=(y*width+x)*4;data.set([...color,255],i);
  }
  const map=new THREE.DataTexture(data,width,height,THREE.RGBAFormat);
  map.colorSpace=THREE.SRGBColorSpace;map.magFilter=THREE.LinearFilter;map.minFilter=THREE.LinearMipmapLinearFilter;map.generateMipmaps=true;map.needsUpdate=true;
  const material=new THREE.MeshStandardMaterial({map,metalness:.16,roughness:.24,emissive:0xffffff,emissiveMap:map,emissiveIntensity:.12});
  const mesh=new THREE.Mesh(new THREE.SphereGeometry(radius,32,24),material);
  mesh.name='pokeball';mesh.castShadow=true;mesh.receiveShadow=true;
  return mesh;
}

export function disposePokeBall(mesh:THREE.Mesh){
  mesh.geometry.dispose();
  const material=mesh.material as THREE.MeshStandardMaterial;
  material.map?.dispose();material.dispose();
}
