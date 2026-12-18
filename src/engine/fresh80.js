import earcut from 'earcut';
import {Color,Vector3} from 'three';
import {roofBox} from './rimava.js';
import {perforatedWall} from './facadePlan.js';
import {localFacade47,drawSign,fresh80Sign} from './retail47.js';

// Súpisné 1968. ZBGIS BU trade. The registered coloured returns on
// 1379_2 show the three red panels and the FRESH sign. Wall 11 has the
// entrance and clerestory. The blank wall and AC are in 1379_6 and _10.
// Measurements are relative to the street offset b.yg + .14.
// Paint, frames, condensers and stair subdivision are approximations.
const ring=[[-1142,599.4],[-1142.7,600.2],[-1143,600.1],[-1147.2,605.7],[-1146.8,605.9],[-1151.3,611.9],
  [-1139.3,620.8],[-1137.2,618.2],[-1136.4,618.9],[-1132.2,613.4],[-1133.2,612.8],[-1130.1,608.5]];
const paint=h=>new Color('#'+h).toArray();
const pink=paint('e1afaa'),coral=paint('d45549'),red=paint('a3302e');
const stone=paint('9a8b86'),white=paint('dededc'),glass=paint('344761'),steel=paint('949da8'),grey=paint('525860');
const valid=b=>b.i===1379&&b.use==='trade'&&b.rf?.m==='flat'&&!b.west&&!b.zbgis&&!b.ho?.length&&!b.airborneRoof&&
  b.p?.length===ring.length&&ring.every(([x,z],i)=>b.p[i][0]===x&&b.p[i][1]===z);
export function prepareFresh80(models){
  const b=models.find(q=>q.i===1379);
  if(!b||!valid(b)||b.c!=='house'||b.h!==3.51)return;
  b.c='commercial';
  b.w='svCommercial';
  b.r='roofBitumen';
  b.surveyRidge=4.85;
  b.estimate={source:'scan',h:b.h};
  b.calibrated=false;
  b.fresh80=true;
  // The earlier single blank house face is now covered by the shop.
  if(b.sectionWindows)delete b.sectionWindows[10];
}
const active=b=>b.fresh80&&b.c==='commercial'&&valid(b);

// Front windows and a raised glazed door. Each cell has its own reveal.
const cells=[
  {l:3.78,r:4.78,b:.55,t:3.14},
  {l:7.45,r:9.19,b:2.55,t:3.12},
  {l:9.58,r:11.44,b:2.55,t:3.12},
  {l:11.92,r:13.97,b:2.55,t:3.12}
];
export function freshFace80(b,i,builder,base,mats,grid){
  if(!active(b)||b.f?.[i]&1||b.h<3.22)return false;
  const f=localFacade47(b,i,builder,base),{x,z,a,c,n,L}=f;
  const box=(l,r,s,t,d,e,col)=>roofBox(builder,{x,z,dx:a,dz:c},(l+r)/2,(d+e)/2,base+s,base+t,r-l,e-d,'plasterClean',col);
  const bays=i===11?cells:[];
  perforatedWall(builder,[x,z],[a,c],n,L,base,-3,b.h,bays,pink);
  const zone=(l,r,s,t,col)=>f.face(l,r,s,t,.012,col);
  if(i===11){
    zone(0,3.78,-.6,.51,stone);
    zone(4.78,L,-.6,.51,stone);
    zone(4.78,14.4,.51,2.55,coral);
    let u=4.78;
    for(const {l,r} of cells.slice(1)){
      zone(u,l,2.55,3.12,coral);
      u=r;
    }
    zone(u,14.4,2.55,3.12,coral);
    zone(4.78,14.4,3.12,3.23,coral);
    for(const {l,r,b:s,t} of cells){
      const door=s<1;
      box(l,r,s,t,-.16,-.105,white);
      f.face(l+.055,r-.055,s+.065,t-.065,-.098,undefined,'winGlassModern');
      for(const u of [l,r])box(u-.025,u+.025,s,t,-.105,.025,grey);
      for(const y of [s,t])box(l,r,y-.022,y+.022,-.105,.025,grey);
      if(door){
        box(l,r,2.67,2.73,-.10,.01,white);
        box(r-.15,r-.105,1.38,1.8,-.1,.045,steel);
      }
    }
    // Two depths of the red canopy and a stepped landing. The four risers
    // span the measured 0.6 m difference from pavement to threshold.
    box(3.28,7.23,3.235,3.57,-.02,1.01,red);
    box(7.23,14.46,3.235,3.57,-.02,.58,red);
    for(let j=0;j<4;j++)box(3.02,5.63,-.23,.55-j*.15,j? .72+(j-1)*.32:-.1,.72+j*.32,stone);
    grid?.addPolygon?.([f.at(3.02,0),f.at(3.02,1.68),f.at(5.63,1.68),f.at(5.63,0)]);
  }else{
    zone(0,L,-.6,i===2||i===4 ? .76:.51,stone);
    if(i===2){
      for(const [l,r] of [[.25,2.26],[2.68,4.7],[5.13,7]]){
        zone(l,r,.76,3.23,coral);
        box(l,r,3.2,3.255,.008,.075,red);
      }
      drawSign({...f,box},fresh80Sign,mats);
    }else if(i===10){
      box(2.53,3.54,2.35,3.04,0,.37,white);
      for(let j=0;j<8;j++)box(2.86,3.47,2.41+j*.073,2.437+j*.073,.365,.382,grey);
    }else if(i===8){
      box(2.78,4.42,.51,2.27,0,.055,red);
    }
  }
  return true;
}

// Work in the GKÚ/NLC orthophoto axes. Five dark bands align with five
// pairs of tilted planes. SRF1 fit over the visible south ends gives a
// 2.891 m pitch, 0.317 slope and 4.2 cm/m fall towards the low rear bay.
// The northern lengths come from the image. Seams, rails and uprights
// are schematic. No brand or electrical rating can be recovered.
export function freshRoof80(b,builder,top){
  if(!active(b))return false;
  const base=top-3.51;
  const at=(u,v,h)=>[-1142+.8*u-.6*v,base+h,599.4+.6*u+.8*v];
  const depth=([x,z])=>-.6*(x+1142)+.8*(z-599.4);
  const height=v=>3.65+.042*(12.16-v);
  const point=([x,z],h)=>[x,base+h,z];
  const box=(u,v,w,d,s,t,col)=>roofBox(builder,{x:-1142,z:599.4,dx:.8,dz:.6},u,v,base+s,base+t,w,d,'anthraciteMetal',col);
  const face=(a,b,c,d,col,material='anthraciteMetal')=>{
    const A=new Vector3(...a),B=new Vector3(...b),C=new Vector3(...c);
    const w=A.distanceTo(B),h=C.distanceTo(B);
    const n=B.sub(A).cross(C.sub(A)).normalize().toArray();
    builder.addQuad(material,a,b,c,d,[0,0],[w,0],[w,h],[0,h],n,col);
  };
  const t=(12.16-8.08)/7.5;
  const split=ring[4].map((x,i)=>x+t*(ring[5][i]-x));
  const main=[...ring.slice(0,5),split,ring[7],ring[10],ring[11]];
  const shell=(poly,upper)=>{
    const high=p=>upper?height(depth(p)):3.54;
    const cap=p=>upper?4.85-.055*depth(p):3.65;
    const deck=poly.map(p=>point(p,high(p)));
    const indices=earcut(poly.flat());
    const uv=([x,,z])=>[x/4,z/4];
    const normal=upper?new Vector3(-.6*.042,1,.8*.042).normalize().toArray():[0,1,0];
    for(let i=0;i<indices.length;i+=3){
      const [a,c,d]=indices.slice(i,i+3).reverse().map(j=>deck[j]);
      builder.addTri('roofBitumen',a,c,d,uv(a),uv(c),uv(d),normal,steel);
    }
    for(let j=0;j<poly.length;j++){
      const p=poly[j],q=poly[(j+1)%poly.length];
      // The service wings abut the high wall, with no second fascia.
      if(!upper&&j===poly.length-1)continue;
      const low=upper&&(j===5||j===6)?3.54:3.51;
      const A=point(p,cap(p)),B=point(q,cap(q));
      face(point(p,low),point(q,low),point(q,cap(q)-.09),point(p,cap(p)-.09),pink,'plasterClean');
      face(point(p,cap(p)-.09),point(q,cap(q)-.09),B,A,grey);
      // The parapet returns down the inside to the deck.
      face(B,point(q,high(q)),point(p,high(p)),A,steel);
    }
  };
  shell(main,true);
  shell([split,ring[5],ring[6],ring[7]],false);
  shell(ring.slice(7,11),false);

  for(let j=0;j<5;j++){
    const mid=1.53+2.891*j,start=j===4?4.67:2.26,end=10.82,count=j===4?3:4;
    const panel=(d,v,offset=0)=>at(mid+d,v,4.569+.042*(9-v)-.317*Math.abs(d)+offset);
    for(const dir of [-1,1]){
      const rect=(l,r,s,t,col)=>{
        if(dir<0)[l,r]=[-r,-l];
        face(panel(l,t),panel(r,t),panel(r,s),panel(l,s),col);
      };
      rect(0,.026,start,end,steel);
      rect(1.11,1.14,start,end,steel);
      for(let k=0;k<count;k++){
        const s=start+k*(end-start)/count,t=start+(k+1)*(end-start)/count;
        rect(.026,1.11,s,s+.025,steel);
        rect(.026,1.11,s+.025,t-.025,glass);
        rect(.026,1.11,t-.025,t,steel);
      }
      const a=dir*1.14;
      const side=[panel(a,start,-.06),panel(a,start),panel(a,end),panel(a,end,-.06)];
      if(dir<0)side.reverse();
      face(...side,grey);
      const underside=[panel(0,start,-.06),panel(a,start,-.06),panel(a,end,-.06),panel(0,end,-.06)];
      if(dir<0)underside.reverse();
      face(...underside,grey);
      for(const v of [start,end]){
        const edge=[panel(0,v,-.06),panel(a,v,-.06),panel(a,v),panel(0,v)];
        if((v===start)===(dir>0))edge.reverse();
        face(...edge,steel);
      }
    }
    for(let k=0;k<=count;k++){
      const v=start+.16+k*(end-start-.32)/count;
      const y=4.569+.042*(9-v)-.317*.96-.06;
      box(mid,v,2.01,.076,y-.078,y+.012,grey);
      for(const sign of [-1,1])box(mid+sign*.91,v,.07,.07,height(v)-.015,y-.048,steel);
    }
  }
  // Square exhaust on the service side and two slender corner uprights.
  box(15.09,9.82,.82,1.02,3.52,5.98,stone);
  box(15.09,9.82,.98,1.15,5.98,6.12,grey);
  box(14.75,9.82,.14,.16,6.10,6.61,steel);
  for(const [u,v] of [[.29,.64],[14.37,.77]])box(u,v,.086,.086,height(v)-.01,6.17,steel);
  return true;
}
