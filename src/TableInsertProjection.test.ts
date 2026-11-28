import {afterAll,beforeAll,describe,expect,it,vi} from 'vitest';
import * as THREE from 'three';
import {TableInserts} from './TableInserts';
import {buildTableModels} from './TableModels';
import {addOriginalPrintRegions} from './PlayfieldPrint';
import {geometry} from './geometry';
import {deriveTableVisualState} from './tablePresentation';
import {newGame} from './story';
// @ts-expect-error This offline diagnostic intentionally stays outside the production bundle.
import {inspectInsertProjection} from '../scripts/insert-projection.mjs';

describe('inserts remain readable geometry at the normal desktop camera',()=>{
 let inserts:TableInserts,models:THREE.Group,world:THREE.Scene,camera:THREE.PerspectiveCamera;
 beforeAll(()=>{
  const context=new Proxy({createLinearGradient:()=>({addColorStop(){}})},{get:(target,key)=>key in target?target[key as keyof typeof target]:()=>{},set:(target,key,value)=>{Reflect.set(target,key,value);return true;}});
  vi.stubGlobal('document',{createElement:()=>({width:0,height:0,getContext:()=>context})});
  vi.spyOn(THREE.TextureLoader.prototype,'load').mockImplementation(()=>new THREE.Texture());
  models=buildTableModels(geometry);inserts=new TableInserts(geometry);world=new THREE.Scene();world.add(models,inserts.group);addOriginalPrintRegions(world,geometry,1);world.updateMatrixWorld(true);
  camera=new THREE.PerspectiveCamera(37,920/640,.01,10);camera.position.set(0,1.15,1.05);camera.lookAt(0,.012,.05);
 });
 afterAll(()=>{inserts.dispose();world.traverse(o=>{if(o instanceof THREE.Mesh){o.geometry.dispose();for(const material of Array.isArray(o.material)?o.material:[o.material])material.dispose();}});vi.restoreAllMocks();vi.unstubAllGlobals();});
 it('projects all six stars and the three rectangles, four arrows, four combo and four stage inserts above the print, without overriding hardware depth',()=>{
  const result=inspectInsertProjection(THREE,[models,world.getObjectByName('original-unoccluded-print')],inserts.lamps,camera) as {id:string;area:number;visibleFraction:number}[];
  for(const lamp of result.filter(l=>!/^(bumper-|capture|meowth)/.test(l.id))){
   const face=inserts.lamps.get(lamp.id as Parameters<typeof inserts.lamps.get>[0])!;
   // The repaired left return now passes in front of part of the left-orbit print.
   // Keep real depth: the exposed arrow is still > 75% visible in the fixed camera.
   expect(lamp.visibleFraction,`${lamp.id} actual opaque hardware occlusion`).toBeGreaterThan(lamp.id==='route-left-orbit'?.75:.9);
   expect(lamp.area,`${lamp.id} projected area at 1280×720`).toBeGreaterThan(lamp.id.startsWith('battle-')?20:35);
   expect(face.face.material.transparent).toBe(false);expect(face.face.material.depthTest).toBe(true);expect(face.face.material.depthWrite).toBe(true);
   expect(face.root.position.y+face.backing.position.y).toBeGreaterThan(.00015);
  }
  for(const bumper of geometry.bumpers)expect(inserts.lamps.get(bumper.id as 'bumper-0')!.root.position.y).toBeCloseTo(bumper.y+geometry.bumperShape.height+.0005);
 });
 it('separates off and completed diffusers instead of tinting the same busy print, and preserves the distinction with reduced motion',()=>{
  const base=deriveTableVisualState(newGame('forest'));
  const visual=(mode:'off'|'completed',level:number)=>({...base,lamps:Object.fromEntries(Object.keys(base.lamps).map(id=>[id,{mode,level}])) as typeof base.lamps});
  const luminance=(color:THREE.Color)=>color.r*.2126+color.g*.7152+color.b*.0722;
  inserts.update(visual('off',0),0,true);const dark=new Map([...inserts.lamps].map(([id,lamp])=>[id,luminance(lamp.face.material.color)]));
  inserts.update(visual('completed',1),1,true);
  for(const [id,lamp]of inserts.lamps){
   // Saturated red BATTLE inserts have lower linear luminance than the other hues;
   // their visible completed state also includes an accent and restrained glow.
   expect(luminance(lamp.face.material.color)-dark.get(id)!,id).toBeGreaterThan(id.startsWith('battle-')?.2:.25);
   expect(lamp.accent.visible).toBe(true);expect(lamp.accent.position.z).toBe(0);
  }
  const colors=[...inserts.lamps].map(([,lamp])=>lamp.face.material.color.getHex());inserts.hit(['battle-B','training-1'],1);inserts.update(visual('completed',1),100,true);expect([...inserts.lamps].map(([,lamp])=>lamp.face.material.color.getHex())).toEqual(colors);
 });
 it('lets an actual-size opaque ball cover a lamp instead of letting the insert draw through it',()=>{
  const lamp=inserts.lamps.get('progress-discover')!,ball=new THREE.Mesh(new THREE.SphereGeometry(geometry.dimensions.ballRadius,24,16),new THREE.MeshBasicMaterial());ball.position.copy(lamp.root.position);ball.position.y+=geometry.dimensions.ballRadius;ball.updateMatrixWorld();
  const result=inspectInsertProjection(THREE,[ball],new Map([['progress-discover',lamp]]),camera) as {visibleFraction:number}[];
  expect(result[0].visibleFraction).toBe(0);ball.geometry.dispose();ball.material.dispose();
 });
});
