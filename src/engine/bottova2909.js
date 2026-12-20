import {squareMesh,drawSquareRoof} from './squareRoofMesh.js';
import {roofBox} from './rimava.js';

// School building 4078 on Bottova. U follows edge 1 and V runs from
// the back of the wings towards the street. Raw heights are relative
// to the SRF1 datum. Pavement returns at .11 and .27 give grade .16.
// Fit on two of every three 33 cm strips. The third is held out.
const grade=.16,eave=6.18;
const dormers=[
  [7.43,10.03,1,0],[14.17,9.96,1,0],
  [1.06,6.66,0,1],[20.65,6.64,0,-1],
  [7.97,2.96,-1,0],[13.74,2.88,-1,0]
];

export function prepareBottova2909(b){
  if(b.i!==2909||b.zbgis||b.p.length!==12||b.ho?.length||b.airborneRoof||b.sectionEave)return;
  const [x,z]=b.p[1],[a,c]=b.p[2],len=Math.hypot(a-x,c-z),dx=(a-x)/len,dz=(c-z)/len;
  const width=Math.max(...b.p.map(([X,Z])=>(X-x)*dz-(Z-z)*dx));
  const plane=(u,v,h)=>[u,-v,h-grade+v*width];
  const left=plane(.8995,0,6.1687),right=plane(-.9544,0,26.8249);
  const front=plane(0,-.9573,16.644),rear=plane(0,.9808,4.2318);
  const end=plane(0,.9365,6.4457);
  const wings=[
    [left,right,front,rear],
    [left,plane(-.8287,0,12.2167),end,front],
    [right,plane(.9494,0,-8.2164),end,front]
  ];
  // Six smaller creases appear in HRES and in the cloud. Intersect
  // their hips and steep cheeks with the primary planes so the tiled
  // roof never continues through a dormer. Sash details are estimates.
  for(const [u,v,tu,tv] of dormers){
    const face=(s,t,h)=>{
      const A=tu*s-tv*t,B=tv*s+tu*t;
      return plane(A,B,h-A*u-B*v);
    };
    wings.push([face(.77,0,8.75),face(-.77,0,8.75),
      face(24,0,8.1+24*.85),face(-24,0,8.1+24*.85),
      face(0,-26,7.88),face(0,22,8.1+22*1.72)]);
  }
  const mesh=squareMesh(b,{edge:1,eave,wings});
  b.bottova2909={mesh,width};
  b.h=eave;
  b.rf={m:'hip'};
  b.r='roofTerra';
  b.estimate={h:eave,source:'scan'};
  b.calibrated=false;
  b.surveyRidge=+mesh.top.toFixed(4);
  b.rise=+(b.surveyRidge-eave).toFixed(4);
}

export function roof2909(b,builder,yTop,key,color){
  const {mesh,width}=b.bottova2909;
  drawSquareRoof(builder,{...b,squareRoof:mesh,square:{color:'#e4d6bc'}},yTop,key,color);
  const {x,z,tx:dx,tz:dz}=mesh,base=yTop-eave;
  const frame={x:x+dz*width,z:z-dx*width,dx,dz};
  const paint=[.78,.65,.51];
  for(const [u,v,tu,tv] of dormers){
    const tx=tu*dx-tv*dz,tz=tv*dx+tu*dz;
    const X=frame.x+dx*u-dz*v,Z=frame.z+dz*u+dx*v;
    const p=(s,h,d)=>[X+s*tx-d*tz,base+h,Z+s*tz+d*tx];
    const pane=(k,l,r,a,c,d)=>builder.addQuad(k,p(l,a,d),p(r,a,d),p(r,c,d),p(l,c,d),
      [0,0],[1,0],[1,1],[0,1],[-tz,0,tx]);
    pane('winGlassModern',-.44,.44,7.18,7.88,.046);
    for(const s of [-.44,0,.44])pane('winFrameDark',s-.033,s+.033,7.17,7.89,.062);
    for(const h of [7.18,7.88])pane('winFrameDark',-.48,.48,h-.03,h+.03,.065);
  }
  // Three independent rectangular clusters. Start below the tiles
  // and cap them at their own height instead of raising the ridge.
  for(const [u,v,top] of [[6.1,5.15,11.31],[15.42,5.02,11.15],[15.61,7.53,11.15]]){
    roofBox(builder,frame,u,v,base+8.49,base+top-.1,.58,.55,'plasterClean',paint);
    roofBox(builder,frame,u,v,base+top-.1,base+top,.73,.68,'anthraciteMetal');
  }
}
