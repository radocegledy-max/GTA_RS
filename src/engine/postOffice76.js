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
  // Aerial LAS and GKÚ/NLC: only the parapet reaches 15.72 m.
  // The roof behind the projecting fins lies 80–95 cm below its lip.
  // The flight strip covers the last 4.5 m of the roof. Interpolate
  // the remainder across the same dark surface shown in the ortho.
  const deck=14.835,edge=.58,tin=[.298,.313,.316],felt=[.165,.18,.193];
  box(u,v,head,deck-.105,w,d,'plasterClean',plaster);
  box(u,v,deck-.107,deck,w,d,'roofBitumen');
  for(const z of [n+edge/2,f-edge/2]){
    box(u,z,deck-.01,top-.117,w,edge,'plasterClean',plaster);
    box(u,z,top-.12,top,w+.14,edge+.14,metal);
  }
  for(const x of [l+edge/2,r-edge/2]){
    box(x,v,deck-.008,top-.117,edge,d-2*edge,'plasterClean',plaster);
    box(x,v,top-.12,top,edge+.14,d-2*edge-.14,metal);
  }
  // Two narrow strips rise to 15.40–15.42 m, separated by the
  // exposed membrane. Their exact purpose and joints are unresolved.
  for(const [x,width] of [[20.24,.39],[22.18,.54]]){
    box(x,22.07,deck-.01,15.35,width,4.59,metal,tin);
    box(x,22.07,15.34,15.41,width+.055,4.66,'plasterClean',light);
  }
  // The dark lines are visible in the orthophoto. Their relief is
  // estimated, including the terminations next to the central room.
  for(const x of [6.07,12.12,18.29])
    box(x,v,deck+.001,deck+.018,.106,d-2*edge-.04,'plasterClean',felt);
  for(const z of [24.84,30.95])
    box(u,z,deck+.002,deck+.022,w-2*edge-.04,.088,'plasterClean',felt);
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
// Rear, photo 2198_5 and runs 25/43. The 16 exposed groups under
// the long upper wall occupy modules 5–20 in the same survey frame.
// Their fin centres continue straight down into the orange spandrel.
export function postSideBands(builder,base,h,rear=false){
  const frame={x:-450.385,z:37.473,dx:.757634,dz:-.65268};
  const f=rear?24.63:37.5,pitch=rear?25.01/21:19.05/16,n=rear?f-16*pitch:18.45;
  const level=y=>base+y*(h+.03)/10.53;
  function band(left,right,back,front,bottom,top,color,key='plasterClean'){
    const v=(front+back)/2,u=(left+right)/2;
    if(rear)roofBox(builder,frame,u,-37.5-v,level(bottom),level(top),right-left,front-back,key,color);
    else roofBox(builder,frame,-.38-v,-u,level(bottom),level(top),front-back,right-left,key,color);
  }
  if(rear){
    // Close the recess back to the parcel on the two ends and sill.
    band(n-.28,n-.10,-.62,.26,5.22,10.53,plaster);
    band(f-.04,f+.09,-.62,.30,5.22,10.53,plaster);
    band(n-.12,f+.03,-.62,.31,5.21,5.28,light);
    band(n-.13,f+.09,-.67,-.55,5.22,10.53,infill);
  }else band(n-.04,f+.27,-.67,-.55,5.22,10.53,infill);
  band(n,f,-.61,0,5.217,5.36,light);
  band(n,f,-.61,0,7.12,8.74,plaster);
  band(n,f,-.61,0,10.35,10.53,plaster);
  for(let i=0;i<=16;i++){
    const v=n+i*pitch;
    const end=i===0||i===16;
    const half=end?.116:.1225;
    band(v-half,v+half,-.6,end?.116:rear?.343:.289,7.13,10.545,light);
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
