import {buildElevation} from './squareMasonry.js';
import {squareMesh,drawSquareRoof} from './squareRoofMesh.js';

// Nám. M. Tompu 609/1. Ground-floor axes from 12 individual atlas crops.
// The five blind recesses on #12 are plaster, even in the coloured SRF.
// Upper rows extrapolate the interval measured on #3. The back is less
// certain: keep the measured exterior course instead of inventing doors.
const lower={
  0:[3.84],1:[3.31],3:[.75,3.57,6.34,9.12,11.88],5:[1.81,7.92],
  7:[1,3.8,6.63,9.43,12.27],9:[3.43],10:[3.62],
  12:[1.46,4.27,7.06,9.87,12.64],14:[3.94],15:[4.06],
  26:[3.97],28:[1.42,4.22,7,9.82,12.65]
};
const rear={17:[2.03,4.88,7.76,10.6,13.43,16.3,19.14,22],19:[1.36,4.14,6.93,9.72,12.52],25:[2.28]};
const color='#e5e3dd';
export function tompuFront47(i){
  const axes=lower[i]??rear[i]??[];
  const low=i===28||i===26||i===0||i===25||i===17||i===19;
  const openings=axes.map(x=>({x,w:1.13,type:i===12?'niche':'arch'}));
  if(i===5)openings.push({x:4.84,w:1.91,type:'portal',b:0,t:4.19});
  return {style:'classic',color,trim:'#f4f0e5',casement:'#533730',woodenPortal:true,
    eave:11.14,floors:[
      {bottom:low?.83:1.56,top:low?3.19:3.94,openings},
      {bottom:low?5.43:6.32,top:low?7.53:8.13,openings:axes.map(x=>({x,w:1.22,type:'window'}))}
    ]};
}

// Ridge lines and both glazed inner spans are visible in GKÚ/NLC 2024.
// The dense first SRF pass rises from 11.1 at the cornice to 15.1 at
// 5.5m. A second sparse strip is vertically shifted over the same roof.
// Do not use its isolated 19m returns as the main building height.
function roof(b){
  const eave=11.14;
  const hip=(a,c,l,r,u=.74,v=.73)=>[
    [u,0,eave-a*u],[-u,0,eave+c*u],[0,v,eave-l*v],[0,-v,eave+r*v]];
  return squareMesh(b,{edge:1,eave,wings:[
    hip(-.18,53.42,.06,11.05),hip(-.18,53.42,17.55,28.66),
    hip(-.18,10.98,.06,28.66),hip(41.8,53.42,.06,28.66),
    hip(19.76,33.02,-.08,28.69,.776,.77)
  ]});
}
export function renderTompu47(b,builder,dem){
  if(b.i!==4709||b.p.length!==30)return false;
  const base=b.yg+.14;
  for(const [i,[x,z]] of b.p.entries()){
    const [a,c]=b.p[(i+1)%b.p.length],len=Math.hypot(a-x,c-z),dx=(a-x)/len,dz=(c-z)/len;
    buildElevation(builder,tompuFront47(i),b.i,[x,z],[dx,dz],[-dz,0,dx],len,base,b.h,
      u=>dem.surfaceAt(x+u*dx,z+u*dz)-base);
  }
  const mesh=roof(b),Y=base+b.h;
  const {x,z,tx,tz}=mesh;
  const glass=[.132,.188,.196],metal=[.31,.32,.29];
  // Floor patches between the hipped ranges are the two roof lanterns.
  const proxy={addQuad:(...args)=>builder.addQuad(...args),addTri(key,p,q,r,...args){
    const u=((p[0]+q[0]+r[0])/3-x)*tx+((p[2]+q[2]+r[2])/3-z)*tz;
    const v=((p[0]+q[0]+r[0])/3-x)*tz-((p[2]+q[2]+r[2])/3-z)*tx;
    if(v>11.05&&v<17.55&&u>10.98&&u<41.8&&key!=='plasterClean'&&[p,q,r].every(v=>Math.abs(v[1]-Y)<1e-5)){
      builder.addTri('plasterClean',p,q,r,...args.slice(0,4),glass,true);
    }else builder.addTri(key,p,q,r,...args);
  }};
  drawSquareRoof(proxy,{...b,squareRoof:mesh,square:{color}},Y,'roofChurchTerra',null);
  const at=(u,v)=>[x+tx*u+tz*v,Y+.021,z+tz*u-tx*v];
  function bar(l,r,s,t){
    builder.addQuad('plasterClean',at(l,s),at(r,s),at(r,t),at(l,t),
      [0,0],[1,0],[1,1],[0,1],[0,1,0],metal);
  }
  for(const [l,r] of [[10.98,19.76],[33.02,41.8]]){
    for(let i=1;i<6;i++)bar(l+(r-l)*i/6-.055,l+(r-l)*i/6+.055,11.05,17.55);
    for(const v of [11.14,14.31,17.43])bar(l,r,v-.12,v+.12);
  }
  return true;
}
