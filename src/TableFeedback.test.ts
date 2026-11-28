import * as THREE from 'three';
import {describe,it,expect,vi} from 'vitest';
import {TableFeedback} from './TableFeedback';
import {geometry,type TableGeometry} from './geometry';
import type {TableImpact,ShotEvent} from './types';
import type {TableShotFeedback} from './tablePresentation';
const payload=(kind:ShotEvent['kind'],id:string,revision:number,combo=1):TableShotFeedback=>({shot:{kind,id,time:4},chapter:'rocket',revision,combo,milestones:[]});
const models=()=>{const group=new THREE.Group();for(const name of ['bumper-0:cap','bumper-0:skirt','bumper-1:cap','left-sling:plate','right-sling:plate']){const o=new THREE.Object3D();o.name=name;o.position.y=.03;group.add(o);}return group;};
const impact=(id='bumper-0',time=1):TableImpact=>({id,time,material:id.includes('sling')?'rubber':'bumper',strength:3,position:{x:-.12,y:.014,z:-.3}});
describe('actual event table feedback',()=>{
 it('does not synthesize idle events; follows contact position and stable hardware ID even after layout reorder',()=>{
  const layout:TableGeometry={...geometry,bumpers:[...geometry.bumpers].reverse(),slings:[...geometry.slings].reverse()},hardware=models(),feedback=new TableFeedback(layout,hardware);
  feedback.update(1,false);expect(feedback.pulses.every(p=>!p.ring.visible)).toBe(true);expect(feedback.points.visible).toBe(false);
  feedback.impact(impact('bumper-0'));feedback.update(1.08,false);expect(hardware.getObjectByName('bumper-0:cap')!.position.y).toBeGreaterThan(.03);expect(hardware.getObjectByName('bumper-1:cap')!.position.y).toBe(.03);expect(feedback.pulses[0].ring.position.x).toBe(-.12);expect(feedback.points.visible).toBe(true);
  feedback.impact(impact('right-sling',1.2));feedback.update(1.28,false);expect(hardware.getObjectByName('right-sling:plate')!.position.y).toBeGreaterThan(.03);expect(hardware.getObjectByName('left-sling:plate')!.position.y).toBe(.03);feedback.dispose();
 });
 it('uses simulation time so paused renders neither advance nor consume effects, and reduced motion removes particles and deformation',()=>{
  const hardware=models(),feedback=new TableFeedback(geometry,hardware);feedback.impact(impact());feedback.update(1.04,false);const before=[...feedback.particlePositions],size=feedback.pulses[0].ring.scale.x,height=hardware.getObjectByName('bumper-0:cap')!.position.y;
  for(let i=0;i<50;i++)feedback.update(1.04,false);expect([...feedback.particlePositions]).toEqual(before);expect(feedback.pulses[0].ring.scale.x).toBe(size);expect(hardware.getObjectByName('bumper-0:cap')!.position.y).toBe(height);
  feedback.update(1.06,true);expect(feedback.points.visible).toBe(false);expect(feedback.pulses[0].ring.scale.x).toBe(1);expect(feedback.pulses[0].ring.material.opacity).toBe(.16);expect(hardware.getObjectByName('bumper-0:cap')!.position.y).toBe(.03);feedback.update(2,true);expect(feedback.pulses.every(p=>!p.ring.visible)).toBe(true);feedback.dispose();
 });
 it('maps valid shots to shared targets/gate directions and distinguishes routes from combos, rejecting nonexistent identities',()=>{
  const feedback=new TableFeedback({...geometry,targets:[...geometry.targets].reverse(),gates:[...geometry.gates].reverse()},models());feedback.shot(payload('training','training-unknown',0),4);feedback.shot(payload('route','unknown',0),4);expect(feedback.pulses.every(p=>!p.ring.visible)).toBe(true);
  feedback.shot(payload('route','right-ramp',1),4);feedback.update(4.05,false);const pulse=feedback.pulses[0],gate=geometry.gates.find(g=>g.id==='right-ramp:exit')!;expect(pulse.arrow.visible).toBe(true);expect(pulse.ring.position.x).toBe(gate.pos.x);expect(pulse.kind).toBe('route');expect(pulse.arrow.geometry.drawRange.count).toBe(4);expect(pulse.arrow.rotation.y).toBeCloseTo(Math.atan2(-gate.direction.x,-gate.direction.z));
  feedback.shot(payload('route','right-ramp',2,3),4.3);expect(feedback.pulses[1].kind).toBe('combo');expect(feedback.pulses[1].arrow.geometry.drawRange.count).toBe(8);expect((feedback.pulses[1].arrow.material as THREE.LineBasicMaterial).color.getHex()).not.toBe((pulse.arrow.material as THREE.LineBasicMaterial).color.getHex());
  feedback.shot(payload('battle','battle-E',3),4.6);expect(feedback.pulses[2].id).toBe('battle-E');feedback.dispose();
 });
 it('bounds dense concurrent contacts and releases all pooled resources once on clear/dispose',()=>{
  const hardware=models(),feedback=new TableFeedback(geometry,hardware),children=feedback.group.children.length;
  for(let i=0;i<1500;i++){feedback.impact({...impact(`wall:${i}`,i*.08),material:'rubber'});feedback.update(i*.08,false);}
  expect(feedback.group.children.length).toBe(children);expect(feedback.pulses).toHaveLength(16);expect(feedback.particles).toHaveLength(72);
  feedback.clear();expect(feedback.points.visible).toBe(false);expect(feedback.pulses.every(p=>!p.ring.visible&&!p.arrow.visible)).toBe(true);expect(hardware.getObjectByName('bumper-0:cap')!.position.y).toBe(.03);
  const ring=vi.spyOn(feedback.pulses[0].ring.geometry,'dispose'),arrow=vi.spyOn(feedback.pulses[0].arrow.geometry,'dispose'),particles=vi.spyOn(feedback.particleGeometry,'dispose');feedback.dispose();feedback.dispose();expect(ring).toHaveBeenCalledOnce();expect(arrow).toHaveBeenCalledOnce();expect(particles).toHaveBeenCalledOnce();expect(feedback.group.children).toHaveLength(0);feedback.impact(impact());expect(feedback.pulses.every(p=>!p.ring.visible)).toBe(true);
 });
});
