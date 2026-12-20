import section from '../data/hatvaniho103.json' with {type:'json'};

// I. Hatvaniho 584/8. The 3.8 m atlas crop stops in the ground floor.
// SRF1 pass 36 resolves the cornices, upper openings and street pitch.
// The rear wing and opposite pitch are inferred from the 2024 GKÚ/NLC
// orthophoto, the registered ring and the measured front pitch.
export function prepareHatvaniho103(models){
  for(const b of models){
    if(b.i!==4572 || b.c!=='house'||b.zbgis||b.square||b.west||b.airborneRoof||
       b.ho?.length||b.sectionEave||b.roof46||b.roofMesh44||b.roofMesh45||
       b.h!==section.previous||b.p.length!==section.edges||
       !b.p.every(([x,z])=>section.v.some(([u,v])=>Math.hypot(u-x,v-z)<.00001)))continue;
    b.h=b.sectionEave=section.h;
    b.rf={m:'hip',e:b.p};
    b.surveyRidge=section.crest;
    b.rise=section.crest-b.h;
    b.calibrated=false;
    b.estimate={source:'scan',h:b.h};
    b.roof46=section;
    b.hatvaniho103=true;
  }
}

// Three small skylights on the street slope coincide with cooler SRF1
// patches. Two further apertures are visible on the rear wing in plan.
// Do not infer openings on the party walls from these roof details.
export function hatvanihoLights103(b,builder,top){
  if(!b.hatvaniho103||b.roof46!==section)return;
  const dx=.7313537016,dz=-.6819983601,base=top-section.h;
  const frame=[.125,.136,.152],edge=[.58,.53,.49],glass=[.23,.29,.34];
  function light(u,v,front){
    const gx=front ? .529 : 0,gz=front ? -.0342 : -.53;
    const c=front?17.332:12.05;
    const center=(x,z,h)=>[-511.1125+x*dx-z*dz,base+c+gx*x+gz*z+h,-237.1375+x*dz+z*dx];
    const point=(s,t,h)=>front?center(u+t,v+s,h):center(u+s,v+t,h);
    const roofNormal=[-gx*dx+gz*dz,1,-gx*dz-gz*dx],n=Math.hypot(...roofNormal);
    function face(l,r,s,t,low,h,tint){
      builder.addQuad('plasterClean',point(l,s,h),point(r,s,h),point(r,t,h),point(l,t,h),
        [0,0],[1,0],[1,1],[0,1],roofNormal.map(q=>q/n),tint);
      const corners=[[l,s],[r,s],[r,t],[l,t]];
      for(let j=0;j<4;j++){
        const [u,v]=corners[j],[a,c]=corners[(j+1)%4];
        const A=point(u,v,low),B=point(a,c,low),C=point(a,c,h),D=point(u,v,h);
        const dx=B[0]-A[0],dz=B[2]-A[2],d=Math.hypot(dx,dz),sign=front?-1:1;
        builder.addQuad('plasterClean',A,B,C,D,[0,0],[1,0],[1,1],[0,1],
          [sign*dz/d,0,-sign*dx/d],frame);
      }
    }
    face(-.454,.454,-.45,.45,-.012,.018,edge);
    face(-.405,.405,-.405,.405,.018,.036,frame);
    face(-.344,.344,-.352,.352,.036,.052,glass);
  }
  for(const [x,z] of [[-10.78,-3.45],[-10.52,-.57],[-10.22,2.79]])light(x,z,true);
  for(const x of [2.05,4.92])light(x,-.27,false);
}
