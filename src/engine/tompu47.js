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
  if(i===5)openings.splice(1,0,{x:5.2,w:1.94,type:'portal',b:0,t:4.26});
  const high=i===5?[2.15,5.2,8.24]:axes;
  return {style:'classic',color,trim:'#f4f0e5',casement:'#533730',woodenPortal:true,
    eave:11.14,floors:[
      {bottom:low?.83:1.56,top:low?3.19:3.94,openings},
      {bottom:low?5.43:6.32,top:i===5?8.85:low?7.53:8.13,
       openings:high.map(x=>({x,w:i===5?1.46:1.22,type:'window'}))}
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
    const plan=tompuFront47(i);
    buildElevation(builder,plan,b.i,[x,z],[dx,dz],[-dz,0,dx],len,base,b.h,
      u=>dem.surfaceAt(x+u*dx,z+u*dz)-base);
    if(lower[i])renderTompuStone62(b,i,builder,base,plan);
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
