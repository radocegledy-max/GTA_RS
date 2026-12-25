import {Color} from 'three';
import earcut from 'earcut';
import {localFacade47} from './retail47.js';
import {perforatedWall} from './facadePlan.js';

const paint=h=>new Color('#'+h).toArray();
const chalk=paint('edece6'),ash=paint('b9bdbe'),slate=paint('44494c');
const blue=paint('325e7c'),sand=paint('b8aaa0'),metal=paint('88898a');

// Survey of 4532. The source ring also traces paved areas ahead of the
// loading apron and the small projecting volume. Retain the source ring
// for the register. Use only observed solid walls for the driving model.
const fits=b=>b.i===4196&&b.c==='industrial'&&b.p?.length===16&&b.p[0][0]===-769.6&&
  b.p[15][0]===-746.2&&b.p[15][1]===-655.9&&!b.ho?.length&&!b.zbgis&&!b.square&&!b.west;
export function preparePlant56b(models){
  for(const b of models)if(fits(b)&&Math.abs(b.h-8.36)<.01){
    const h=9.17;
    Object.assign(b,{h,r:'roofBitumen',rf:{m:'flat'},surveyRidge:11.73,rise:2.56,
      calibrated:false,estimate:{source:'scan',h},plant56b:true});
  }
}

const cell=(x,w,b,t,n=1,m=1,gate=false)=>({l:x-w/2,r:x+w/2,b,t,n,m,gate});
const bands=(l,r,n)=>[
  cell((l+r)/2,r-l,2.51,4.27,n,3),
  cell((l+r)/2,r-l,6.21,7.99,n,3)
];
const rows=(xs,w,b,t,cols=2,rows=2)=>xs.map(x=>cell(x,w,b,t,cols,rows));

function windowFrame(f,{l,r,b,t,n,m,gate}){
  const d=-.135;
  f.side(l,b,t,d,0,1,metal);f.side(r,b,t,d,0,-1,metal);
  f.slab(l,r,t,d,0,[0,-1,0],ash);f.slab(l,r,b,d,0,[0,1,0],ash);
  f.face(l,r,b,t,d,gate?slate:metal);
  const a=(r-l-.045)/n,c=(t-b-.045)/m;
  for(let i=0;i<n;i++)for(let j=0;j<m;j++){
    const x=l+.045+a*i,y=b+.045+c*j;
    f.face(x,x+a-.045,y,y+c-.045,d+.02,gate?blue:undefined,gate?'plasterClean':'winGlassModern');
  }
  if(!gate)f.box(l-.026,r+.026,b-.048,b,-.007,.091,ash);
}

function block(p,builder,base,h,cells,key){
  const idx=earcut(p.flat());
  for(let i=0;i<idx.length;i+=3){
    const q=idx.slice(i,i+3).map(j=>[p[j][0],base+h,p[j][1]]);
    builder.addTri(key,...q,...q.map(([x,,z])=>[x/4,z/4]),[0,1,0]);
  }
  for(let i=0;i<p.length;i++){
    const f=localFacade47({p},i,builder,base);
    const {x,z,a,c,n,L}=f,holes=cells[i]??[];
    perforatedWall(builder,[x,z],[a,c],n,L,base,.17,h,holes,chalk);
    f.face(0,L,-3,.17,0,sand);
    for(const s of holes)windowFrame(f,s);
    f.box(0,L,h-.12,h,-.007,.072,metal);
  }
}

export function renderPlant56b(b,builder,grid){
  if(!b.plant56b||!fits(b))return false;
  const base=b.yg+.14;
  const ref=localFacade47(b,15,builder,base);
  const uv=b.p.map(([x,z])=>[x*ref.a+z*ref.c,z*ref.a-x*ref.c]);
  const u=Math.min(...uv.map(p=>p[0]))-uv[15][0],v=Math.min(...uv.map(p=>p[1]))-uv[15][1];
  const pos=(x,y)=>ref.at(u+x,v+y);
  const f=localFacade47({p:[pos(0,0),pos(1,0)]},0,builder,base);
  const p=[pos(42.54,31.99),pos(42.54,12.88),pos(18.73,12.88),pos(6.14,12.88),
    pos(.02,12.88),...b.p.slice(11)];
  const low=[p[2],pos(18.73,7.98),pos(6.14,7.98),p[3]];
  const from=(x,d,n)=>Array.from({length:n},(_,i)=>x+i*d);
  const N=from(1.59,2.01,9),E=from(1.61,2.65,10);
  // Long bands continue to the corner. The two shorter sides have
  // individual windows. Edge numbers below index the measured ring.
  block(p,builder,base,b.h,{
    0:[...rows([2.31,4.65,14.33,16.67],1.84,6.18,7.98),cell(10.73,2.55,5.25,8.05,3,3),
       cell(2.31,1.93,2.63,4.16,2,2),cell(4.63,2.04,1.38,4.44,2,2,true),
       cell(10.72,2.79,1.38,4.44,2,2,true),cell(16.74,2.01,2.63,4.16,2,2),
       cell(14.36,1.42,1.38,3.98,2,2,true)],
    1:bands(.17,23.61,26),2:[cell(6.32,12.32,6.21,7.99,14,3)],3:bands(.1,5.91,7),
    4:[...rows([2.58,4.92,14.55,16.8],1.82,2.54,4.1),
       ...rows([2.58,4.92,14.55,16.8],1.82,6.36,7.92),cell(8.35,2.26,6.36,7.92,2,2),
       cell(8.61,2.77,.27,3.91,2,3,true),cell(11.52,1.81,1.52,4.12,2,2)],
    6:[...rows(N,1.42,3.61,4.6),...rows(N,1.42,6.25,7.77)],
    9:[...rows(E,2.15,2.46,4.02),...rows(E,2.15,6.32,7.79)]
  },'roofBitumen');
  block(low,builder,base,5.33,{
    1:[...rows([2.02,4.92,7.83],2.42,2.02,4.57,3,2),cell(10.3,1.3,2.02,4.57,2,2)]
  },'roofFlatWhite');
  grid.addPolygon(p);
  grid.addPolygon(low);
  const {box}=f;
  box(42.535,44.56,-2,1.33,12.94,31.69,sand);
  box(42.535,44.61,4.66,4.86,12.94,31.69,metal);
  grid.addPolygon([pos(42.54,31.69),pos(44.56,31.69),pos(44.56,12.94),pos(42.54,12.94)]);
  for(const [a,c,l,r] of [[2.08,5.96,22.56,27.28],[35.92,40.65,22.85,26.52]]){
    box(a,c,b.h-.08,11.56,l,r,chalk);
    box(a-.095,c+.095,11.56,11.73,l-.095,r+.095,metal);
  }
  for(const x of [18.61,23.46])box(x-.147,x+.147,b.h-.08,10.61,18.14,18.43,slate);
  return true;
}
