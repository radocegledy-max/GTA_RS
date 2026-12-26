// v83: round and eight-sided corner turrets of five houses. The scan had been
// read as one roof over the whole plan, so the corner became a tall gable.
// Centre, radius, eave and the outline of the cap come from the airborne scan
// (DMP 1.0 / DMR 5.0, ÚGKK SR, CC BY 4.0), the paint, the windows and the
// number of sides from the owner's street views of 2026. In metres:
//   at    centre, r radius of the wall, n sides, turn first corner in degrees
//   y     wall from, to above the street; c paint, mat covering as in halls79.js
//   foot  [top, paint, mat]; band [from, to, out, paint] rings around the wall
//   move  corners of the plan that lie on the round
//   win   [from, to, width, angles…] windows, angle from east towards south
//   cap   [radius, height] from the eave to the peak, spire height of the point
// Regenerate the main roofs with scripts/veze83/.
import {Color} from 'three';
import mean from '../data/roof-albedo.json' with {type:'json'};
import data from '../data/turrets83.json' with {type:'json'};
import {tint74} from './houses74.js';
import {cover} from './roofs81a.js';

const lin=hex=>new Color(hex).toArray();
const SKIN={plaster:['plaster79',4.2,4.2],stone:['stone79',2.4,1.2]};
export const turrets83=data.turrets;

export function drawTurrets83(models,builder,pools,grid){
  let n=0;
  for(const b of models){
    const q=b.partOf==null&&data.turrets[b.i];
    if(q&&b.turret83){turret(q,b.yg+.14,builder,pools);n++;
      if(q.move)grid?.addPolygon(Array.from({length:q.n},(_,k)=>{const a=((q.turn??0)+k*360/q.n)*Math.PI/180;return [q.at[0]+q.r*Math.cos(a),q.at[1]+q.r*Math.sin(a)];}));}
  }
  return n;
}

export function useTurrets83(models){
  let n=0;
  for(const b of models){
    const q=data.turrets[b.i];
    if(!q||b.partOf!=null||!b.p||b.p.length!==q.np)continue;
    // The plain roof behind the turret, fitted without the cells of the turret.
    const roof=data.roofs[b.i];
    if(roof&&Math.hypot(b.p[0][0]-roof.p0[0],b.p[0][1]-roof.p0[1])>.02)continue;
    // The corners of the plan that made the round are drawn in, so that wall,
    // roof and eave of the house end inside the turret.
    if(q.move)b.p=b.p.map(([x,z],i)=>q.move.includes(i)?[q.at[0]+(x-q.at[0])*.4,q.at[1]+(z-q.at[1])*.4]:[x,z]);
    if(roof)cover(b,roof);
    b.turret83=true;n++;
  }
  return n;
}

function turret(q,y0,builder,{glass,frame}){
  const [X,Z]=q.at,round=q.n>8,step=Math.PI*2/q.n,first=(q.turn??0)*Math.PI/180;
  const P=(a,r,y)=>[X+r*Math.cos(a),y0+y,Z+r*Math.sin(a)];
  // A ring of flat sides; round ones are shaded across the edges.
  const ring=(r0,y1,r1,y2,key,su,sv,rgb)=>{
    const slope=Math.hypot(y2-y1,r0-r1)||1,out=(y2-y1)/slope,up=(r0-r1)/slope;
    let v0=y1/sv,v1=v0+slope/sv;
    for(let k=0;k<q.n;k++){
      const a=first+(k+1)*step,c=first+k*step,m=(a+c)/2,u=(q.n-k)*step*q.r/su,w=step*q.r/su;
      const N=[Math.cos(m)*out,up,Math.sin(m)*out];
      if(r1<.01)builder.addTri(key,P(a,r0,y1),P(c,r0,y1),P(m,0,y2),[u,v0],[u+w,v0],[u+w/2,v1],N,rgb);
      else builder.addQuad(key,P(a,r0,y1),P(c,r0,y1),P(c,r1,y2),P(a,r1,y2),[u,v0],[u+w,v0],[u+w,v1],[u,v1],N,rgb);
    }
  };
  const wall=(r,lo,hi,hex,mat='plaster')=>{const [key,su,sv]=SKIN[mat];ring(r,lo,r,hi,key,su,sv,mat==='plaster'?tint74(hex):lin(hex).map(v=>v*1.25));};
  wall(q.r,q.y[0],q.y[1],q.c);
  if(q.foot)wall(q.r+.05,-1,q.foot[0],q.foot[1],q.foot[2]);
  for(const [lo,hi,out,hex] of q.band??[]){
    wall(q.r+out,lo,hi,hex);
    ring(q.r+out,hi,q.r,hi+.02,'plaster79',4.2,4.2,tint74(hex));
    ring(q.r,lo-.02,q.r+out,lo,'plaster79',4.2,4.2,tint74(hex));
  }
  // Soffit and the board under the eave, then the cap.
  const key=q.key??'roofTerra',rgb=lin(q.roof).map((v,i)=>v/mean[key][i]),dark=lin(q.roof).map((v,i)=>v*.5/mean[key][i]);
  const [er,ey]=q.cap[0];
  ring(q.r-.02,ey-.1,er,ey-.1+.001,'plaster79',4.2,4.2,tint74(q.trim??q.c));
  ring(er,ey-.1,er,ey,key,1.6,1.6,dark);
  for(let k=1;k<q.cap.length;k++)ring(...q.cap[k-1],...q.cap[k],key,1.6,1.6,rgb);
  if(q.spire){
    const top=q.cap.at(-1)[1];
    for(const [r0,h0,r1,h1] of [[.09,-.15,.05,.25],[.05,.25,.13,.38],[.13,.38,.04,.52],[.04,.52,0,q.spire]])ring(r0,top+h0,r1,top+h1,key,1.6,1.6,dark);
  }
  for(const [lo,hi,w,...angles] of q.win??[])for(const deg of angles){
    const a=deg*Math.PI/180,rot=Math.atan2(Math.cos(a),Math.sin(a));
    // The pane stands on the chord, so its edges do not sink into the wall.
    const d=round?q.r:q.r*Math.cos(step/2),t=[Math.sin(a),-Math.cos(a)],y=y0+(lo+hi)/2,h=hi-lo;
    const at=(s,o)=>[X+Math.cos(a)*(d+o)+t[0]*s,Z+Math.sin(a)*(d+o)+t[1]*s];
    const put=(pool,s,o,yy,sx,sy)=>{const [x,z]=at(s,o);pool?.pushBox(x,yy,z,sx,sy,.05,rot);};
    put(glass,0,.0,y,w,h);
    for(const s of [-w/2,w/2,...(w>.95?[0]:[])])put(frame,s,.03,y,.07,h+.07);
    for(const v of [lo,hi])put(frame,0,.03,y0+v,w+.07,.07);
  }
}
