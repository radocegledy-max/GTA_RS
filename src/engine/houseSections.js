import {closeDukel2770} from './dukel2770.js';
import {houseUpper49} from './houseSections49.js';
import {houseUpper48} from './houseSections48.js';
import {Color} from 'three';
import {houseSections63 as sections,bottovaDetails63} from './bottova63.js';

// Local [left,sill,right,head] in metres, read along each wall in the
// registered SRF1 cloud. Null means no visible doorway on that edge.
const fronts = {
  5473: {7:[5.24,[
    [1.55,1.15,3.37,3.04],[4.58,1.18,7.01,3.05],
    [11.77,1.15,14.07,3.06],[15.48,1.15,17.90,3.07],
    [19.10,1.16,21.44,3.07],
  ],9.47]},
  4905: {4:[5.10,[
    [.22,2.52,1.69,4.54],[2.98,2.50,4.03,4.48],
    [6.45,2.48,7.69,4.52],[9.03,2.66,10.36,4.49],
  ],null]},
  2141: {4:[5.35,[[6.17,1.06,8.35,5.02],[11.03,1.11,12.85,5.03]],null]},
  2825: {1:[5.90,[[1.71,1.92,3.83,3.81],[7.33,1.90,8.99,3.73]],null]},
};

export function prepareHouseSections(models) {
  for (const b of models) {
    const s = sections[b.i];
    if (!s || b.c!=='house' || b.zbgis || b.square) continue;
    b.h=s.h;
    b.sectionEave=s.h;
    b.sectionWindows=fronts[b.i];
    // Median SRF1 colour on the two wall bands at 3.67–4.88 m, away
    // from the grey-blue central entrance and the dark window frames.
    if (b.i===5473) b.sectionPaint={7:'#9d4238'};
    b.rf={m:'hip',e:b.p};
    b.surveyRidge=s.crest;
    b.rise=s.crest-s.h;
    if (s.h!==s.previous[0] || !b.estimate) {
      b.calibrated=false;
      b.estimate={source:'scan',h:s.h};
    }
  }
}

function triangle(builder,key,rgb,a,b,c,steepMaterial=null) {
  const x=b[0]-a[0], y=b[1]-a[1], z=b[2]-a[2];
  const u=c[0]-a[0], v=c[1]-a[1], w=c[2]-a[2];
  // Fix one UV frame to the plane's horizontal and uphill directions.
  const det=x*w-z*u;
  if (Math.abs(det)<1e-8) return;
  const gx=(y*w-z*v)/det, gz=(x*v-y*u)/det;
  const tilt=Math.hypot(gx,gz);
  if(steepMaterial && tilt>12){key=steepMaterial;rgb=undefined;}
  const uv=([px,py,pz])=>tilt<1e-6 ? [px/3.2,pz/3.2] :
    [(px*gz-pz*gx)/(3.2*tilt),py*Math.hypot(1,tilt)/(3.2*tilt)];
  builder.addTri(key,a,b,c,uv(a),uv(b),uv(c),[0,1,0],rgb,true);
}

// Close the variable-height gables above the existing wall perforations.
// Edge subdivision uses the exact vertices of the fitted ridge mesh.
export function closeGables(b,yTop,builder,vertices,walls,ironPool,eaves=null) {
  const fallback=new Color(b.x||'#eae2d2').toArray();
  for (const [j,[x,z]] of b.p.entries()) {
    const [a,c]=b.p[(j+1)%b.p.length],len=Math.hypot(a-x,c-z);
    if(len<.01)continue;
    const tx=(a-x)/len,tz=(c-z)/len,normal=[-tz,0,tx];
    const wall=walls?.[j];
    const uv=(t,y)=>[t/4.2,(y-yTop+b.h)/4.2];
    const cuts=[];
    for(const point of vertices) {
      const dx=point[0]-x,dz=point[2]-z,t=dx*tx+dz*tz;
      if(Math.abs(dx*tz-dz*tx)<.00002 && t>=-.00002 && t<=len+.00002) cuts.push([t,point]);
    }
    cuts.sort((p,q)=>p[0]-q[0]);
    for(let i=1;i<cuts.length;i++) {
      const [l,p]=cuts[i-1],[r,q]=cuts[i];
      if(r-l<.00001)continue;
      if(wall?.parts73){
        for(const [m,n,lift] of wall.parts73){
          const u=Math.max(l,m),v=Math.min(r,n),y=yTop+lift;
          if(v-u<.00001)continue;
          const on=t=>[p[0]+(q[0]-p[0])*(t-l)/(r-l),p[1]+(q[1]-p[1])*(t-l)/(r-l),p[2]+(q[2]-p[2])*(t-l)/(r-l)],e=on(u),f=on(v);
          if(Math.max(e[1],f[1])>y+.001)builder.addQuad('plasterClean',[e[0],y,e[2]],[f[0],y,f[2]],f,e,
            uv(u,y),uv(v,y),uv(v,f[1]),uv(u,e[1]),normal,wall.tint??fallback);
        }
      }else if(Math.max(p[1],q[1])>yTop &&
         !wall?.cutStrip?.(l,r,yTop,p[1],q[1]) &&
         !houseUpper49(b,j,l,r,yTop,p[1],q[1],builder,wall?.tint??fallback) &&
         !(b.i===1155 && houseUpper48(b,j,l,r,yTop,p[1],builder,wall?.tint??fallback))) {
        builder.addQuad('plasterClean',[p[0],yTop,p[2]],[q[0],yTop,q[2]],q,p,
          uv(l,yTop),uv(r,yTop),uv(r,q[1]),uv(l,p[1]),normal,wall?.tint??fallback);
      }
      if(!wall?.exposed || len<=.7 || eaves?.has73?.(j,l,r))continue;
      // Take the fascia and pipe endpoint from the actual roof contour.
      // A horizontal gutter at the source wall datum can cut across a gable.
      const offset=([px,py,pz],d,h)=>[px-tz*d,py+h,pz+tx*d];
      builder.addQuad('anthraciteMetal',offset(p,.055,-.11),offset(q,.055,-.11),
        offset(q,.055,0),offset(p,.055,0),[0,0],[1,0],[1,1],[0,1],normal);
      builder.addQuad('anthraciteMetal',offset(p,.055,0),offset(q,.055,0),q,p,
        [0,0],[1,0],[1,1],[0,1],[0,1,0]);
      const u=len-.11;
      if(ironPool && wall.street && len>=4 && b.h>2.65 && l<=u && u<r) {
        const height=b.h+p[1]-yTop+(q[1]-p[1])*(u-l)/(r-l);
        ironPool.pushBox(x+tx*u-tz*.053,yTop-b.h+height*.5,z+tz*u+tx*.053,
          .065,height-.18,.07,Math.atan2(-tz,tx));
      }
    }
  }
}

function dormers(b,yTop,builder,key,rgb) {
  const [x,z]=b.p[7],[a,c]=b.p[0],len=Math.hypot(a-x,c-z);
  const tx=(a-x)/len,tz=(c-z)/len;
  const pt=(s,y,d)=>[x+tx*s-tz*d,yTop+y,z+tz*s+tx*d];
  const out=[-tz,0,tx];
  const finish=new Color('#4c597a').toArray();
  const bottom=Math.min(-.1,.36-b.h);
  builder.addQuad('plasterClean',pt(7.6,bottom,.012),pt(11.25,bottom,.012),
    pt(11.25,-.11,.012),pt(7.6,-.11,.012),[0,0],[.5,0],[.5,1],[0,1],out,finish);
  // Cintorínska 715/2A. Six dark framed openings in the pitched roof.
  // Distances are relative to the 5.24 m wall head. Each cheek runs back
  // past the sloping roof; the front glazing stays outside the slope.
  for(const u of [2.28,5.93,9.48,13.07,16.69,20.26]) {
    const face=(material,l,r,h,t,d)=>builder.addQuad(material,pt(u+l,h,d),pt(u+r,h,d),
      pt(u+r,t,d),pt(u+l,t,d),[0,0],[1,0],[1,1],[0,1],out);
    face('plasterClean',-.94,.94,.18,1.78,.075);
    face('winGlassModern',-.82,.82,.39,1.55,.09);
    for(const f of [-.84,-.31,.31,.84]) face('trimWhite',f-.035,f+.035,.34,1.59,.135);
    for(const y of [.34,1.56]) face('trimWhite',-.87,.87,y,y+.07,.142);
    builder.addTri('plasterClean',pt(u-.94,1.78,.075),pt(u+.94,1.78,.075),pt(u,2.15,.075),
      [0,0],[1,0],[.5,.4],out);
    for(const sign of [-1,1]) {
      const p=u+sign*.94;
      builder.addQuad('anthraciteMetal',pt(p,.18,.075),pt(p,.18,-3.35),pt(p,1.78,-3.35),pt(p,1.78,.075),
        [0,0],[1,0],[1,1],[0,1],[sign*tx,0,sign*tz]);
      const edge=u+sign*1.07;
      const p0=pt(edge,1.72,.23),p1=pt(edge,1.72,-4.18),p2=pt(u,2.15,-4.18),p3=pt(u,2.15,.23);
      triangle(builder,key,rgb,p0,p1,p2);
      triangle(builder,key,rgb,p0,p2,p3);
    }
  }
}

export function renderHouseSection(b,yTop,builder,key,rgb,walls,ironPool) {
  const s=b.balconyEnd66?b.roof46:sections[b.i]??b.roof46;
  if (!s || !b.sectionEave || b.c!=='house') return false;
  const vertices=s.v.map(([x,z,y])=>[x,yTop+(y-s.h),z]);
  // The raised street end at Jarná 9 has two stucco cheeks.
  const steep=b.i===5036&&b.cloudRoof90===s?'roofFlatWhite':
    (b.i===828||b.i===1155||b.i===1703||b.i===2848?'plasterClean':null);
  for(const [a,d,c] of s.t){
    const deck=b.i===2770&&s.terrace&&[a,d,c].every(i=>s.terrace.includes(i));
    triangle(builder,deck?'roofBitumen':key,deck?undefined:rgb,vertices[a],vertices[d],vertices[c],steep);
  }
  if(b.i===2770&&s.terrace)closeDukel2770(b,builder,vertices);
  if(b.i===2141)bottovaDetails63(b,builder,yTop-b.h,vertices,walls);
  closeGables(b,yTop,builder,vertices,walls,ironPool);
  if(b.i===5473)dormers(b,yTop,builder,key,rgb);
  return true;
}

export {triangle as housePitch62};
