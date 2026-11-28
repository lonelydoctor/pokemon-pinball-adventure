import {describe,it,expect} from 'vitest';
import * as THREE from 'three';
import {buildContactPosts} from './TableModels';
import {geometry} from './geometry';
describe('visible geometry for shared outlane posts',()=>{
 it('preserves stable identities and the complete collision envelope across order and parameter changes',()=>{
  const solids=geometry.solids.filter(s=>s.kind==='post'&&!s.attach).map(s=>({...s,pos:{...s.pos},radius:s.radius*1.2,height:s.height*1.1})).reverse(),model=buildContactPosts(solids);
  expect(model.children).toHaveLength(solids.length);for(const solid of solids){const group=model.getObjectByName(solid.id)!;expect(group.position.toArray()).toEqual([solid.pos.x,solid.pos.y,solid.pos.z]);const cylinder=model.getObjectByName(solid.id+':contact-cylinder') as THREE.Mesh<THREE.CylinderGeometry>;expect(cylinder.geometry.parameters.radiusTop).toBe(solid.radius);expect(cylinder.geometry.parameters.height).toBe(solid.height);expect(cylinder.position.y).toBe(solid.height/2);expect(cylinder.castShadow).toBe(true);}
  model.traverse(object=>{if(object instanceof THREE.Mesh){object.geometry.dispose();(object.material as THREE.Material).dispose();}});
 });
});
