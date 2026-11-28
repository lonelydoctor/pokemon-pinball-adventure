import { CatmullRomCurve3, Vector3 } from 'three';
import { table } from './theme';
import type { ContactMaterial, ShotEvent, TableDefinition, Vec } from './types';
export type HardwareContact = { material: ContactMaterial; restitution:number; friction:number; kick?:number; kickDirection?:Vec };
export type XY = readonly [number, number];
export type Track = { id: string; width: number; points: Vec[]; route?: string; end?: 'target' | 'return'; material?: 'blue' | 'yellow' | 'clear'; wallHeight?: number; thickness?: number; printedUntil?:number; physical?:{friction:number;restitution:number;wallFriction:number;wallRestitution:number} };
export type Bank = { id: string; center: Vec; width: number; yaw: number; height: number; depth: number; zones: string[] };
export type Solid = { id: string; kind: 'post' | 'toy-base'; pos: Vec; radius: number; height: number; physical?:HardwareContact; targetId?:string; attach?:Vec; trackId?:string; sampleIndex?:number };
export const sampleTrack = (track: Track): Vector3[] => new CatmullRomCurve3(track.points.map(p=>new Vector3(p.x,p.y,p.z)),false,'centripetal').getSpacedPoints(Math.max(30,track.points.length*6));
// Identical ribbon edges are consumed by the rendered ramp and the Rapier surface.
export const trackEdges = (track:Track) => { const points=sampleTrack(track); return points.map((p,i)=>{const t=points[Math.min(i+1,points.length-1)].clone().sub(points[Math.max(0,i-1)]);const n=new Vector3(-t.z,0,t.x).normalize().multiplyScalar(track.width/2);return { center:p,left:p.clone().add(n),right:p.clone().sub(n) };}); };
export type Target = { id: string; kind: ShotEvent['kind']; pos: Vec; width: number; yaw: number; height: number; physical?:HardwareContact; boardId?: string; zoneIndex?: number };
export type Flipper = Vec & { id: 'left' | 'right' };
export type Bumper = Vec & { id: string; physical?:HardwareContact };
export type Rail = Vec[] & { id:string; physical?:HardwareContact };
export type Sling = Vec[] & { id: 'left-sling' | 'right-sling'; physical?:HardwareContact; activeEdges?:number[]; activeContact?:HardwareContact };
export interface TableGeometry {
  dimensions: TableDefinition; point: (u:number,v:number,y?:number)=>Vec;
  rails: Rail[]; slings: Sling[]; tracks: Track[]; bumpers: Bumper[]; targets: Target[];
  flippers: Flipper[]; flipperLength: number; spawn: Vec;
  gates: {id:string;pos:Vec;radius:number;height:number;route:string;stage:'entry'|'exit';direction:Vec}[];
  banks: Bank[]; solids: Solid[]; supportBeams:{id:string;a:Vec;b:Vec;radius:number}[]; bumperShape: {radius:number;height:number};
  surfaces: {id:string;pos:Vec;halfExtents:Vec;friction:number;restitution:number}[];
  flipperShape: {radius:number;restAngles:[number,number];activeAngles:[number,number];limits:[number,number][];motorStiffness:number;motorDamping:number;motorTorque:number;density:number;restitution:number;friction:number};
  shooter: {bounds:{minX:number;minZ:number};direction:Vec;speedCurve:{power:number;speed:number}[];returnSpeed:number;returnSettleTime:number;stop:[Vec,Vec];gate:{pos:Vec;yaw:number;width:number;height:number;thickness:number;openAngle:number;density:number;stiffness:number;damping:number}};
  multiballSpawns: {pos:Vec;velocity:Vec}[]; drain:{minY:number;minZ:number;maxX:number;absoluteX:number};
}
// Coordinates registered to the uncropped official 1136 × 2134 photograph.
// Topology checked against Stern manual pp. 32–34 / 42–43. Heights remain tunable estimates.
export const point = (u:number,v:number,y=0):Vec => ({x:(u-.5)*table.width,y,z:(v-.5)*table.length});
const path = (points:number[][]) => points.map(([u,v,y=0])=>point(u,v,y));
export const tracks:Track[] = [
  {id:'left-ramp',route:'left-ramp',end:'target',width:.049,material:'blue',physical:{friction:.06,restitution:.02,wallFriction:.04,wallRestitution:.08},wallHeight:.030,thickness:.002,points:path([
    [.291,.357,0],[.278,.310,.013],[.252,.249,.030],[.227,.186,.047],[.210,.142,.060],[.191,.092,.065],
  ])},
  // The clear return starts below and left of the capture lip so two same-height
  // ribbons never overlap; its later bridge clears a ground ball by 8+ mm.
  {id:'left-return',end:'return',width:.036,material:'clear',physical:{friction:.06,restitution:.02,wallFriction:.04,wallRestitution:.08},wallHeight:.028,thickness:.002,points:path([
    [.125,.120,.064],[.131,.190,.057],[.127,.295,.052],[.128,.394,.048],
    [.202,.446,.043],[.183,.477,.040],[.206,.518,.038],[.181,.556,.038],
    [.190,.602,.038],[.199,.638,.036],[.193,.687,.002],
  ])},
  // The return arc bridges the incoming lane with more than a ball diameter of
  // vertical clearance; the visible 45 mm guards share these physical edges.
  {id:'right-ramp',route:'right-ramp',end:'return',width:.051,material:'yellow',printedUntil:.22,physical:{friction:.06,restitution:.02,wallFriction:.04,wallRestitution:.08},wallHeight:.045,thickness:.002,points:path([
    [.710,.325,0],[.738,.277,.018],[.772,.215,.039],[.811,.147,.064],
    [.885,.112,.075],[.900,.080,.078],[.850,.048,.081],[.750,.055,.079],
    [.716,.101,.079],[.688,.140,.080],[.681,.183,.082],[.689,.213,.081],
    [.662,.255,.076],[.656,.283,.070],[.693,.307,.063],[.763,.335,.052],
    [.824,.365,.045],[.851,.399,.040],[.837,.445,.038],[.847,.475,.038],
    [.821,.508,.038],[.784,.540,.038],[.760,.578,.038],[.758,.634,.036],[.755,.659,.002],
  ])},
];
const railDefinitions=[
  {id:'cabinet-boundary',points:[[.082,.650],[.082,.595],[.080,.350],[.081,.138],[.100,.078],[.160,.051],[.250,.042],[.500,.041],[.743,.053],[.901,.087],[.967,.143],[.967,.860]]},
  {id:'shooter-divider',points:[[.896,.871],[.896,.630],[.899,.400],[.900,.195]]},
  {id:'left-inlane-guide',points:[[.232,.626],[.230,.683]]},
  {id:'right-inlane-guide',points:[[.736,.626],[.738,.683]]},
  // Visible sloping lower guides and posts merge the outer lane into a
  // catchable feed; the central gap remains a genuine loss path.
  {id:'left-lower-guide',points:[[.080,.705],[.145,.723],[.319,.755]]},
  {id:'right-lower-guide',points:[[.880,.705],[.815,.723],[.641,.755]]},
];
export const boundaryPaths=railDefinitions.map(r=>r.points);
export const flipperAnchors:Flipper[]=[{id:'left',...point(.339,.769,.014)},{id:'right',...point(.621,.769,.014)}];
export const flipperLength=.077175; // User-authorized second +5%: 73.5 mm × 1.05; one length for mesh and collision.
// The plunger and ball-save feed share the lane centre, leaving room on both walls.
const shooterLaneU=.9325,shooterSpawn=point(shooterLaneU,.811,table.ballRadius+.002);
const shooterFloorLeft=point(.896,.5).x;
// Exactly two physical pop bumpers (switches 33 and 34); inserts are not bumpers.
export const bumpers:Bumper[]=[{id:'bumper-0',...point(.271,.170),physical:{material:'bumper',restitution:.82,friction:.16,kick:.16}},{id:'bumper-1',...point(.303,.212),physical:{material:'bumper',restitution:.82,friction:.16,kick:.16}}];
const target=(id:string,kind:Target['kind'],u:number,v:number,width:number,yaw=0,y=0,kick=0):Target=>({id,kind,pos:point(u,v,y),width,yaw,height:.020,physical:{material:'target',restitution:.66,friction:.10,kick}});
export const banks:Bank[]=[
  {id:'battle-BAT',center:point(.408,.187),width:.066,yaw:.63,height:.034,depth:.006,zones:['battle-B','battle-A','battle-T1']},
  {id:'battle-TLE',center:point(.597,.184),width:.069,yaw:-.62,height:.034,depth:.006,zones:['battle-T2','battle-L','battle-E']},
];
export const targets:Target[]=[
  target('capture','capture',.188,.081,.052,.20,.065),
  // Three existing berry targets take the adapted training role; no extra posts are invented.
  target('training-1','training',.225,.350,.019,-.2),
  target('training-2','training',.358,.314,.019,-.2),
  target('training-3','training',.602,.310,.019,.2),
  ...banks.flatMap(b=>b.zones.map((id,i)=>{ const offset=(i-1)*b.width/3;return {id,kind:'battle' as const,pos:{x:b.center.x+Math.cos(b.yaw)*offset,y:b.center.y,z:b.center.z-Math.sin(b.yaw)*offset},width:b.width/3,yaw:b.yaw,height:b.height/2,boardId:b.id,zoneIndex:i}; })),
  target('meowth','meowth',.496,.235,.041,0,0,.025),
];
export const rampSupports:Solid[]=tracks.flatMap(track=>{
  const edges=trackEdges(track),supports:Solid[]=[];
  for(let i=8;i<edges.length-5;i+=18){
    const edge=edges[i],side=edge.center.x<0?'left':'right';
    const p=edge.left.x*(edge.center.x<0?-1:1)>edge.right.x*(edge.center.x<0?-1:1)?edge.left:edge.right;
    if(p.y>.03){const out=p.clone().sub(edge.center).normalize().multiplyScalar(.003).add(p);const x=point(edge.center.x<0?.058:.975,.5).x;supports.push({id:`${track.id}:support:${i}:${side}`,kind:'post',trackId:track.id,sampleIndex:i,pos:{x,y:0,z:out.z},radius:.0023,height:p.y+.0015,attach:{x:out.x,y:p.y+.0015,z:out.z}});}
  }
  return supports.filter(s=>{const end=s.attach!,left=Math.min(s.pos.x,end.x),right=Math.max(s.pos.x,end.x);
    // Cabinet brackets are approximate; omit the complete support if it cuts through
    // any other ramp's rolling-ball envelope or hangs low across the shooter lane.
    const crossesLowShooterLane=end.z>point(.5,.182).z&&end.z<point(.5,.860).z
      &&left<shooterSpawn.x-table.ballRadius&&right>shooterSpawn.x+table.ballRadius
      &&end.y<2*table.ballRadius+.020;
    return !crossesLowShooterLane&&!tracks.some(other=>sampleTrack(other).some((p,i)=>Math.abs(p.z-end.z)<other.width/2+.004&&p.x>left-other.width/2&&p.x<right+other.width/2&&!(other.id===s.trackId&&Math.abs(i-s.sampleIndex!)<6)&&end.y>=p.y-.005&&end.y<p.y+table.ballRadius*2+.005));
  });
});
export const supportBeams=rampSupports.map(s=>({id:s.id+':beam',a:{...s.pos,y:s.height},b:s.attach!,radius:.0012}));
export const geometry:TableGeometry={
  dimensions:table,point,tracks,banks,supportBeams,
  bumperShape:{radius:.017,height:.036},
  surfaces:[
    // Adjacent floor strips share one top plane. The former overlapping boxes
    // double-solved a returned ball's ground contact and kicked it into a ramp bracket.
    {id:'playfield',pos:{x:(shooterFloorLeft-table.width/2)/2,y:-.014,z:-table.length*.093},halfExtents:{x:(shooterFloorLeft+table.width/2)/2,y:.014,z:table.length*.407},friction:.13,restitution:.05},
    {id:'shooter',pos:{x:(shooterFloorLeft+table.width/2)/2,y:-.014,z:point(.5,.445).z},halfExtents:{x:(table.width/2-shooterFloorLeft)/2,y:.014,z:table.length*.445},friction:.08,restitution:.05},
  ],
  // Force-based motor estimates: N·m/rad, N·m·s/rad and maximum N·m.
  // These are calibrated simulation estimates, not measured machine specifications.
  // Retain the drive calibrated at 73.5 mm for the 77.175 mm extension;
  // unloaded travel and actual loaded rebound are verified separately.
  flipperShape:{radius:.009,restAngles:[-.59,.59],activeAngles:[.42,-.42],limits:[[-.64,.48],[-.48,.64]],motorStiffness:1.620675,motorDamping:.02083725,motorTorque:.86821875,density:650,restitution:.55,friction:.66},
  // The closed leaf clears the side walls; an overlapping leaf could latch open
  // after the first launch and let the returning ball reach the plunger stop.
  // Monotone calibrated plunger speed (m/s). Weak launches can return naturally;
  // the existing normal/full speeds remain 4.1/4.4 m/s.
  shooter:{bounds:{minX:point(.9,.8).x,minZ:point(.9,.7).z},direction:{x:0,y:0,z:-1},speedCurve:[{power:.1,speed:.55},{power:.85,speed:4.1},{power:1,speed:4.4}],returnSpeed:.12,returnSettleTime:.25,stop:[point(.897,.860,.025),point(.967,.860,.025)],gate:{pos:point(shooterLaneU,.182,.048),yaw:.5,width:.036,height:.044,thickness:.0015,openAngle:1.4,density:800,stiffness:15,damping:1.5}},
  multiballSpawns:[{pos:point(.43,.38,.04),velocity:{x:-.175,y:0,z:1}},{pos:point(.53,.38,.04),velocity:{x:.175,y:0,z:1}},{pos:point(.63,.38,.04),velocity:{x:.35,y:0,z:1}}],
  drain:{minY:-.1,minZ:point(.5,.850).z,maxX:point(.89,.5).x,absoluteX:.40},
  solids:[...rampSupports,{id:'left-outlane-post',kind:'post',pos:point(.090,.682),radius:.006,height:.034,physical:{material:'rubber',restitution:.75,friction:.13}},{id:'right-outlane-post',kind:'post',pos:point(.880,.682),radius:.006,height:.034,physical:{material:'rubber',restitution:.75,friction:.13}},{id:'meowth-base',kind:'toy-base',targetId:'meowth',pos:point(.496,.235),radius:.0205,height:.040},{id:'pikachu-base',kind:'toy-base',pos:point(.800,.098,.081),radius:.026,height:.018}],
  bumpers,targets,flippers:flipperAnchors,flipperLength,
  rails:railDefinitions.map(r=>Object.assign(path(r.points.map(([u,v])=>[u,v,.027])),{id:r.id,physical:{material:'metal' as const,restitution:.42,friction:.10}})),
  slings:[Object.assign(path([[.252,.605,.018],[.266,.663,.018],[.306,.704,.018],[.252,.605,.018]]),{id:'left-sling' as const,physical:{material:'rubber' as const,restitution:.65,friction:.10},activeEdges:[2],activeContact:{material:'rubber' as const,restitution:.85,friction:.10,kick:.12,kickDirection:{x:.72,y:0,z:-.69}}}),Object.assign(path([[.716,.605,.018],[.702,.663,.018],[.657,.704,.018],[.716,.605,.018]]),{id:'right-sling' as const,physical:{material:'rubber' as const,restitution:.65,friction:.10},activeEdges:[2],activeContact:{material:'rubber' as const,restitution:.85,friction:.10,kick:.12,kickDirection:{x:-.72,y:0,z:-.69}}})],
  spawn:shooterSpawn,
  gates:[
    {id:'left-ramp:entry',route:'left-ramp',stage:'entry',direction:{x:0,y:0,z:-1},pos:point(.280,.322,.015),radius:.025,height:.020},
    {id:'left-ramp:exit',route:'left-ramp',stage:'exit',direction:{x:0,y:0,z:-1},pos:point(.199,.111,.062),radius:.025,height:.020},
    {id:'right-ramp:entry',route:'right-ramp',stage:'entry',direction:{x:0,y:0,z:-1},pos:point(.729,.294,.012),radius:.026,height:.018},
    {id:'right-ramp:exit',route:'right-ramp',stage:'exit',direction:{x:.7507135,y:0,z:-.6606279},pos:point(.885,.112,.074),radius:.028,height:.020},
    {id:'left-orbit:entry',route:'left-orbit',stage:'entry',direction:{x:0,y:0,z:-1},pos:point(.155,.361,.014),radius:.027,height:.014},
    {id:'left-orbit:exit',route:'left-orbit',stage:'exit',direction:{x:0,y:0,z:-1},pos:point(.137,.120,.014),radius:.025,height:.014},
    {id:'right-orbit:entry',route:'right-orbit',stage:'entry',direction:{x:0,y:0,z:-1},pos:point(.841,.362,.014),radius:.024,height:.014},
    {id:'right-orbit:exit',route:'right-orbit',stage:'exit',direction:{x:0,y:0,z:-1},pos:point(.865,.145,.014),radius:.025,height:.014},
  ],
};
