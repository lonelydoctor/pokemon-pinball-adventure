import {assetUrl} from './runtimeAssets';
import * as THREE from 'three';
import type { TableGeometry } from './geometry';
import type { Vec } from './types';

// Ordinary clipped texture meshes preserve the original photograph's unoccluded print.
// Geometry masks remove baked hardware; the reconstructed print is visible only below
// those masks. No screenshot/raster is edited, stretched into hardware, or used as a toy.
export function addOriginalPrintRegions(scene:THREE.Scene,layout:TableGeometry,anisotropy:number){
  const texture=new THREE.TextureLoader().load(assetUrl('/assets/playfield.webp'));texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=anisotropy;
  const material=new THREE.MeshStandardMaterial({map:texture,roughness:.7,metalness:0});
  const p=layout.point;
  const paths=layout.tracks.map(t=>({points:t.points,width:t.width}));
  // Source-photo upper loop precedes the shared physical clearance calibration.
  paths.push({width:.057,points:[[.710,.325],[.738,.277],[.772,.215],[.811,.147],[.842,.112],[.848,.086],[.806,.070],[.750,.078],[.716,.101],[.688,.140],[.681,.183],[.689,.213],[.662,.255],[.656,.283],[.693,.307],[.763,.335],[.824,.365],[.851,.399],[.837,.445],[.847,.475],[.821,.508],[.784,.540],[.760,.578],[.758,.634],[.755,.659]].map(([u,v])=>p(u,v))});
  const segmentDistance=(v:Vec,a:Vec,b:Vec)=>{const x=b.x-a.x,z=b.z-a.z,t=THREE.MathUtils.clamp(((v.x-a.x)*x+(v.z-a.z)*z)/(x*x+z*z||1),0,1);return Math.hypot(v.x-a.x-t*x,v.z-a.z-t*z);};
  const polyContains=(v:Vec,path:Vec[])=>{let inside=false;for(let i=0,j=path.length-1;i<path.length;j=i++){const a=path[i],b=path[j];if((a.z>v.z)!==(b.z>v.z)&&v.x<(b.x-a.x)*(v.z-a.z)/(b.z-a.z)+a.x)inside=!inside;}return inside;};
  const ellipse=(v:Vec,u:number,w:number,rx:number,rz:number)=>{const center=p(u,w);return ((v.x-center.x)/rx)**2+((v.z-center.z)/rz)**2<1;};
  const flippers=[ [p(.339,.769),p(.430,.801)], [p(.621,.769),p(.530,.801)] ];
  const blocked=(v:Vec,u:number,w:number)=>{
    if(u<.063||u>.933||w<.042||w>.943)return true;
    if(ellipse(v,.496,.179,.063,.052)||ellipse(v,.800,.095,.065,.051)||ellipse(v,.188,.076,.032,.026))return true;
    if(layout.bumpers.some(b=>Math.hypot(v.x-b.x,v.z-b.z)<.027))return true;
    if(paths.some(t=>t.points.some((b,i)=>i>0&&segmentDistance(v,t.points[i-1],b)<t.width/2+.010)))return true;
    if(layout.rails.some(path=>path.some((b,i)=>i>0&&segmentDistance(v,path[i-1],b)<.005)))return true;
    if(layout.slings.some(path=>polyContains(v,path)||path.some((b,i)=>i>0&&segmentDistance(v,path[i-1],b)<.014)))return true;
    if(flippers.some(([a,b])=>segmentDistance(v,a,b)<.012))return true;
    if(layout.targets.some(t=>{const dx=v.x-t.pos.x,dz=v.z-t.pos.z;return Math.abs(dx*Math.cos(t.yaw)-dz*Math.sin(t.yaw))<t.width/2+.003&&Math.abs(dx*Math.sin(t.yaw)+dz*Math.cos(t.yaw))<.009;}))return true;
    // The two apron trough lips and shooter mechanism are actual raised metal parts.
    if(w>.723&&w<.786&&(u<.199||u>.783))return true;
    if(u>.888&&w>.71)return true;
    if(w<.145&&u>.28&&u<.43)return true;
    return false;
  };
  const columns=180,rows=340,vertices:number[]=[],uv:number[]=[],indices:number[]=[];
  for(let row=0;row<=rows;row++)for(let col=0;col<=columns;col++){const u=col/columns,v=row/rows,point=p(u,v,.00015);vertices.push(point.x,point.y,point.z);uv.push(u,1-v);}
  for(let row=0;row<rows;row++)for(let col=0;col<columns;col++){
    const u=(col+.5)/columns,v=(row+.5)/rows;if(blocked(p(u,v),u,v))continue;
    const a=row*(columns+1)+col,b=a+1,c=a+columns+1,d=c+1;indices.push(a,c,b,b,c,d);
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();
  const mesh=new THREE.Mesh(g,material);mesh.name='original-unoccluded-print';mesh.receiveShadow=true;scene.add(mesh);
}
