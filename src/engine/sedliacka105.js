import {Vector3} from 'three';
import {rod} from './mastRod91.js';
import {roofBox} from './rimava.js';

// Sedliacka 10, street crop 1059_7 and GKÚ/NLC orthophoto. The oblique
// roof, flue, mast and overhead lines are visible in SRF1 pass 10.
// Local x,z are in metres, centred on 1059 and rotated by 43 degrees.
const frame={x:-1173.5375,z:262.3625,dx:.731353702,dz:.681998360};
const datum=-3.48;
const point=(x,z,h)=>[frame.x+frame.dx*x-frame.dz*z,datum+h,frame.z+frame.dz*x+frame.dx*z];
const dark=[.052,.049,.048],metal=[.22,.215,.198];
const bar=(builder,a,b,width,color=dark)=>rod(builder,new Vector3(...a),new Vector3(...b),width,color);
function match(b){
  return b.i===1059&&b.c==='house'&&b.h===3.24&&b.p?.length===8&&
    b.p[0][0]===-1164.6&&b.p[0][1]===263.9&&b.p[7][0]===-1170.8&&b.p[7][1]===270.7;
}

export function sedliackaRoof105(b,builder){
  if(!match(b))return;
  // The measured brown-grey shaft stands above the eastern pitch.
  // Plate thickness and the gauge of the cable mast are estimates.
  roofBox(builder,frame,4.935,-.45,datum+5.52,datum+7.035,.558,.59,'plasterClean',[.161,.124,.103]);
  roofBox(builder,frame,4.935,-.45,datum+7.035,datum+7.105,.633,.683,'anthraciteMetal',dark);
  bar(builder,point(3.36,-2.294,5.31),point(3.36,-2.294,6.93),.105,metal);
  bar(builder,point(3.36,-2.294,6.67),point(3.36,-2.294,6.91),.175);
}

// [across, low, high, m, b, a, c, d]. Independent lateral and vertical
// fits v=mu+b and h=au²+cu+d. Only keep spans with both ends located.
const spans=[
  [false,3.36,24.22,.4795,-3.9048,.01203,-.30279,7.72611],
  [true,2.625,12.78,.0139,4.4812,.02213,-.18442,5.05786],
  [false,6.76,26.31,.0367,-2.1981,.01416,-.37101,6.50666],
  [true,-1.25,7.72,-.2425,26.0926,.01021,-.21281,6.13328]
];
export function sedliackaSpan105(i,t){
  const [across,l,r,m,b,a,c,d]=spans[i],u=l+(r-l)*t,v=m*u+b,h=(a*u+c)*u+d;
  return across?point(v,u,h):point(u,v,h);
}
const posts=[
  [24.44,7.78,24.22,7.68,8.04,.164,.107],
  [26.31,-1.30,26.31,-1.25,6.92,.133,.085]
];
export function nearSedliackaPost105(x,z){
  return posts.some(([u,v])=>{
    const [a,,c]=point(u,v,0);
    return Math.hypot(a-x,c-z)<1.3;
  });
}
export function hasSedliacka105(rows){
  return !!rows?.some(match)&&rows.some(b=>b.i===1060&&b.c==='house'&&b.p?.length===19&&
    b.p[0][0]===-1185.8&&b.p[0][1]===279.5);
}
export function addSedliackaLines105(builder,grid,dem){
  // The two shafts lean slightly. Only the feet stop the car.
  for(const [a,b,c,d,h,r0,r1] of posts){
    const [x,,z]=point(a,b,0),base=dem.heightAt(x,z)-.13;
    const ring=(x,y,z,r)=>Array.from({length:8},(_,i)=>
      [x+r*Math.cos(i*Math.PI/4),y,z+r*Math.sin(i*Math.PI/4)]);
    const foot=ring(x,base,z,r0),head=ring(...point(c,d,h),r1);
    for(let i=0;i<8;i++){
      const j=(i+1)%8,angle=(i+.5)*Math.PI/4;
      builder.addQuad('streetPole',foot[j],foot[i],head[i],head[j],
        [0,0],[1,0],[1,1],[0,1],[Math.cos(angle),0,Math.sin(angle)]);
      builder.addTri('streetPole',head[j],head[i],point(c,d,h),[0,0],[1,0],[.5,1],[0,1,0]);
    }
    grid.addPolygon(foot.map(([x,,z])=>[x,z]));
  }
  for(const [i,t,a,b] of [[0,1,24.24,7.69],[2,1,26.31,-1.25],[3,0,26.31,-1.25],[3,1,24.30,7.72]]){
    const p=sedliackaSpan105(i,t);
    bar(builder,point(a,b,p[1]-datum-.085),p,.084,metal);
  }
  for(const i of spans.keys()){
    let last=sedliackaSpan105(i,0);
    for(let k=1;k<=16;k++){
      const next=sedliackaSpan105(i,k/16);
      bar(builder,last,next,.026);
      last=next;
    }
  }
}
