import {Vector3} from 'three';
import {rod} from './mastRod91.js';
import {roofBox} from './rimava.js';

// Školská 8 and 30. Both rectangular roof plans have elevated
// returns. Two drives resolve the overhead lines and street lamps.
// The bands over the connector are too close to count every strand,
// so only their two distinct sag profiles are shown.
const shop={x:313.07777778,z:404.62222222,y:-2.73,dx:.79863551,dz:.60181502};
const link={x:399.89375,z:471.775,y:-3.56,dx:.81915204,dz:.57357644};
const point=(f,u,v,h)=>[f.x+u*f.dx-v*f.dz,f.y+h,f.z+u*f.dz+v*f.dx];
const posts=[[-21.26,-5.75,9.34],[7.02,-6.47,9.41]];
const traces=[
  [shop,-21.26,7.02,-.0234,-6.233,.00166,.0245,4.91],
  [shop,-21.26,6.96,.511,5.125,.00518,.221,9.486],
  [link,-5.92,14.55,.0045,4.93,.0094,-.048,11.02],
  [link,-5.92,14.55,.0045,4.91,.0025,.0067,11.70]
];
export function skolskaSpan99(i,t){
  const [f,l,r,m,b,a,c,h]=traces[i],u=l+(r-l)*t;
  return point(f,u,m*u+b,(a*u+c)*u+h);
}
export function nearSkolskaLamp99(x,z){
  return posts.some(([u,v])=>{
    const [a,,c]=point(shop,u,v,0);
    return Math.hypot(x-a,z-c)<3;
  });
}
export function skolskaLines99(rows){
  if(!rows)return null;
  const has=(id,h,x,z)=>rows.some(b=>b.i===id&&b.h===h&&b.p?.[0]?.[0]===x&&b.p[0][1]===z);
  const lamps=has(2634,4.03,315,414.4)&&has(2629,11.69,315,414.4);
  const roof=has(2601,4.46,395.6,470)&&has(2598,11.22,407.9,483.9)&&has(2603,11.46,384.2,462.6);
  return lamps||roof?{lamps,roof}:null;
}
export function addSkolskaLines99(builder,grid,dem,features){
  const metal=[.108,.109,.113];
  const bar=(a,b,w)=>rod(builder,new Vector3(...a),new Vector3(...b),w,metal);
  if(features.lamps)for(const [u,v,h]of posts){
    const place=(d,y)=>point(shop,u,v-d,y);
    const [x,,z]=place(0,0),base=dem.heightAt(x,z)-.13;
    const ring=(y,r)=>Array.from({length:8},(_,j)=>[x+r*Math.cos(j*Math.PI/4),y,z+r*Math.sin(j*Math.PI/4)]);
    const foot=ring(base,.11),head=ring(shop.y+h,.077);
    for(let i=0;i<8;i++){
      const j=(i+1)%8,theta=(i+.5)*Math.PI/4;
      builder.addQuad('streetPole',foot[i],foot[j],head[j],head[i],
        [0,0],[1,0],[1,1],[0,1],[Math.cos(theta),0,Math.sin(theta)]);
    }
    grid.addPolygon(foot.map(([a,,c])=>[a,c]));
    bar(place(0,h-.12),place(.43,h+.17),.09);
    bar(place(.43,h+.17),place(1.95,h+.54),.081);
    roofBox(builder,shop,u,v-1.95,shop.y+h+.44,shop.y+h+.56,.29,.69,'streetPole');
    roofBox(builder,shop,u,v-1.95,shop.y+h+.39,shop.y+h+.447,.235,.62,'streetLampBulb');
  }
  if(features.roof)for(const t of [0,1]){
    const [x,y,z]=skolskaSpan99(3,t);
    bar([x,link.y+11.31,z],[x,y+.07,z],.085);
  }
  for(let i=0;i<traces.length;i++){
    if(i<2?!features.lamps:!features.roof)continue;
    let last=skolskaSpan99(i,0);
    for(let k=1;k<=24;k++){
      const next=skolskaSpan99(i,k/24);
      bar(last,next,i<2?.025:.034);
      last=next;
    }
  }
}
