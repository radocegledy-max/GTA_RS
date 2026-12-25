import {localFacade47} from './retail47.js';
import {buildElevation} from './squareMasonry.js';
import {squareMesh,drawSquareRoof} from './squareRoofMesh.js';

// Nám. M. Tompu 609/1. Ground-floor axes from 12 individual atlas crops.
// The five blind recesses on #12 are plaster, even in the coloured SRF.
// The front three faces use the SRF1 recesses. The back is less
// certain: keep the measured exterior course instead of inventing doors.
const lower={
  0:[3.84],1:[3.31],3:[1.21,4.03,6.83,9.65,12.41],5:[2.15,8.24],
  7:[1.44,4.24,7.04,9.84,12.64],9:[3.43],10:[3.62],
  12:[1.46,4.27,7.06,9.87,12.64],14:[3.94],15:[4.06],
  26:[3.97],28:[1.42,4.22,7,9.82,12.65]
};
const rear={17:[2.03,4.88,7.76,10.6,13.43,16.3,19.14,22],19:[1.36,4.14,6.93,9.72,12.52],25:[2.28]};
const color='#e5e3dd';
export function tompuFront47(i){
  const axes=lower[i]??rear[i]??[];
  const low=i===28||i===26||i===0||i===25||i===17||i===19;
  const openings=axes.map(x=>({x,w:1.13,type:i===12?'niche':'arch'}));
  // The axis over the timber portal is a real upper opening. The
  // rectified image ends at the lower cornice. SRF1 continuous recess
  // spans 4.49–5.95 m, while both outer bays have the same head course.
  if(i===5)openings.splice(1,0,{x:5.2,w:1.94,type:'portal',b:0,t:4.45});
  const high=i===5?[2.15,5.2,8.24]:axes;
  const street=[1,3,5,7,9].includes(i);
  return {style:'classic',pilasters:!street,color,trim:'#f4f0e5',casement:'#533730',woodenPortal:true,
    eave:i===5?13.12:11.14,floors:[
      {bottom:street?1.83:low?.83:1.56,top:street?4.17:low?3.19:3.94,openings},
      {bottom:i===5?6.63:low?5.43:6.32,top:i===5?9.96:street?8.48:low?7.53:8.13,
       openings:high.map(x=>({x,w:i===5?1.46:1.22,type:i===5?'arch':'window'}))}
    ]};
}

// Ridge lines and both glazed inner spans are visible in GKÚ/NLC 2024.
// The surrounding hips are close to 15.5 m. The raised entrance wing
// has a separate ridge at 17.50 m in passes 20, 30 and 31 after aligning
// the forecourt. Only a narrow rod reaches 20.35 m. See tompu67_runs.py.
function roof(b){
  const eave=11.14;
  const hip=(a,c,l,r,u=.74,v=.73)=>[
    [u,0,eave-a*u],[-u,0,eave+c*u],[0,v,eave-l*v],[0,-v,eave+r*v]];
  const mesh=squareMesh(b,{edge:1,eave,wings:[
    hip(-.18,53.42,.06,11.05),hip(-.18,53.42,17.55,28.66),
    hip(-.18,10.98,.06,28.66),hip(41.8,53.42,.06,28.66),
    [[.96,0,eave-19.76*.96],[-.96,0,eave+33.02*.96],
      [0,.85,13.38],[0,-.85,13.38+28.69*.85]]
  ]});
  mesh.wallLevels={5:13.12};
  return mesh;
}
export function renderTompu47(b,builder,dem){
  if(b.i!==4709||b.p.length!==30||b.p[5][0]!==43.7||b.p[6][1]!==-247.4)return false;
  const base=b.yg+.14;
  for(const [i,[x,z]] of b.p.entries()){
    const [a,c]=b.p[(i+1)%b.p.length],len=Math.hypot(a-x,c-z),dx=(a-x)/len,dz=(c-z)/len;
    const plan=tompuFront47(i);
    const height=plan.eave+b.h-11.14;
    buildElevation(builder,plan,b.i,[x,z],[dx,dz],[-dz,0,dx],len,base,height,
      u=>dem.surfaceAt(x+u*dx,z+u*dz)-base);
    if(lower[i])renderTompuStone62({...b,h:height},i,builder,base,plan);
    if(i===5)entranceCrown(b,builder,base,plan,height);
    if([1,3,7,9,10,12,14,15].includes(i)){
      const f=localFacade47(b,i,builder,base);
      for(const {x} of plan.floors[1].openings){
        const y=b.h-2.02;
        f.box(x-.82,x+.82,y-.39,y-.06,-.02,.16,shadow);
        f.box(x-.99,x+.99,y-.06,y+.075,-.02,.245,limestone);
      }
    }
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
  roofDetails(b,builder,mesh,Y);
  return true;
}

// The lower archivolts differ from bay to bay. Stone joints radiate
// over the arched windows on the entrance wing, but the left side in
// 4709_7 and 4709_9 has a smooth reveal. The five blind fields on
// 4709_12 get the same mouldings, with no glass or illuminated surface.
function renderTompuStone62(b,i,builder,base,plan){
  const f=localFacade47(b,i,builder,base),{L,p,n}=f;
  const y=v=>v*b.h/plan.eave,low=plan.floors[0];
  const ash=[.714,.692,.649],sand=[.878,.85,.803],deep=[.349,.333,.319],bronze=[.12,.06,.04];
  const box=(l,r,s,t,d,col)=>f.box(l,r,y(s),y(t),-.01,d,col);
  const strip=(l,r,s,t,d,col)=>f.face(l,r,y(s),y(t),d,col);
  const panel=(a,c,d,e,col)=>builder.addQuad('plasterClean',a,c,d,e,[0,0],[1,0],[1,1],[0,1],n,col);
  for(const q of low.openings){
    const portal=q.type==='portal',u=q.x,r=q.w/2,spring=(q.t??low.top)-q.w*.48;
    const arc=(a,plus,d)=>p(u+(r+plus)*Math.cos(a),y(spring+(r*.96+plus)*Math.sin(a)),d);
    if(i!==7&&i!==9){
      const size=portal?.299:i===3||i===12?.23:.383;
      const count=portal?13:9;
      for(let j=0;j<count;j++){
        const a=Math.PI*j/count,c=Math.PI*(j+1)/count,g=portal?0:.012;
        panel(arc(a+g,.028,.142),arc(a+g,size,.142),arc(c-g,size,.142),arc(c-g,.028,.142),sand);
        panel(arc(a+g,size,.142),arc(a+g,size,.004),arc(c-g,size,.004),arc(c-g,size,.142),ash);
      }
    }
    if(!portal){
      const z=low.bottom;
      box(u-r-.147,u+r+.147,z-.095,z-.042,.218,q.type==='niche'?ash:bronze);
      if(q.type!=='niche'){
        const v=spring-.026;
        strip(u-r,u+r,v-.038,v+.036,-.067,bronze);
      }
    }else{
      for(const x of [u-r-.159,u+r+.159])box(x-.145,x+.145,.02,spring,.129,sand);
      // The dark plaque to the right of the entrance is visible. Its
      // lettering cannot be read in the photograph.
      box(6.56,7.16,2.18,2.43,.094,bronze);
    }
  }
  if([1,10,14,15].includes(i)){
    for(let j=0;j<8;j++){
      const width=j%2?.466:.758,z=.9+j*.42;
      for(const l of [0,L-width])box(l,l+width,z,z+.387,.066,sand);
    }
  }
  if(i===1||i===3||i===7||i===5||i===10||i===14||i===15){
    // Visible grey stone course, interrupted by the portal on face 5.
    for(const [l,r] of i===5?[[0,3.92],[6.48,L]]:[[0,L]]){
      box(l,r,.014,.716,.067,deep);
      box(l,r,.716,.796,.118,ash);
    }
  }
}

const limestone=[.82,.81,.76],shadow=[.46,.44,.397],sheet=[.192,.153,.149];
const up=[0,1,0];

// The rectified photographs mostly end above the ground floor.
// Pass 30 resolves the three arched upper openings, individual
// triangular hoods, dentil course and raised parapet of the portal.
function entranceCrown(b,builder,base,plan,height){
  const f=localFacade47(b,5,builder,base);
  const delta=height-13.12;
  const p=(u,y,v)=>f.p(u,y+delta,v);
  const band=(l,r,s,t,d,paint,back=-.02)=>f.box(l,r,s+delta,t+delta,back,d,paint);
  const quad=(a,c,d,e,n,paint)=>builder.addQuad('plasterClean',a,c,d,e,
    [0,0],[1,0],[1,1],[0,1],n,paint,true);
  for(const {x} of plan.floors[1].openings){
    band(x-1.18,x+1.18,10.05,10.21,.28,shadow);
    band(x-1.36,x+1.36,10.21,10.32,.40,limestone);
    builder.addTri('plasterClean',p(x-1.33,10.32,.18),p(x+1.33,10.32,.18),p(x,10.87,.18),
      [0,0],[1,0],[.5,1],f.n,shadow);
    for(const edge of [x-1.49,x+1.49]){
      quad(p(edge,10.24,.42),p(x,10.83,.42),p(x,11.01,.42),p(edge,10.42,.42),f.n,limestone);
      quad(p(edge,10.42,.42),p(x,11.01,.42),p(x,11.01,-.02),p(edge,10.42,-.02),up,sheet);
      quad(p(edge,10.24,.42),p(x,10.83,.42),p(x,10.83,-.02),p(edge,10.24,-.02),[0,-1,0],shadow);
    }
    const rail=8.34*height/13.12;
    f.face(x-.73,x+.73,rail-.042,rail+.042,-.067,[.107,.046,.023]);
  }
  band(0,f.L,11.88,12.02,.17,limestone);
  band(0,f.L,12.32,12.42,.29,shadow);
  for(let i=0;i<14;i++){
    const u=f.L*(i+.5)/14;
    band(u-.145,u+.145,12.42,12.77,.45,limestone);
  }
  band(-.06,f.L+.06,12.78,12.95,.57,limestone);
  band(-.12,f.L+.12,12.95,13.13,.73,limestone);
  band(-.13,f.L+.13,13.13,13.28,.82,sheet);
  band(.05,f.L-.05,13.11,15.10,.015,limestone,-.31);
  band(.05,f.L-.05,15.09,15.24,.09,shadow,-.38);
  for(const u of [.25,f.L-.25]){
    band(u-.235,u+.235,13.25,15.24,.095,limestone,-3.38);
    band(u-.275,u+.275,15.24,15.33,.16,shadow,-3.48);
  }
}

// Skylight groups in GKÚ/NLC, in metres relative to edge 1. The
// lower pitched wings are stepped around two glazed interior wells.
// Use the actual roof planes for every frame, including the raised hip.
function roofDetails(b,builder,mesh,yTop){
  const origin=yTop-mesh.eave;
  const f=localFacade47(b,1,builder,origin);
  const pos=(u,v,h)=>f.p(u,h,-v);
  const height=(u,v)=>Math.max(mesh.eave,...mesh.wings.map(wing=>
    Math.min(...wing.map(([a,c,d])=>a*u+c*v+d))));
  const q=(key,pts,n,col)=>builder.addQuad(key,...pts,[0,0],[1,0],[1,1],[0,1],n,col,true);
  function light(u,v,cross=false){
    const w=cross?.47:.36,d=cross?.36:.47;
    const rect=(margin,h)=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>{
      const x=u+(w-margin)*i,z=v+(d-margin)*j;
      return pos(x,z,height(x,z)+h);
    });
    const rim=rect(0,.067),base=rect(0,-.045);
    const normals=[f.n,[f.a,0,f.c],[-f.n[0],0,-f.n[2]],[-f.a,0,-f.c]];
    for(let i=0;i<4;i++){
      const j=(i+1)%4;
      q('plasterClean',[rim[i],rim[j],base[j],base[i]],normals[i],sheet);
    }
    q('plasterClean',rim,up,[.61,.62,.6]);
    q('winGlassModern',rect(.063,.082),up);
  }
  for(const u of [4.58,9.05,13,16.58,24.8,25.81,27.29,28.20,33.67,36.64,40.31,44.22,48.55])
    light(u,1.88);
  for(const u of [4.44,9.10,11.72,15.2,17.88,19.65,41.21,43.8,48.27])light(u,27.0);
  for(const u of [1.80,51.25])for(const v of [4.45,8.75,11.32,13.83,17.35,19.94,23.89])
    light(u,v,true);
  for(const u of [12.9,16.46,36.58,40.1])for(const v of [9.79,18.95])light(u,v);
  for(const [u,vs] of [[22.54,[4.81,8.77,9.69,12.41,13.33,15.74,16.66,19.08,26.39]],
                       [30.44,[4.81,8.77,9.69,12.41,13.33,17.33,19.08,26.39]]])
    for(const v of vs)light(u,v,true);
  // Four boxes on the rear slope. Only the outer pair is clearly
  // resolved by pass 30. The inner pair follows the same section.
  for(const [u,v] of [[34.42,26.99],[38.27,26.99],[34.42,21.64],[38.27,21.64]]){
    const top=v>24?14.0:14.94;
    f.box(u-1.11,u+1.11,top-2.1,top-.12,-v-.78,-v+.78,shadow);
    f.box(u-1.19,u+1.19,top-.12,top,-v-.83,-v+.83,[.43,.47,.49]);
  }
  // Slim ridge fittings on the four lower ranges. No hollow shaft
  // inferred from a dark patch on the aerial photograph.
  for(const [u,v] of [[12.52,5.55],[40.36,5.55],[12.35,23.1],[38.93,23.1],
                      [5.4,11.2],[5.4,17.38],[47.62,11.2],[47.62,17.38]]){
    const top=height(u,v)+.37;
    f.box(u-.29,u+.29,top-1.02,top-.061,-v-.29,-v+.29,shadow);
    f.box(u-.36,u+.36,top-.061,top,-v-.36,-v+.36,sheet);
  }
  // A single upright, not a tower. Both 30 and 47 resolve its upper
  // end. Use the normal antenna group to keep it separate from masonry.
  builder.antennaPass?.(true);
  f.box(26.39,26.49,17.09,17.92,-4.95,-4.85,sheet);
  f.box(26.41,26.47,17.92,20.35,-4.93,-4.87,[.33,.35,.37]);
  builder.antennaPass?.(false);
}
