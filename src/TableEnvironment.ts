import * as THREE from 'three';
/** Soft studio reflections for chrome and clear plastics, never luminous geometry on the playfield. */
export function createTableEnvironment(renderer:THREE.WebGLRenderer):THREE.WebGLRenderTarget {
 const studio=new THREE.Scene();studio.background=new THREE.Color(0x293747);
 const add=(width:number,height:number,position:THREE.Vector3,color:number)=>{const mesh=new THREE.Mesh(new THREE.PlaneGeometry(width,height),new THREE.MeshBasicMaterial({color,side:THREE.DoubleSide}));mesh.position.copy(position);mesh.lookAt(0,0,0);studio.add(mesh);};
 add(2.5,.8,new THREE.Vector3(-.4,2,-.3),0xa3acb7);add(.75,2,new THREE.Vector3(2,.4,.7),0x7189a1);add(.5,1.8,new THREE.Vector3(-2,.3,.3),0x888476);
 const generator=new THREE.PMREMGenerator(renderer);
 try{return generator.fromScene(studio,.07,.1,10,{size:128});}
 finally{generator.dispose();studio.traverse(object=>{if(object instanceof THREE.Mesh){object.geometry.dispose();(object.material as THREE.Material).dispose();}});}
}
