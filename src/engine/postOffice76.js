import {roofBox} from './rimava.js';

// Jánošíkova 1705/1. U,V are the registered frame of reviewedRoofs.
// Pass 43 resolves 20,20,15,15 projecting fins on the upper wing. Pass
// 25 confirms the short street face and most of the rear run. Some bays
// on the obscured short face follow the corresponding opposite face.
const plaster=[.535,.401,.284],light=[.626,.634,.636],infill=[.218,.108,.096];
const glass=[.149,.199,.285];
const metal='anthraciteMetal';

export function postUpperWing(box,lo,[l,r,n,f,top]){
  const u=(l+r)/2,v=(n+f)/2,w=r-l,d=f-n;
  const sill=12.03,head=13.68;
  box(u,v,lo,sill,w,d,'plasterClean',plaster);
  box(u,v,sill,head,w-1.10,d-1.10,'plasterClean',infill);
  box(u,v,head,top-.12,w,d,'plasterClean',plaster);
  box(u,v,top-.12,top,w+.14,d+.14,metal);
  for(const a of [l,r])for(const b of [n,f])
    box(a,b,lo+.015,top-.132,.232,.232,'plasterClean',light);
  for(const cross of [false,true]){
    const count=cross?16:21;
    const start=cross?n:l, pitch=(cross?d:w)/count;
    for(const side of [-1,1]){
      const face=cross?(side<0?l:r):(side<0?n:f);
      const band=(along,width,back,out,b,t,key,tint)=>{
        const plane=face+side*(back+out)/2,depth=out-back;
        if(cross)box(plane,along,b,t,depth,width,key,tint);
        else box(along,plane,b,t,width,depth,key,tint);
      };
      for(let j=1;j<count;j++){
        band(start+j*pitch,.245,-.57,.289,lo+.015,top-.132,'plasterClean',light);
      }
      for(let j=0;j<count;j++){
        const along=start+(j+.5)*pitch;
        // Opaque panels at both ends and every fifth division. The four
        // bays nearest the street have a deeper reveal on both long walls.
        const panel=j%5===0;
        const inset=panel?.092:cross?(side<0?.32:.157):j<5?(side<0?.44:.51):.17;
        const width=pitch-.19;
        band(along,width,-.565,-inset,sill-.009,head+.009,
          panel?'plasterClean':'sashPane',panel?infill:glass);
        if(!panel){
          band(along,width-.037,-inset-.02,-.018,sill-.016,sill+.062,metal);
        }
      }
    }
  }
}

// Two slim supports on the plant enclosure with differently oriented,
// wider heads. Coordinates use the enclosure walls as local controls.
// Only route 43 resolves both. Device type and hidden mounts are unknown.
export function postRoofEquipment(builder,frame,base,box){
  const steel=[.483,.512,.54];
  box(12.26,25.46,18.145,19.96,.14,.14,metal);
  box(13.18,31.37,17.92,18.06,.31,.23,metal);
  box(13.26,31.37,18.04,19.63,.133,.137,metal);
  const {x,z,dx,dz}=frame;
  for(const [u,v,angle,lo,hi,w,d] of [
    [12.33,25.65,35,19.85,20.19,.56,.25],
    [13.40,31.30,-32,19.49,19.87,.55,.42]
  ]){
    const c=Math.cos(angle*Math.PI/180),s=Math.sin(angle*Math.PI/180);
    const head={x:x+u*dx+v*dz,z:z+u*dz-v*dx,dx:dx*c+dz*s,dz:dz*c-dx*s};
    roofBox(builder,head,0,0,base+lo,base+hi,w,d,metal,steel);
  }
}

// The same 15 fins run down across the next storey of wall 0. The lower
// row has narrower dividers. Both have four solid panels, each separated
// from the next by a group of four panes. Keep the shop level independent.
export function postSideBands(builder,base,h){
  const frame={x:-450.385,z:37.473,dx:.757634,dz:-.65268};
  const n=18.45,f=37.5,pitch=(f-n)/16;
  const level=y=>base+y*(h+.03)/10.53;
  function band(left,right,back,front,bottom,top,color,key='plasterClean'){
    roofBox(builder,frame,-.38-(front+back)/2,-(left+right)/2,
      level(bottom),level(top),front-back,right-left,key,color);
  }
  band(n-.04,f+.27,-.67,-.55,5.22,10.53,infill);
  band(n,f,-.61,0,5.217,5.36,light);
  band(n,f,-.61,0,7.12,8.74,plaster);
  band(n,f,-.61,0,10.35,10.53,plaster);
  for(let i=0;i<=16;i++){
    const v=n+i*pitch;
    const end=i===0||i===16;
    const half=end?.116:.1225;
    band(v-half,v+half,-.6,end?.116:.289,7.13,10.545,light);
    band(v-.061,v+.061,-.6,-.021,5.32,7.15,light);
    if(i===16)break;
    const panel=i%5===0;
    for(const [lo,hi,margin,depth] of [[5.36,7.12,.048,.174],[8.74,10.35,.095,.16]]){
      const l=v+margin,r=v+pitch-margin;
      band(l,r,-.569,panel?-.11:-depth,lo-.008,hi+.008,panel?infill:glass,
        panel?'plasterClean':'sashPane');
      if(!panel)band(l+.013,r-.013,-depth-.015,-.044,lo-.013,lo+.059,undefined,metal);
    }
  }
}
