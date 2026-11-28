// Geometry/material diagnostic, not a WebGL screenshot or visual acceptance.
export function inspectInsertProjection(T,objects,lamps,camera,width=920,height=640){
 camera.updateMatrixWorld(true);for(const object of objects)object.updateMatrixWorld(true);
 const project=point=>{const p=point.clone().project(camera);return [(p.x+1)*width/2,(1-p.y)*height/2];};
 return [...lamps].map(([id,lamp])=>{
  lamp.root.updateMatrixWorld(true);const geometry=lamp.face.geometry,positions=geometry.getAttribute('position'),indices=geometry.index;
  let area=0,visibleArea=0;const blockers=new Map();const candidates=objects.filter(o=>new T.Box3().setFromObject(o).max.y>=lamp.root.position.y-.00003);
  for(let i=0;i<(indices?.count??positions.count);i+=3){
   const points=[0,1,2].map(j=>new T.Vector3().fromBufferAttribute(positions,indices?indices.getX(i+j):i+j).applyMatrix4(lamp.face.matrixWorld));
   const [a,b,c]=points.map(project),triangleArea=Math.abs((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]))/2;area+=triangleArea;
   for(const weights of [[1/3,1/3,1/3],[.6,.2,.2],[.2,.6,.2],[.2,.2,.6]]){
    const point=new T.Vector3();points.forEach((p,j)=>point.addScaledVector(p,weights[j]));const distance=camera.position.distanceTo(point),ray=new T.Raycaster(camera.position,point.clone().sub(camera.position).normalize());
    const blocker=ray.intersectObjects(candidates,true).find(hit=>{const material=Array.isArray(hit.object.material)?hit.object.material[hit.face.materialIndex]:hit.object.material;return hit.distance<distance-.00003&&material?.visible!==false&&material?.depthWrite!==false&&(!material?.transparent||material.opacity>.95);});
    if(!blocker)visibleArea+=triangleArea/4;else {const name=blocker.object.name||blocker.object.parent?.name||blocker.object.geometry.type;blockers.set(name,(blockers.get(name)||0)+1);}
   }
  }
  const linear=lamp.face.material.color,brightness=.2126*linear.r+.7152*linear.g+.0722*linear.b;
  return {id,position:lamp.root.position.toArray(),pixels:project(lamp.root.getWorldPosition(new T.Vector3())),area,visibleArea,visibleFraction:visibleArea/area,brightness,depthTest:lamp.face.material.depthTest,depthWrite:lamp.face.material.depthWrite,transparent:lamp.face.material.transparent,blockers:Object.fromEntries(blockers)};
 });
}
