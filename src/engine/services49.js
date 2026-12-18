import {Color} from 'three';
import {roofBox} from './rimava.js';
import {schoolFace} from './schoolFronts.js';

const sizes={2312:8,2360:24,2364:16,2811:8};
const paint=s=>new Color('#'+s).toArray();
const mix=([x,z],[a,c],t)=>[x+(a-x)*t,z+(c-z)*t];
const panel=(x,w,b,t,type='light')=>({x,w,b,t,type});
const regular=(u,d,n)=>Array.from({length:n},(_,i)=>u+i*d);
const bays=(xs,w,rows)=>rows.flatMap(([b,t])=>xs.map(x=>panel(x,w,b,t)));
const frame=([x,z],[u,v])=>{
  const len=Math.hypot(u-x,v-z);
  return {x,z,dx:(u-x)/len,dz:(v-z)/len,len};
};
const offset=(f,u,d)=>[f.x+u*f.dx-d*f.dz,f.z+u*f.dz+d*f.dx];

export function prepareServices49(models){
  for(const b of models){
    if(!sizes[b.i]||b.p.length!==sizes[b.i]||b.ho?.length||b.c!=='commercial'||b.airborneRoof)continue;
    if(b.i===2312){
      if(b.rf?.m==='flat'&&b.use==='trade')b.services49=true;
      continue;
    }
    if(b.i===2811){
      if(b.use!=='individualResidence'||!['mansard','hip'].includes(b.rf?.m))continue;
      b.h=8.11;
      b.rise=4.31;
      b.surveyRidge=12.42;
      b.rf={m:'hip'};
      b.r='roofTerra';
    }else{
      if(b.use!=='publicServices'||b.rf?.m!=='flat')continue;
      // SRF1 parapets 10.80 and 10.97. Nearest pavement medians 1.97
      // and 2.06. The second agrees with an existing 8.96 m BU height.
      // Do not add a floor from the much higher displaced scan strip.
      if(b.i===2360)b.h=8.41;
    }
    if(b.i!==2364){
      b.estimate={source:'scan',h:b.h};
      b.calibrated=false;
    }
    b.services49=true;
  }
}

export function renderServices49(b,builder,dem,grid){
  const p=b.p,base=b.yg+.14,h=b.h;
  const at=([x,z],t)=>[x,base+t,z];
  const box=(f,u,d,lo,hi,w,l,color,key='plasterClean')=>
    roofBox(builder,f,u,d,base+lo,base+hi,w,l,key,color);
  const wall=(a,c,color,cells=[],bands=[])=>{
    if(!schoolFace(b,'services49',builder,base,dem,null,a,c,{cells,color,bands})){
      schoolFace(b,'services49',builder,base,dem,null,a,c,{cells:[],color,bands});
    }
  };
  if(b.i===2312){
    // Rimava shop. Keep the existing street frontage and roof. The
    // HRES image resolves two pairs of rectangular stacks inside the
    // roof, also visible as SRF1 clusters at U~6.5/8 and V~8.4/20.
    // Datum is the parapet. The deck is recessed by .34 m.
    const f=frame(p[5],p[6]);
    for(const v of [8.4,20.05])for(const x of [6.5,8]){
      const u=x-.18,d=v-30.18,level=h+(x===8?2.66:2.41);
      box(f,u,d,h+.02,h+.21,.96,1.34,paint('8d8e8d'));
      box(f,u,d,h+.19,level-.16,.64,1.02,paint('d5d4ce'));
      box(f,u,d,level-.16,level-.08,.68,1.06,paint('585554'));
      box(f,u,d,level-.08,level,.82,1.2,paint('b8bbba'));
    }
    return false;
  }
  if(b.i!==2811){
    // Registered long walls continue behind the cadastral projections.
    // GKÚ ortho shows continuous rectangular roof sheets on both buildings.
    // Start at the end with the vertical pair of openings and red spandrel.
    const dark=b.i===2360;
    const ring=(dark?[14,15,20,1]:[4,5,14,15]).map(k=>p[k]);
    grid.addPolygon(ring);
    const [a,c,d,e]=ring;
    const warm=paint('e0d9ce'),ash=paint('b9b6b0'),rust=paint('925648');
    const strip=(l,r,b,t,color)=>({l,r,b,t,color});
    const rows=[[1.92,3.54],[5.53,7.12]];
    const end=dark?6.14:5.86;
    wall(a,c,warm,bays([end],1.53,[[.94,3.39],[4.43,7.01]]),
      [strip(end-.82,end+.82,3.38,h,rust),strip(0,14,-.4,.42,ash)]);
    // Visible piers on the long sunny face at 1.7, 3.7, 5.7, 7.7 m
    // and 13.7 to 23.7 m. Interpolate the obscured panes of each row.
    const rhythm=regular(1.7,2,12);
    wall(c,d,warm,[...bays(rhythm.filter((_,k)=>k!==4&&k!==5),1.33,rows),
      panel(10.65,2.44,4.52,5.25),panel(10.65,2.26,0,2.81,'door')],
      [strip(0,26,-.45,.81,ash)]);
    const f=frame(c,d);
    box(f,10.65,.29,2.95,3.12,3.35,.76,ash);
    wall(d,e,warm);
    // 2360 has a broad blank return. The other building has 2 m
    // spacing on the shaded return too, most legible on its upper row.
    wall(e,a,warm,dark?[]:bays(regular(1.5,2,12),1.32,rows),
      [strip(0,26,-.35,dark?2.45:.66,ash)]);
    const cap=paint('babdbb');
    for(let i=0;i<4;i++){
      const g=frame(ring[i],ring[(i+1)%4]);
      box(g,g.len/2,0,h-.01,h+.42,g.len+.12,.14,cap);
    }
    builder.addQuad('roofFlatWhite',...ring.map(q=>at(q,h+.36)),[0,0],[3,0],[3,6],[0,6],[0,1,0],
      paint(dark?'938d88':'b0b3b0'));
    return true;
  }

  // Šrobárova 748/39. Atlas 2811_7 and the registered wall agree
  // on six tall upper lights, four low ones and two separate portals.
  grid.addPolygon(p);
  const peach=paint('d5b9ab'),sand=paint('ead8c7'),stone=paint('afa094');
  const upper=[2.09,4.43,8.26,10.95,14.95,17.26];
  // The two portals are opaque. The red cast in both recesses is
  // present at every sampled height, stronger on the left than the
  // right. SRF1 places the faces .19 m and .22 m behind the plaster.
  const entries=[[4.41,1.49,.19,'813b33'],[14.98,1.55,.22,'503030']];
  wall(p[7],p[0],peach,[
    ...bays(upper,1.26,[[3.47,5.45]]),
    ...bays([2.21,8.28,11.02,17.32],.91,[[.79,1.91]]),
    ...entries.map(([x,w,depth])=>({...panel(x,w,0,2.13,'recess'),depth:depth+.055}))
  ],[{l:0,r:20,b:-.6,t:.69,color:stone}]);
  const f=frame(p[7],p[0]);
  const dark=paint('352b2b');
  for(const [u,w,depth,color] of entries){
    const foot=dem.surfaceAt(...offset(f,u,0))-base-.047;
    box(f,u,-depth-.022,foot,2.13,w,.044,paint(color));
    box(f,u,-depth+.006,foot,2.12,.021,.022,dark);
    box(f,u,.028,2.13,2.21,w+.13,.088,stone);
    for(const dir of [-1,1])box(f,u+dir*(w+.068)/2,.022,foot,2.13,.068,.071,stone);
  }
  // The small orange cabinet between the first door and window
  // occupies U=6.68..7.07 in the coloured section. Keep its face blank.
  box(f,6.875,.043,1.17,1.58,.49,.104,paint('be7547'));
  for(const [lo,hi,d] of [[2.52,2.6,.09],[7.54,7.69,.2],[7.85,8.11,.29]]){
    box(f,f.len/2,d*.4,lo,hi,f.len,d,sand);
  }
  for(const x of upper){
    for(const j of [-1,1])box(f,x+j*.676,.035,3.42,5.56,.092,.093,sand);
    box(f,x,.076,5.47,5.58,1.47,.16,sand);
    box(f,x,.07,3.35,3.43,1.52,.17,sand);
  }
  for(const i of [0,1,2,3,4,5,6])wall(p[i],p[i+1],peach);
  // One gable and one hip, not a central flat mansard. The left
  // gable follows the 12.4 m apex visible on the SRF1 side section.
  const peak=h+4.31;
  const left=at(mix(p[6],p[7],.515),peak),right=at(offset(f,12.9,-7.16),peak);
  // Give each pitch a single UV basis along its eaves to avoid a
  // conspicuous diagonal seam through the rows of clay tiles.
  const pitch=(A,B,C,D)=>{
    const g=frame([A[0],A[2]],[B[0],B[2]]);
    const run=([x,,z])=>(x-g.x)*g.dx+(z-g.z)*g.dz;
    const rise=([x,y,z])=>Math.hypot((z-g.z)*g.dx-(x-g.x)*g.dz,y-A[1]);
    const uv=q=>[run(q)/3.2,rise(q)/3.2];
    const tri=(a,c,d)=>builder.addTri('roofTerra',a,c,d,uv(a),uv(c),uv(d),[0,1,0],null,true);
    tri(A,B,C);
    if(D)tri(A,C,D);
  };
  const [a,c,d,e]=[7,0,1,6].map(i=>at(p[i],h));
  pitch(a,c,right,left);
  pitch(c,d,right);
  // Split the rear pitch around the small flat annex. Its two
  // junctions are not collinear with the main rear corners.
  const inside=left.map((n,i)=>n+(right[i]-n)*.79);
  const x=at(p[2],h),y=at(p[5],h);
  pitch(d,x,inside,right);
  pitch(x,y,inside);
  pitch(y,e,left,inside);
  const gable=frame(p[6],p[7]);
  builder.addTri('plasterClean',e,a,left,[0,0],[gable.len/4,0],[gable.len*.515/4,4.31/4],
    [-gable.dz,0,gable.dx],peach);
  const annex=p.slice(2,6).map(q=>at(q,h));
  for(const [A,B,C] of [[0,1,2],[0,2,3]]){
    const tri=[annex[A],annex[B],annex[C]];
    builder.addTri('roofFlatWhite',...tri,...tri.map(([x,,z])=>[x/4,z/4]),[0,1,0],stone);
  }
  // Roof fixture in the orthophoto and short isolated 13.15 m returns.
  box(f,6.12,-6.03,h+2.9,h+4.83,1.06,.69,stone);
  box(f,6.12,-6.03,h+4.83,h+4.95,1.17,.79,paint('77665f'));
  return true;
}
