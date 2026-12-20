import {roofBox} from './rimava.js';
import {Color} from 'three';

// Súp. č. 59. Matching dark letters on the front and return in runs
// 25 and 43. Only legible text and the four stars are reproduced.
// Initials and the mark above them are not sharp enough to transcribe.
const ink=new Color('#40383c').toArray();
const strokes={
  H:'0006 4046 0343',O:'0006 0646 4640 4000',T:'0646 2620',
  E:'0006 0646 0343 0040',L:'0600 0040',W:'0610 1023 2330 3046',
  N:'0006 0640 4046',S:'0040 4043 4303 0306 0646',
};

export function hotel59Sign(builder,point,normal,centre,y){
  function line(a,b,c,d,w){
    const s=w/Math.hypot(c-a,d-b),x=(d-b)*s,z=(a-c)*s;
    const at=(u,v,r)=>point([centre+u+x*r,y+v+z*r,.038]);
    builder.addQuad('plasterClean',at(a,b,1),at(c,d,1),at(c,d,-1),at(a,b,-1),
      [0,0],[1,0],[1,1],[0,1],normal,ink);
  }
  for(const [text,step,h]of [['HOTEL',.302,.88],['WELLNESS',.298,0]]){
    for(let i=0;i<text.length;i++){
      const left=(i-(text.length-1)/2)*step-.102;
      for(const path of strokes[text[i]].split(' ')){
        const [a,b,c,d]=Array.from(path,Number);
        line(left+.051*a,h+.055*b,left+.051*c,h+.055*d,.033);
      }
    }
  }
  for(const x of [-.564,-.188,.188,.564]){
    const ray=i=>[x+.087*Math.sin(i*Math.PI*.4),.601+.087*Math.cos(i*Math.PI*.4)];
    for(let j=0;j<5;j++)line(...ray(j),...ray(j+2),.016);
  }
}

// Súp. č. 59 to 4620. The left edge of 2383_3 and the covered section
// of 2385_3 show opposite ends of this elevated link. Pass 43 resolves
// the two sides, ten verticals and the underside. Centre the measured
// 2.55 m width between the two frame origins (0.24 and 0.39 m offsets).
// Run the solid ends into the cadastral walls without stretching the bays.
export function hotel59Link(b,builder,base,grid){
  if(b.i!==2385||b.h!==7.43||b.p.length!==4||b.zbgis||b.square||b.ho?.length||
    b.p[3][0]!==-394.1||b.p[3][1]!==93.3||b.p[0][0]!==-413.9||b.p[0][1]!==70)return;
  const [x,z]=b.p[3],[a,c]=b.p[0],L=Math.hypot(a-x,c-z);
  const dx=(a-x)/L,dz=(c-z)/L,frame={x,z,dx,dz};
  const at=(u,v)=>[x+dx*u-dz*v,z+dz*u+dx*v];
  const rect=(l,r,s,t)=>[at(l,s),at(l,t),at(r,t),at(r,s)];
  const side=new Color('#b3bcc4').toArray(),rim=new Color('#909ba6').toArray();
  const box=(l,r,s,t,lo,hi,col=side)=>
    roofBox(builder,frame,(l+r)/2,(s+t)/2,base+lo,base+hi,r-l,t-s,'plasterClean',col);
  const left=3.69,right=6.24,end=6.335;
  box(left,right,-.01,end,3.63,4.35);
  box(left,right,-.01,end,6.54,7.37);
  box(left,right,-.01,1.58,4.35,6.54);
  box(left,right,5.75,end,4.35,6.54);
  grid?.addCeiling?.(rect(left,right,0,end),base+3.63);
  // Only the four piers obstruct vehicles. The street continues under
  // the slab. The colour of the partly shaded end panels is approximate.
  for(const u of [3.95,5.97])for(const v of [.26,6.03]){
    box(u-.17,u+.17,v-.17,v+.17,-.37,3.63);
    grid?.addPolygon?.(rect(u-.17,u+.17,v-.17,v+.17));
  }
  for(const [u,dir] of [[left,-1],[right,1]]){
    const l=u-.08-dir*.025,r=l+.16;
    box(l,r,-.01,end,4.13,4.2,rim);
    box(l,r,-.01,end,6.54,6.62,rim);
    const normal=[dir*dx,0,dir*dz];
    const point=(v,h)=>{
      const [x,z]=at(u-.066*dir,v);
      return [x,base+h,z];
    };
    for(let i=0;i<5;i++){
      const v=1.625+1.02*i;
      box(l,r,v-.054,v+.054,4.35,6.54);
      if(i===4)break;
      const s=dir<0?v:v+1.02,t=dir<0?v+1.02:v;
      builder.addQuad('winGlassModern',point(s,4.35),point(t,4.35),point(t,6.54),point(s,6.54),
        [0,0],[1,0],[1,1],[0,1],normal);
    }
  }
}
