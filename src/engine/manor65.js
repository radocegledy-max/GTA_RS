import {Color} from 'three';
import {buildElevation} from './squareMasonry.js';
import {squareMesh,drawSquareRoof} from './squareRoofMesh.js';
import {roofBox} from './rimava.js';

// Kaštieľ, Tomašovská 19/57. SRF1 pass 49 resolves the near hip,
// projecting portico, two stacks and the octagonal tower separately.
// The GKÚ HRES plan locates the roof breaks. Pass 9 independently
// reaches 21.30 m at the tower. The 22.84 m finial is visible only in 49.
// Colours, details of the capitals, and openings behind the trees
// are approximations. The source ring remains the editable ground plan.
const eave=9.64;
export function prepareManor65(models){
  const b=models.find(q=>q.i===1664);
  if(!b||b.c!=='historic'||b.p?.length!==18||b.ho?.length||b.zbgis||b.square||!b.rf||b.airborneRoof)return;
  b.manor65=true;
  b.h=eave;
  b.rf={m:'hip'};
  b.r='roofChurchTerra';
  b.estimate={source:'scan',h:eave};
  b.surveyRidge=22.84;
  b.rise=13.2;
  b.calibrated=false;
}

const pigment=s=>new Color(s).toArray();
const stone=pigment('#d0c3ac'),ivory=pigment('#efe4cf');
const plaster='plasterClean',tile='roofChurchTerra';
const length=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const mid=([x,z],[a,c])=>[(x+a)/2,(z+c)/2];
export function renderManor65(b,builder,dem,grid){
  const p=b.p,base=b.yg+.14,h=b.h;
  const [x,z]=p[15],span=length(p[15],p[0]),dx=(p[0][0]-x)/span,dz=(p[0][1]-z)/span;
  const frame={x,z,dx,dz};
  const uv=(u,v)=>[x+dx*u-dz*v,z+dz*u+dx*v];
  const box=(u,v,w,d,s,t,c=ivory,k=plaster)=>roofBox(builder,frame,u,v,base+s,base+t,w,d,k,c);
  const at=([x,z],level)=>[x,base+level,z];
  const wall=(a,c,s,t,color=ivory)=>{
    const l=length(a,c);
    builder.addQuad(plaster,at(a,s),at(c,s),at(c,t),at(a,t),[0,0],[l/3,0],[l/3,1],[0,1],
      [(a[1]-c[1])/l,0,(c[0]-a[0])/l],color);
  };
  const tri=(k,A,B,C,N,color)=>{
    const d=(a,c)=>Math.hypot(a[0]-c[0],a[1]-c[1],a[2]-c[2]);
    const w=d(A,B),l=d(A,C),u=(w*w+l*l-d(B,C)**2)/(2*w);
    builder.addTri(k,A,B,C,[0,0],[w/3,0],[u/3,Math.sqrt(Math.max(0,l*l-u*u))/3],N,color,true);
  };
  const street=[...p.slice(0,16)];
  grid.addPolygon(street);
  // Two parallel window axes at 1.4 and 5.1 m from the left return.
  // The unobserved far elevation uses the same bay widths.
  function facade(i,j,xs,upper=xs,door=false){
    const a=p[i],c=p[j],l=length(a,c);
    const tx=(c[0]-a[0])/l,tz=(c[1]-a[1])/l;
    const windows=us=>us.map(x=>({x,w:1.04,type:'light'}));
    const lower=windows(xs);
    if(door)lower.push({x:l/2,w:1.7,t:3.98,type:'door'});
    buildElevation(builder,{eave,color:'#e2d6c1',ground:'#ded0b8',trim:'#f5ebd6',
      casement:'#f5ede1',style:'classic',floors:[
        {bottom:2.41,top:4.02,openings:lower},
        {bottom:6.37,top:7.94,openings:windows(upper)}
      ]},b.i,a,[tx,tz],[-tz,0,tx],l,base,h,u=>dem.surfaceAt(a[0]+u*tx,a[1]+u*tz)-base);
  }
  facade(0,1,[1.45,5.08]);
  facade(1,2,[],[3.29,9.43]);
  facade(2,3,[1.84,5.45,9.04]);
  facade(6,7,[1.94,5.52,9.13]);
  for(const i of [3,4,5,7,13])wall(p[i],p[i+1],-2.6,h,stone);
  facade(14,15,[2.46,6.12]);
  facade(15,0,[1.31,6.64],[2.65,5.13],true);

  // The two internal corners in the octagon clip the hip, avoiding
  // a second roof under the turret. The gable continues into the hip.
  const A=uv(-6.72,-5.11),B=uv(-6.67,-7.55);
  const body=[p[15],...p.slice(0,9),B,A,p[13],p[14]];
  const roof=squareMesh({p:body},{edge:0,eave:h,wings:[
    [[1.03,0,h+8.08],[-1.03,0,h+16.18],[0,1.055,h],[0,-1.055,h+12.02]],
    [[.488,0,h],[-.488,0,h+.488*span],[0,-1,h+4.4]]
  ]});
  drawSquareRoof(builder,{...b,square:{color:'#ded0b8'},squareRoof:roof},base+h,tile,[.88,.8,.76]);
  for(const [u,t] of [[9.72,16.35],[-2.24,16.24]]){
    box(u,-5.8,1.55,.77,h+4.3,h+t-eave-.14,stone);
    box(u,-5.8,1.66,.9,h+t-eave-.14,h+t-eave,ivory);
  }

  // The upper support centres in 49 project to 0.4, 3.3, 5.5 and
  // 8.3 m in the ortho frame. Fit their spacing to the cadastral edge.
  const ledge=h*.482,rail=ledge+1.49,ceiling=h-.88;
  box(span/2,2.4,span,4.84,ledge,ledge+.39,stone);
  box(span/2,2.4,span+.18,4.99,ledge+.36,ledge+.47,ivory);
  for(const u of [.3,2.97,5.17,span-.3]){
    box(u,4.51,.59,.56,-1.34,ledge,stone);
    box(u,4.51,.74,.72,ledge-.36,ledge,ivory);
    box(u,4.51,.44,.44,ledge+.47,ceiling,ivory);
    for(const y of [rail-.12,ceiling-.31])box(u,4.51,.59,.56,y,y+.23,stone);
    grid.addPolygon([[u-.34,4.19],[u-.34,4.83],[u+.34,4.83],[u+.34,4.19]].map(([u,v])=>uv(u,v)));
  }
  for(const [u,v,w,d] of [[span/2,4.58,span,.22],[.2,2.3,.22,4.6],[span-.2,2.3,.22,4.6]]){
    box(u,v,w,d,ledge+.47,rail-.14,stone);
    box(u,v,w+.15,d+.15,rail-.14,rail,ivory);
  }
  box(span/2,2.37,span,4.9,ceiling,h-.2,stone);
  box(span/2,2.42,span+.18,5.04,h-.2,h,ivory);
  grid.addCeiling?.([p[15],p[16],p[17],p[0]],base+ledge);
  const peak=h+1.98,front=at(mid(p[16],p[17]),peak),rear=at(mid(p[15],p[0]),peak);
  tri(plaster,at(p[16],h),at(p[17],h),front,[-dz,0,dx],ivory);
  for(const [a,c] of [[p[16],p[15]],[p[17],p[0]]]){
    tri(tile,at(a,h),front,rear,[0,1,0]);
    tri(tile,at(a,h),at(c,h),rear,[0,1,0]);
  }

  // At Y 14.7 the light octagonal drum gives way to the darker
  // bell-shaped cap. Successive radii are fitted to the observed side
  // of the spire. The thin metal tip remains part of the same mesh.
  const rim=[...p.slice(8,14),A,B],centre=uv(-9.45,-6.1);
  const octagon=scale=>rim.map(q=>q.map((v,k)=>centre[k]+(v-centre[k])*scale));
  for(let i=0;i<8;i++){
    const a=rim[i],c=rim[(i+1)%8];
    wall(a,c,i<5?-2.6:h-.05,h+4.88,stone);
    wall(a,c,h+4.88,h+5.23,ivory);
  }
  let ring=rim,level=h+5.23;
  for(const [scale,rise] of [[.98,5.62],[.77,6.77],[.65,7.56],[.42,8.35],[.38,10.58],
    [.32,11.02],[.13,11.96],[.034,12.28]]){
    const next=octagon(scale),top=h+rise;
    for(let i=0;i<8;i++){
      const j=(i+1)%8;
      const a=at(ring[i],level),c=at(ring[j],level),d=at(next[j],top),e=at(next[i],top);
      tri('roofSlate',a,c,d,[0,1,0],[.68,.56,.58]);
      tri('roofSlate',a,d,e,[0,1,0],[.68,.56,.58]);
    }
    ring=next;level=top;
  }
  for(let i=0;i<8;i++)tri('roofSlate',at(ring[i],level),at(ring[(i+1)%8],level),
    at(centre,h+13.2),[0,1,0],[.49,.47,.42]);
}
