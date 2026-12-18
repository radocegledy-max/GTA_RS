import {roofBox} from './rimava.js';
import {inWorld} from './worldBounds.js';

// Original OSM indices. The old compiler dropped footprints smaller
// than 14 m² and reserved 941 and 3195 for landmark models that did not
// exist. Keep the original plans and IDs for parcel and editor selection.
// The garage preset without a mapped gate gives a plain utility wall.
const small=[
  76,78,494,582,591,598,1035,1164,1170,1505,1605,1716,1801,2007,2014,
  2017,2048,2052,2063,2077,2096,2100,2104,2107,2129,2148,2157,2158,
  2448,2721,2731,2761,2883,3013,3073,3150,3151,3164,3191,3193,3279,
  3305,3907,3941,3954,3984,3993,4025,4068,4211,4242,4283,4306,4323,
  4345,4414,4425,4662,4681,4782,4784,4788,4790,4832,5015,5129,5366,
  5394,5425,5445,5448,5457,5461,5476,5480,5500,5510,5621,5637
];
// SRF1 roof edges in metres above the local surface. Isolated high
// returns in foliage, or from the adjoining building, do not set height.
const tops={
  941:11.05,1035:3.85,1170:2.99,1505:2.84,1605:31.3,
  2104:4.02,2107:4.02,2157:20.3,2158:3.52,2731:3.56,
  3150:4.41,3151:4.41,3195:9.94,3209:7.15,3907:2.72,
  3984:4.2,4025:3.89,4306:3.95,4832:4.11,5394:4.05
};
// Roof finish families estimated from the GKÚ/NLC orthophoto.
const light=new Set([941,1035,1170,2007,2014,2096,2148,2883,3013,
  3073,3150,3151,3191,3193,3984,4306,4782,4788,5394,5476]);
const tile=new Set([1505,2048,2104,2107,2721,2731,3164,3195,4345,4681]);
const steel=new Set([1605,2157]);
const signed=(p)=>p.reduce((sum,[x,z],i)=>{
  const [u,v]=p[(i+1)%p.length];
  return sum+x*v-z*u;
},0);

export function addMinorStructures(models,osmBuildings,dem){
  const present=new Set(models.map(b=>b.i));
  for(const i of [...small,941,3195,3209]){
    const raw=osmBuildings[i]?.p;
    if(present.has(i)||!raw||raw.length<3||raw.some(([x,z])=>!inWorld(x,z,0)))continue;
    const p=raw.map(([x,z])=>[x,z]);
    if(signed(p)>0)p.reverse();
    const y=p.map(([x,z])=>dem.heightAt(x,z));
    const yg=y.reduce((a,b)=>a+b)/y.length, y0=Math.min(...y);
    const f=p.map(()=>0);
    const c=i===941?'cinziak':i===3195?'house':i===3209?'bridge':steel.has(i)?'industrial':'garage';
    const w=i===941?'svCinziak':i===3195?'svHouse':'garageWall';
    const r=light.has(i)?'roofFlatWhite':tile.has(i)?'roofTerra':'roofBitumen';
    const top=tops[i];
    const h=i===3195?6.39:top?+(top-(c==='garage'?.08:i===941?.42:0)).toFixed(2):2.6;
    const b={i,c,p,f,y0,yg,h,l:0,w,r,rf:{m:'flat'},x:'#cdc8bf',
      estimate:{source:top?'scan':'outbuilding',h},calibrated:false,outbuilding:true};
    if(i===941){
      // Three rows on the green Kirejevská wing, blank join to 942.
      b.x='#b9cc9d';
      f[7]=1;
      f[1]=2;
      b.series={floors:3,pitch:2.98,sill:2.49,family:'Kirejevská 1191',
        edges:{1:{windows:[[3.26,1.58],[6.38,1.58]],balconies:[]}}};
    }else if(i===3195){
      // Red transverse gable over Mlynská. 2021 shares the stepped join.
      f[3]=2;
      f[6]=f[7]=f[8]=1;
      b.x='#e2d4c6';
      b.surveyRidge=top;
      b.rise=3.55;
      const ridge=[[189.487,326.331],[189.556,326.233],[185.811,323.58],[185.742,323.678]];
      b.rf={m:'mansard',e:p,k:[[ridge,[]]]};
    }
    models.push(b);
  }
}

// OSM 1454172956 links the two Šrobárova hospital wings across the
// service road. The lower deck at 4.3 m must leave the road unobstructed.
function bridge(b,builder,base){
  const [x,z]=b.p[0], [u,v]=b.p[1];
  const len=Math.hypot(u-x,v-z);
  const frame={x:262.26,z:-33.79,dx:(u-x)/len,dz:(v-z)/len};
  const box=(along,across,lo,hi,width,depth,mat,color)=>
    roofBox(builder,frame,along,across,base+lo,base+hi,width,depth,mat,color);
  const h=b.h;
  box(0,0,h-2.85,h-2.53,len,3.98,'plinthArch');
  box(0,0,h-2.53,h-1.76,len,3.84,'plasterClean',[.77,.744,.692]);
  box(0,0,h-1.76,h-.25,len,3.76,'glassCurtain');
  box(0,0,h-.25,h-.08,len,3.94,'trimWhite');
  box(0,0,h-.08,h,len,4.05,'anthraciteMetal');
  for(const side of [-1,1]){
    for(let k=0;k<=10;k++)box((k/10-.5)*(len-.11),side*1.9,h-1.78,h-.22,.09,.13,'trimWhite');
    box(0,side*1.9,h-.83,h-.76,len,.13,'trimWhite');
  }
}

// One narrow, tall return at 1605. OSM 62071492 is a chimney outline
// enclosing three distinct round stacks, approximately 3 m on centre.
function stack(builder,grid,base,x,z,h,r){
  const count=16;
  const ring=Array.from({length:count},(_,j)=>{
    const a=-j*Math.PI*2/count;
    return [Math.cos(a),Math.sin(a)];
  });
  const point=([a,b],d,y)=>[x+a*d,base+y,z+b*d];
  grid.addPolygon(ring.map(([a,b])=>[x+a*r,z+b*r]));
  const metal='anthraciteMetal';
  for(let i=0;i<count;i++){
    const a=ring[i],b=ring[(i+1)%count],angle=-(i+.5)*Math.PI*2/count;
    function band(lo,hi,r0,r1,mat){
      builder.addQuad(mat,point(a,r0,lo),point(b,r0,lo),point(b,r1,hi),point(a,r1,hi),
        [0,0],[.12,0],[.12,(hi-lo)/4],[0,(hi-lo)/4],[Math.cos(angle),0,Math.sin(angle)]);
    }
    band(-.65,.85,r,r,'plinthArch');
    band(.85,h-.24,r*.92,r*.76,'trimWhite');
    band(h-.24,h,r*.82,r*.82,metal);
    builder.addTri(metal,point(a,r*.82,h),point(b,r*.82,h),[x,base+h,z],[0,0],[1,0],[.5,1],[0,1,0]);
  }
}

export function renderMinorStructure(b,builder,base,grid){
  if(b.i===3209){
    bridge(b,builder,base);
    grid.addCeiling?.(b.p,base+b.h-2.85);
  }
  else if(b.i===1605)stack(builder,grid,base,-695.92,436.74,b.h,.79);
  else if(b.i===2157){
    for(const [x,z] of [[340.17,-147.25],[338.36,-145.04],[336.55,-142.87]])
      stack(builder,grid,base,x,z,b.h,.64);
  }else return false;
  return true;
}
