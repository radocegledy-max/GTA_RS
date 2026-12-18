import {Color} from 'three';
import {roofBox} from './rimava.js';

// A. Markuša 572/32. The dark strip in the GKÚ/NLC orthophoto matches
// a free-standing south-facing slope inside the white deck. The SRF1
// section gives its upper edge at 8.30 m and near-45 degree inclination.
// Module joints, finish and support layout are estimates, not evidence
// of a particular type of photovoltaic or solar thermal collector.
const edge=[[-331.6,-1007.1],[-340.7,-1008.7],[-342.6,-998.1],[-333.4,-996.4]];
const color=h=>new Color('#'+h).toArray();
const plate=color('344861'),rim=color('a3a8b0'),slate=color('4d5966');
const frame={x:-341.3691,z:-1000.8604,dx:.96467,dz:.26346119};
const pitch=.99572,depth=1.44/pitch,scale=Math.hypot(1,pitch);

export function markusaArray75(b,builder,top){
  if(b.i!==5077||b.c!=='house'||b.zbgis||b.west||b.ho?.length||b.airborneRoof||
    b.rf?.m!=='hip'||b.roof54?.crest!==6.69||b.sectionEave!==6.26||
    b.p?.length!==4||!edge.every(([x,z],i)=>b.p[i][0]===x&&b.p[i][1]===z))return;
  const {x,z,dx,dz}=frame;
  const base=top-6.26;
  const at=(u,d,y)=>[x+dx*u+dz*d,base+6.86+pitch*d+y,z+dz*u-dx*d];
  const normal=[-dz*pitch/scale,1/scale,dx*pitch/scale];
  const quad=(a,c,d,e,n,col,w,h)=>builder.addQuad('anthraciteMetal',a,c,d,e,
    [0,0],[w,0],[w,h],[0,h],n,col);
  const a=at(0,0,0),b1=at(8,0,0),c=at(8,depth,0),d=at(0,depth,0);
  const A=at(0,0,-.074),B=at(8,0,-.074),C=at(8,depth,-.074),D=at(0,depth,-.074);

  quad(A,D,C,B,normal.map(x=>-x),slate,depth*scale,8);
  quad(A,B,b1,a,[-dz,0,dx],slate,8,.074);
  quad(C,D,d,c,[dz,0,-dx],slate,8,.074);
  quad(D,A,a,d,[-dx,0,-dz],slate,depth*scale,.074);
  quad(B,C,c,b1,[dx,0,dz],slate,depth*scale,.074);
  // Coplanar infill between the two rails and nine narrow seams.
  // Shared coordinates keep each module seated without duplicate faces.
  const strip=(left,right,low,high,tint)=>quad(
    at(left,low,0),at(right,low,0),at(right,high,0),at(left,high,0),
    normal,tint,right-left,(high-low)*scale);
  strip(0,8,0,.023,rim);
  strip(0,8,depth-.023,depth,rim);
  for(let i=0;i<=8;i++){
    strip(Math.max(i-.014,0),Math.min(8,i+.014),.023,depth-.023,rim);
    if(i<8)strip(i+.014,i+1-.014,.023,depth-.023,plate);
  }
  for(const d of [.12,depth-.12]){
    const y=base+6.86+d*pitch-.074;
    roofBox(builder,frame,4,-d,y-.09,y+.04,7.86,.074,'anthraciteMetal',slate);
    for(const u of [.31,2.14,4,5.86,7.69])
      roofBox(builder,frame,u,-d,base+6.678,y-.052,.066,.075,'anthraciteMetal',slate);
  }
}
