import {Color} from 'three';
import {perforatedWall} from './facadePlan.js';
import {drawSection} from './industrialRoofs.js';
import {localFacade47} from './retail47.js';

const paint=h=>new Color('#'+h).toArray();
const chalk=paint('ece8e2'),ash=paint('b9b5b0'),metal=paint('898788'),slate=paint('44494c');
const red=paint('bd4f36'),brown=paint('67453c'),ochre=paint('cdbdb7');

// [first vertex, count, previous height, lowest eave, roof crest, key].
// Heights use the model datum yg + .14. At the shared U-turn on 3233
// and 3286 the surveyed datums differ by .14 m.
const rows={
  3286:[731.2,609.6,11,7.33,7.49,14.31,'roofBitumen'],
  3233:[720.3,612.2,4,2.8,11.97,14.17,'roofBitumen'],
  3297:[720.2,643.2,11,4.41,8.64,8.64,'roofFlatWhite'],
  4638:[-572.8,-399.2,10,9.44,7.37,11.41,'roofTerra'],
  1612:[-725.4,568.8,7,4.68,4.68,6.52,'roofSlate']
};

export function prepareWorks56b(models){
  for(const b of models){
    const row=rows[b.i];
    if(!row||b.works56b||b.c!==(b.i===3233?'garage':'industrial')||
        b.ho?.length||b.zbgis||b.square||b.west||b.sectionEave)continue;
    const [x,z,n,prior,h,peak,r]=row;
    if(b.p.length!==n||b.p[0][0]!==x||b.p[0][1]!==z||Math.abs(b.h-prior)>.01)continue;
    Object.assign(b,{h,r,rf:{m:'flat'},surveyRidge:peak,rise:+(peak-h).toFixed(2),
      estimate:{source:'scan',h},calibrated:false,works56b:true});
  }
}

function cap(builder,key,points,rgb){
  const uv=([x,,z])=>[x/4,z/4];
  builder.addTri(key,...points,...points.map(uv),[0,1,0],rgb,true);
}

// The tall return of the left half follows vertices 2..5. Its rear
// wall abuts 3233. Do not raise the entire 35 m factory or the adjacent
// shed to match this narrow strip. The right half is one metre lower.
function factory(b,builder,top,key,rgb){
  const deck={p:b.p.filter((_,k)=>k!==3&&k!==4)};
  drawSection(deck,builder,top,key,rgb,{angle:37.445,
    points:[[0,8.37],[15.75,8.37],[15.75,b.h],[34,b.h]]});
  const base=top-b.h;
  const tower=b.p.slice(2,6),lid=tower.map(([x,z])=>[x,base+14.31,z]);
  for(let i=0;i<4;i++){
    const f=localFacade47({p:tower},i,builder,base);
    f.face(0,f.L,i===3?8.37:b.h,14.31,0,ash);
    f.box(0,f.L,14.18,14.31,-.02,.044,metal);
  }
  for(const j of [1,2])cap(builder,key,[lid[0],lid[j],lid[j+1]],rgb);
}

// Cukrovarská. The red roofs meet at an inside valley, with a second
// skewed ridge on the wider arm. Retain the surveyed re-entrant corner.
function cukrovarska(b,builder,top,key,rgb){
  const f=localFacade47(b,2,builder,top-b.h);
  const pts=b.p.map(([x,z])=>[x,top,z]);
  pts.push(f.p(14.94,10.94,8.45-12.55),f.p(4.29,10.59,8.45-12.55),
           f.p(14.94,11.41,4.52-12.55));
  for(const idx of [
    [0,1,11],[0,11,10],[1,2,11],[2,3,11],[3,10,11],[3,4,10],
    [4,5,10],[5,6,12],[5,12,10],[6,7,12],[7,8,12],[8,9,12],[9,0,12],[0,10,12]
  ])cap(builder,key,idx.map(i=>pts[i]),rgb);
  for(const [x,z,high,w] of [[6.62,6.99,12.19,.51],[14.96,8.51,12.51,.19]]){
    const d=z-12.55;
    f.box(x-w/2,x+w/2,9.32,high-.09,d-w/2,d+w/2,w>.2?chalk:metal);
    f.box(x-w/2-.031,x+w/2+.031,high-.09,high,d-w/2-.031,d+w/2+.031,slate);
  }
}

export function renderWorksRoof56b(b,builder,top,key,rgb){
  if(!b.works56b)return false;
  if(b.i===3286)factory(b,builder,top,key,rgb);
  else if(b.i===4638)cukrovarska(b,builder,top,key,rgb);
  else if(b.i===3297){
    drawSection(b,builder,top,key,rgb,{angle:37.185,points:[[0,b.h],[26,b.h]]});
    const f=localFacade47(b,6,builder,top-b.h);
    f.box(23.26,23.60,8.51,10,-9.6,-9.17,metal);
    f.box(23.22,23.64,10,10.07,-9.64,-9.13,slate);
  }else if(b.i===3233){
    drawSection(b,builder,top,key,rgb,{angle:37.445,
      points:[[0,b.h],[2.65,b.h],[2.65,b.surveyRidge],[4,b.surveyRidge]]});
  }else if(b.i===1612){
    // Gable on the 12.4 m end. The lower rear extension ends at the
    // eave. The high stripe on the party wall is the adjoining 1621.
    drawSection(b,builder,top,key,rgb,{angle:201.391,
      points:[[0,b.h],[9.25,b.h],[15.56,b.surveyRidge],[21.66,b.h]]});
  }
  return true;
}

const pane=(x,w,b,t,n=1,m=1,door=false)=>({l:x-w/2,r:x+w/2,b,t,n,m,door});

function opening(f,{l,r,b,t,n,m,door}){
  const d=-.135,edge=door?slate:ash;
  f.side(l,b,t,d,0,1,metal);f.side(r,b,t,d,0,-1,metal);
  f.slab(l,r,t,d,0,[0,-1,0],metal);f.slab(l,r,b,d,0,[0,1,0],metal);
  f.face(l,r,b,t,d,edge);
  const dx=(r-l-.06)/n,dy=(t-b-.06)/m;
  for(let i=0;i<n;i++)for(let j=0;j<m;j++){
    const x=l+.06+dx*i,y=b+.06+dy*j;
    f.face(x,x+dx-.06,y,y+dy-.06,d+.018,door&&j===0?brown:undefined,
      door&&j===0?'plasterClean':'winGlassModern');
  }
  if(door){
    const x=(l+r)/2;
    f.box(x+.06,x+.24,b+.98,b+1.04,d+.021,d+.121,metal);
  }else f.box(l-.036,r+.036,b-.06,b,-.04,.105,chalk);
}

// 3297_7 has the same five stagger-free windows above and below,
// interrupted by stair glazing. The adjacent 25 m return uses a
// separate pitch. The obscured left end of its lower row is omitted.
function office(f,base,h,end){
  const cells=[];
  if(end){
    for(const [b,t] of [[2.52,3.98],[6.05,7.56]])
      for(const x of [2.41,3.91,8.08,9.57,10.99])cells.push(pane(x,1.14,b,t));
    cells.push(pane(5.58,1.69,.13,3.98,2,4,true),pane(5.58,1.69,4.81,7.56,2,3));
  }else{
    for(const x of [10.08,11.59,13.11,14.56,19.65,21.14,22.64,24.09])cells.push(pane(x,1.13,2.27,3.89));
    for(const x of [2.18,5.04,7.86,10.73,13.78,20.07,23.25])cells.push(pane(x,2.16,5.43,7.33,2));
    cells.push(pane(17.16,2.44,.14,3.92,2,4,true),pane(17.16,2.44,4.37,7.33,2,3));
  }
  const {x,z,a,c,n,L}=f;
  perforatedWall(f.builder,[x,z],[a,c],n,L,base,-.24,h,cells,chalk);
  f.face(0,L,-3,-.24,0,metal);
  for(const cell of cells)opening(f,cell);
  if(end){
    // Photograph 3297_7 resolves the lower grilles and a single
    // downpipe to the right of the entrance. Leave upper panes clear.
    for(const s of cells.filter(s=>s.b===2.52)){
      for(let j=1;j<8;j++){
        const x=s.l+j*(s.r-s.l)/8;
        f.box(x-.011,x+.011,s.b,s.t,-.079,-.048,slate);
      }
      for(const y of [s.b+.25,s.t-.25])f.box(s.l,s.r,y-.018,y+.018,-.054,-.031,slate);
    }
    f.box(6.77,6.85,-.06,h,.016,.111,metal);
  }
  const s=cells.find(c=>c.door);
  f.face(0,s.l,.72,1.03,.01,red);
  f.face(s.r,L,.72,1.03,.01,red);
  f.box(0,L,h-.14,h,-.007,.085,metal);
}

export function renderWorksFace56b(b,i,builder,base){
  if(!b.works56b||b.f?.[i]&1)return false;
  if(b.i===3297&&(i===6||i===7)){
    office(localFacade47(b,i,builder,base),base,b.h,i===7);
  }else if(b.i===3233||(b.i===3286&&i>=2&&i<=4)){
    const f=localFacade47(b,i,builder,base);
    f.face(0,f.L,-3,b.h,0,ochre);
    if((b.i===3233&&i===2)||(b.i===3286&&i===4)){
      const offset=b.i===3233?-.14:0;
      f.box(0,f.L,3.28+offset,3.42+offset,-.017,.09,metal);
      if(b.i===3233){
        f.box(0,f.L,7.22+offset,7.34+offset,-.018,.085,metal);
        f.box(0,f.L,9.38+offset,9.5+offset,-.018,.085,metal);
      }
    }
  }else return false;
  return true;
}
