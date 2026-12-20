import {roof4509} from './roof4509.js';
import {treatmentSites} from './treatmentSites.js';
import {Vector3} from 'three';
import {rod} from './mastRod91.js';
import {sobotkaYards114} from './sobotkaYards114.js';
import {gardenRoofs} from './gardenRoofs.js';
import {industrialSites106} from './industrialSites106.js';
import {extraSites102} from './extraSites102.js';
import {localFacade47} from './retail47.js';

// The original polygons stay in the registry. Only replace their old
// extrusions on exactly the measured ring, including the street order.
const sites={
  1109:roof4509,
  ...treatmentSites,
  1041:{ring:[[-1360.9,367.8],[-1356.5,363.8],[-1367.1,351],[-1371.9,354.9]],h:2.03,render:garden},
  3263:{ring:[[626.1,902.6],[636.6,892],[632.3,887.8],[621.7,898.4]],h:0,render:island},
  3979:{ring:[[-877.2,-313.5],[-884.7,-318.6],[-897,-300.4],[-889.6,-295.1]],h:0,render:yard},
  ...extraSites102,
  ...industrialSites106,
  ...gardenRoofs,
  ...sobotkaYards114,
};
export function openSite102(b){
  const s=sites[b.i];
  if(!s || (s.west&&s.west!==b.west) || (b.c!==(s.c??'house') && (!s.raw||b.c!==s.raw)) || b.zbgis!==s.zbgis || b.ho?.length ||
     b.p?.length!==s.ring.length ||
     s.ring.some(([x,z],i)=>b.p[i][0]!==x || b.p[i][1]!==z))return null;
  return s;
}
export function renderOpenSite102(b,builder,dem,grid,mats){
  const site=openSite102(b);
  if(!site)return false;
  site.render(b,builder,dem,grid,mats);
  return true;
}

function frame(x,z,angle,builder,dem){
  const a=angle*Math.PI/180,dx=Math.cos(a),dz=Math.sin(a);
  const at=(u,v)=>[x+dx*u-dz*v,z+dz*u+dx*v];
  const point=(u,v,offset=0)=>{
    const [x,z]=at(u,v);
    return [x,dem.surfaceAt(x,z)+offset,z];
  };
  function patch(mat,l,r,b,t,h=0,tint){
    const nx=Math.ceil((r-l)/2.5),nz=Math.ceil((t-b)/2.5);
    for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
      const u=l+(r-l)*i/nx,v=b+(t-b)*j/nz;
      const a=l+(r-l)*(i+1)/nx,c=b+(t-b)*(j+1)/nz;
      builder.addQuad(mat,point(u,v,h),point(u,c,h),point(a,c,h),point(a,v,h),
        [u/4,v/4],[u/4,c/4],[a/4,c/4],[a/4,v/4],[0,1,0],tint);
    }
  }
  return {at,point,patch};
}

function garden(b,builder,dem,grid){
  const {at,patch}=frame(-1364.1,359.375,-40,builder,dem);
  // A single transverse brown wall between bare garden and driveway.
  // The hardstand ends at the neighbouring house, not a second dwelling.
  patch('parkLawn',-3.1,3.06,-8.4,2.44,0,[.84,.65,.42]);
  patch('sidewalk',-7.94,3.75,2.44,8.48);
  const start=at(-8.57,2.23),end=at(4.84,2.56),L=Math.hypot(end[0]-start[0],end[1]-start[1]);
  const wall=localFacade47({p:[start,end]},0,builder,0);
  // Follow the measured rise along the lot line. The narrow cap and
  // post sections are estimates within the width of the return band.
  for(let i=0;i<8;i++){
    const l=L*i/8,r=L*(i+1)/8;
    const h=dem.surfaceAt(...wall.at((l+r)*.5,0))+2.03;
    wall.box(l,r,h-2.37,h-.065,-.076,.076,[.29,.19,.145]);
    wall.box(l,r,h-.065,h,-.098,.098,[.18,.13,.10]);
  }
  grid.addPolygon([wall.at(0,-.076),wall.at(0,.076),wall.at(L,.076),wall.at(L,-.076)]);
}

function island(b,builder,dem){
  const {patch,point}=frame(629.175,895.2,45,builder,dem);
  // Slab parking and the low grass island. Vehicle returns represent
  // parked cars on the survey date and must not become permanent walls.
  const l=-3.03,r=2.86,a=-7.55,c=7.44;
  patch('sidewalk',-9.2,l,-12.5,12.5);
  patch('sidewalk',r,12.9,-12.5,12.5);
  patch('sidewalk',l,r,-12.5,a);
  patch('sidewalk',l,r,c,12.5);
  patch('parkLawn',l,r,a,c,.078);
  // A shallow, traversable curb on all four sides.
  const corners=[[l,a],[r,a],[r,c],[l,c]];
  for(let i=0;i<4;i++){
    const [u,v]=corners[i],[x,z]=corners[(i+1)%4],n=Math.ceil(Math.hypot(x-u,z-v)/1.4);
    for(let k=0;k<n;k++){
      const p=point(u+(x-u)*k/n,v+(z-v)*k/n,.046);
      const q=point(u+(x-u)*(k+1)/n,v+(z-v)*(k+1)/n,.046);
      rod(builder,new Vector3(...p),new Vector3(...q),.103,[.53,.50,.46]);
    }
  }
}

// Cables crossing #3979 lead to the loading bay of #4104 and to the
// next supports along the street. Centres and sag from separate SRF1
// height bands. Cross sections, insulator spacing and colours estimated.
const supports=[[3.97,-39.61,8.45,6.70],[6.08,-1.36,8.70,7.32],[6.88,37.81,7.60,5.82]];
const dips=[[.612,.583,.587,.413,.281,.989],[.639,.601,.643,.505,.383,1.17]];
function world(u,v,h){
  const a=.8290375726,c=.5591929035;
  return [-887.125+a*u-c*v,h-2.51,-306.9+c*u+a*v];
}
export function siteLine102(i,t){
  if(i>=12){
    const u=6.08+((i===12?-15.56:-18.99)-6.08)*t;
    return i===12 ?
      world(u,.717465*u-5.554671,(.017955*u+.220071)*u+5.144009):
      world(u,1.624641*u-11.506706,(.010915*u+.162927)*u+5.960164);
  }
  const span=i<6?0:1,lane=i%6;
  const [u,v,p,q]=supports[span],[x,z,a,b]=supports[span+1];
  const d=[-.46,-.24,.24,.52,.06,.20][lane];
  const y=lane<4?p+(a-p)*t:q+(b-q)*t+(lane===4?-.07:.07);
  return world(u+(x-u)*t+d,v+(z-v)*t,y-4*dips[span][lane]*t*(1-t));
}
function yard(b,builder,dem,grid){
  const {at,patch}=frame(-887.125,-306.9,34,builder,dem);
  patch('sidewalk',-4.55,4.54,-11.05,-6.5);
  patch('roadPlain',-4.55,4.54,-6.5,11.06);
  const metal=[.28,.27,.25],wire=[.022,.025,.032];
  const bar=(a,b,d,tint)=>rod(builder,new Vector3(...a),new Vector3(...b),d,tint);
  for(const [u,v,p,q] of supports){
    const [x,z]=at(u,v);
    bar([x,dem.heightAt(x,z)-.1,z],world(u,v,p+.09),.235,metal);
    bar(world(u-.64,v,p),world(u+.64,v,p),.072,metal);
    bar(world(u,v,q),world(u+.27,v,q),.067,metal);
    bar(world(u+.06,v,q),world(u+.06,v,q-.09),.063,metal);
    bar(world(u+.20,v,q),world(u+.20,v,q+.09),.063,metal);
    grid.addPolygon([at(u-.12,v-.12),at(u-.12,v+.12),at(u+.12,v+.12),at(u+.12,v-.12)]);
  }
  for(let i=0;i<14;i++){
    if(i>11)bar(world(6.08,-1.36,i===12?7.15:7.35),siteLine102(i,0),.055,metal);
    for(let k=0;k<12;k++)bar(siteLine102(i,k/12),siteLine102(i,(k+1)/12),.027,wire);
  }
}
