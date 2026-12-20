import {roofBox} from './rimava.js';

// Registered pass 9 on edge 2. The road slopes through 4.25 m, so
// reference the visible roof edge (raw Y=19.72) for the upper floors.
// The enclosed first 13 m align with the balcony fronts. Their red
// parapets are at V=+1.17, with the window frames at V=-.40 behind.
// The lowest two courses are screened by vegetation. Continue the
// measured rhythm there without extrapolating the projecting galleries.
export function galleries1724(b,builder,base,dem,schoolFace){
  const [[x,z],[a,c]]=b.p.slice(2);
  const L=Math.hypot(a-x,c-z),dx=(a-x)/L,dz=(c-z)/L;
  const room={x,z,dx,dz},plaster=[.72,.69,.59],deck=[.75,.73,.68],red=[.32,.031,.042];
  const left=12.95,pitch=5.99,right=left+pitch*6;
  const lower=b.h-7.61,cap=b.h-1.47;
  const point=(u,v)=>[x+dx*u-dz*v,z+dz*u+dx*v];
  const box=(l,r,s,t,d,e,rgb,key='plasterClean')=>
    roofBox(builder,room,(l+r)/2,(d+e)/2,base+s,base+t,r-l,e-d,key,rgb);
  const panel=(l,r,lo,hi,d,cells)=>schoolFace({...b,h:hi},'1724_2',builder,base,dem,
    undefined,point(l,d),point(r,d),{bottom:lo,cells,bands:[],color:plaster,omitFascia:true});
  // Closing returns between the recessed back wall and the two ends.
  const side=(u,s,t,d,e,sign)=>{
    const at=(v,y)=>{const [a,c]=point(u,v);return [a,base+y,c];};
    builder.addQuad('plasterClean',at(d,s),at(e,s),at(e,t),at(d,t),
      [0,0],[1,0],[1,1],[0,1],[dx*sign,0,dz*sign],plaster);
  };
  const lowerLights=[],leftLights=[],rearLights=[];
  const pane=(x,w,b,t,depth=.17)=>({x,w,b,t,depth,type:'light'});
  for(const rise of [0,3.04]){
    const s=lower+rise;
    for(const mid of [2.26,5.23,8.55,11.31]){
      lowerLights.push(pane(mid,2.18,s-5.01,s-3.32));
      leftLights.push(pane(mid,2.18,s+.86,s+2.03));
    }
    for(let i=0;i<6;i++){
      const u=i*pitch;
      lowerLights.push(pane(left+u+1.62,1.96,s-5.01,s-3.32),
        pane(left+u+4.22,2.23,s-5.01,s-3.32));
      rearLights.push(pane(u+1.62,1.96,s+.84,s+2.82,.12),
        pane(u+4.22,2.23,s+.25,s+2.82,.12));
    }
  }
  panel(0,L,-3,lower,0,lowerLights);
  panel(0,left,lower+.24,cap,1.15,leftLights);
  panel(left,right,lower+.24,cap,-.29,rearLights);
  side(0,lower+.24,cap,0,1.15,-1);
  side(left,lower+.24,cap,-.29,1.15,1);
  side(right,lower+.24,cap,-.29,1.14,-1);
  side(L,lower+.24,cap,0,1.14,1);
  const outer=(u,y)=>{const [a,c]=point(u,1.14);return [a,base+y,c];};
  builder.addQuad('plasterClean',outer(right,lower+.24),outer(L,lower+.24),outer(L,cap),outer(right,cap),
    [0,0],[1,0],[1,1],[0,1],[-dz,0,dx],plaster);
  box(0,L,lower,lower+.24,-.29,1.16,deck);
  box(left+.003,right-.003,lower+3.04,lower+3.28,-.29,1.16,deck);
  box(0,L,cap,b.h-.10,-.29,1.23,plaster);
  box(0,L,b.h-.10,b.h,-.29,1.31,[.28,.13,.09],'anthraciteMetal');
  for(const s of [lower,lower+3.04]){
    // The jambs sit just behind the slab. Only the end return is full depth.
    for(let i=1;i<=6;i++){
      const u=left+pitch*i;
      box(u-.57,u-.015,s+.24,s+3.04,-.29,.045,plaster);
    }
    box(left+.003,right-.003,s+.24,s+1.40,1.06,1.17,red);
    box(left+.003,right-.003,s+1.40,s+1.45,1.045,1.20,undefined,'anthraciteMetal');
  }
}

// Run 9, the end facing 3117. Its cornice is level with the gallery
// cornice (raw Y=19.72). The central opening has one deep upright at
// U=9.7 and the same recessed right reveal on both visible floors.
// The lower left jamb and sill repeat the upper module behind the trees.
// Leave the unseen lower floors and the isolated returns at 14–18 solid.
export function end1724(b,builder,base,dem,schoolFace){
  const [x,z]=b.p[3],[a,c]=b.p[0],L=Math.hypot(a-x,c-z);
  const frame={x,z,dx:(a-x)/L,dz:(c-z)/L};
  const cells=[0,3.04].map(drop=>({
    x:9.79,w:2.20,b:b.h-3.39-drop,t:b.h-1.74-drop,
    type:'light',depth:.54,mullions:[9.72],rail:[]
  }));
  if(!schoolFace(b,'1724_3',builder,base,dem,undefined,b.p[3],b.p[0],
    {cells,bands:[],color:[.72,.69,.59],omitFascia:true}))return false;
  // Two short vertical returns inside the eave up to raw Y=20.74.
  // Cross sections are estimates from three and five returns, respectively.
  for(const [u,v,w] of [[6.73,-.74,.17],[16.38,-.90,.24]])
    roofBox(builder,frame,u,v,base+b.h,base+b.h+1.02,w,w,'anthraciteMetal');
  return true;
}
