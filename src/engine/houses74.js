// v74: buildings the owner reported as wrong, drawn from what his street
// photographs show once laid onto the plane of the wall. houses74.json holds
// every opening, moulding and roof plane with the photograph it was read from;
// this file only turns those numbers into faces.
//  houses – drawn whole (4224 and its lean-to, the house 4641+4642, 4643 with the garage)
//  faces  – single walls of buildings whose other walls and roof stay (2022, 2436, 3135)
//  depot  – second row of windows, eaves and the south-east gable of 6535
import {Color} from 'three';
import data from '../data/houses74.json' with {type:'json'};
import {perforatedWall} from './facadePlan.js';

const PLASTER=[.882,.855,.795];
export const tint74=hex=>{
  const c=new Color(hex);
  return [c.r,c.g,c.b].map((v,i)=>Math.min(1.6,v/PLASTER[i]));
};
const linear=hex=>new Color(hex).toArray();
const PLAIN='plasterClean',MATS={brick53:'brick53',stone:'brick53',rubble:'plinth69',tile:'tile65',sheet:'sheet53'};
// Stones of the plinths are half as large again as a brick.
const SCALE={brick53:[2.2,1.28],stone:[3.4,2.1],rubble:[1.7,1.7],[PLAIN]:[4.2,4.2]};
// plinth69 is the stone texture with the colour of the building (wallColors69.js).
const STONE=[.294,.271,.244];
const paintOf=(mat,hex)=>mat==='rubble'?linear(hex).map((v,i)=>Math.min(1.6,v/STONE[i])):mat==='sheet'||mat==='tile'?tint74(hex):mat==='brick53'||mat==='stone'?linear(hex).map(v=>Math.min(1.5,v*1.25)):tint74(hex);

export function frame74(o,e){
  const L=Math.hypot(e[0]-o[0],e[1]-o[1]),t=[(e[0]-o[0])/L,(e[1]-o[1])/L];
  return {o,L,t,n:[-t[1],t[0]]};
}

// Drawing tools on one wall: u along it, y above base, d in front of it.
function tools(builder,{o,t,n},base){
  const N=[n[0],0,n[1]],T=[t[0],0,t[1]],B=[-t[0],0,-t[1]];
  const P=(u,y,d=0)=>[o[0]+t[0]*u+n[0]*d,base+y,o[1]+t[1]*u+n[1]*d];
  const quad=(mat,hex,a,b,c,d,nn,uv)=>builder.addQuad(MATS[mat]??mat,a,b,c,d,...uv,nn,hex&&paintOf(mat,hex));
  const face=(mat,hex,u0,u1,y0,y1,d)=>{
    const [sx,sy]=SCALE[mat]??SCALE[PLAIN];
    quad(mat,hex,P(u0,y0,d),P(u1,y0,d),P(u1,y1,d),P(u0,y1,d),N,[[u0/sx,y0/sy],[u1/sx,y0/sy],[u1/sx,y1/sy],[u0/sx,y1/sy]]);
  };
  const box=(u0,u1,y0,y1,d0,d1,hex,mat=PLAIN)=>{
    const [sx,sy]=SCALE[mat]??SCALE[PLAIN],w=[[0,0],[(d1-d0)/sx,0],[(d1-d0)/sx,(y1-y0)/sy],[0,(y1-y0)/sy]];
    const f=[[0,0],[(u1-u0)/sx,0],[(u1-u0)/sx,(d1-d0)/sy],[0,(d1-d0)/sy]];
    face(mat,hex,u0,u1,y0,y1,d1);
    quad(mat,hex,P(u0,y1,d0),P(u1,y1,d0),P(u1,y1,d1),P(u0,y1,d1),[0,1,0],f);
    quad(mat,hex,P(u0,y0,d0),P(u1,y0,d0),P(u1,y0,d1),P(u0,y0,d1),[0,-1,0],f);
    quad(mat,hex,P(u0,y0,d0),P(u0,y0,d1),P(u0,y1,d1),P(u0,y1,d0),B,w);
    quad(mat,hex,P(u1,y0,d0),P(u1,y0,d1),P(u1,y1,d1),P(u1,y1,d0),T,w);
  };
  const tri=(hex,a,b,c,nn,mat=PLAIN)=>builder.addTri(MATS[mat]??mat,a,b,c,[0,0],[1,0],[.5,1],nn,paintOf(mat,hex));
  return {P,N,T,B,quad,face,box,tri};
}

// Plane roof polygon [[u,y,depth behind the wall],...]; tiles run along the eave.
function roofPlane(builder,f,base,kind,hex,poly,soffit=null){
  const p=poly.map(([u,y,d])=>[f.o[0]+f.t[0]*u-f.n[0]*d,base+y,f.o[1]+f.t[1]*u-f.n[1]*d]);
  const a=p[0],s=(i,j)=>p[i].map((v,k)=>v-p[j][k]),x=s(1,0),z=s(p.length-1,0);
  let n=[x[1]*z[2]-x[2]*z[1],x[2]*z[0]-x[0]*z[2],x[0]*z[1]-x[1]*z[0]];
  const m=Math.hypot(...n);
  n=n.map(v=>v/m*(n[1]<0?-1:1));
  const k=Math.hypot(n[0],n[2])||1,h=[n[2]/k,0,-n[0]/k],up=[n[1]*h[2],n[2]*h[0]-n[0]*h[2],-n[1]*h[0]];
  const uv=v=>{
    const q=v.map((w,i)=>w-a[i]),along=q[0]*h[0]+q[2]*h[2],rise=q[0]*up[0]+q[1]*up[1]+q[2]*up[2];
    return kind==='tile'?[along/3.2,rise/.34]:[along/8.4,rise/4.2];
  };
  const color=paintOf(kind,hex);
  for(let i=1;i+1<p.length;i++)builder.addTri(MATS[kind],p[0],p[i],p[i+1],uv(p[0]),uv(p[i]),uv(p[i+1]),n,color);
  if(soffit)for(let i=1;i+1<p.length;i++)builder.addTri(PLAIN,...[p[0],p[i],p[i+1]].map(([q,w,e])=>[q,w-.04,e]),[0,0],[1,0],[1,1],[0,-1,0],tint74(soffit));
}

// Everything on one wall, over the terrain below it.
export function drawWall74(builder,f,base,w,low,ground=null){
  const g=tools(builder,f,base),{P,N,T,B,quad,face,box,tri}=g,{L,o,t}=f,h=w.h;
  const wins=(w.win??[]).flatMap(q=>q.us.map(u=>({...q,l:u-q.w/2,r:u+q.w/2,u})));
  const door=w.door&&{...w.door,l:w.door.u-w.door.w/2,r:w.door.u+w.door.w/2,g:ground?ground(w.door.u):0};
  const [ph=0,phex=w.hex,pmat=PLAIN]=w.plinth??[],po=w.plinth?.06:0;
  // Plinth down into the terrain, open at the door.
  for(const [l,r] of door?[[0,door.l],[door.r,L]]:[[0,L]]){
    face(pmat,phex,l,r,Math.min(low,-.3),ph,po);
    if(po)box(l,r,ph-.02,ph,0,po,phex);
  }
  const top=w.top2??h,opening=door&&door.t>ph?[door.l,door.r,door.t]:null;
  perforatedWall(builder,o,t,N,L,base,ph,Math.min(h,top),wins,tint74(w.hex),PLAIN,(x,y)=>[x/4.2,y/4.2],opening);
  if(w.top2!=null)tri(w.hex,...(top>h?[P(0,h),P(L,h),P(L,top)]:[P(0,top),P(L,top),P(0,h)]),N);
  if(w.gable)tri(w.hex,P(0,h),P(L,h),P(w.gable[0],w.gable[1]),N);

  for(const [j,q] of wins.entries()){
    const {l,r,b,t:hi}=q,depth=.13,bar=.055,seed=j*7+Math.round(Math.abs(o[0]))%31,frame=q.frame;
    builder.addQuad('sashPane',P(l,b,-depth),P(r,b,-depth),P(r,hi,-depth),P(l,hi,-depth),[seed,0],[seed+.999,0],[seed+.999,1],[seed,1],N,[.05,.085,.115]);
    const uv=[[0,0],[.1,0],[.1,1],[0,1]];
    quad(PLAIN,w.hex,P(l,b,-depth),P(l,b,0),P(l,hi,0),P(l,hi,-depth),T,uv);
    quad(PLAIN,w.hex,P(r,b,-depth),P(r,b,0),P(r,hi,0),P(r,hi,-depth),B,uv);
    quad(PLAIN,w.hex,P(l,hi,-depth),P(r,hi,-depth),P(r,hi,0),P(l,hi,0),[0,-1,0],uv);
    quad(PLAIN,w.hex,P(l,b,-depth),P(r,b,-depth),P(r,b,0),P(l,b,0),[0,1,0],uv);
    const d0=-depth,d1=-depth+.05,head=q.head??0;
    box(l,l+bar,b,hi,d0,d1,frame);box(r-bar,r,b,hi,d0,d1,frame);
    box(l,r,b,b+bar,d0,d1,frame);box(l,r,hi-bar,hi,d0,d1,frame);
    const leaves=q.single?1:q.leaves??2,cross=q.transom&&b+(hi-b)*q.transom;
    for(let k=1;k<leaves;k++){const x=l+(r-l)*k/leaves;box(x-.035,x+.035,b,cross||hi,d0,d1,frame);}
    if(cross)box(l,r,cross-.04,cross+.04,d0,d1+.02,frame);
    if(head)box(l,r,hi-head,hi,d0,-.02,q.casing[1]);
    // A flat segmental head: the wall comes down in the two corners.
    if(q.rise){
      const n=8,at=k=>{const s=k/n*2-1;return [q.u+s*(r-l)/2,hi-q.rise*s*s];};
      for(let k=0;k<n;k++){
        const [xa,ya]=at(k),[xb,yb]=at(k+1);
        quad(PLAIN,w.hex,P(xa,ya,.004),P(xb,yb,.004),P(xb,hi,.004),P(xa,hi,.004),N,uv);
        quad(PLAIN,w.hex,P(xa,ya,-depth),P(xb,yb,-depth),P(xb,yb,.004),P(xa,ya,.004),[0,-1,0],uv);
      }
    }
    if(q.casing){
      const [c,hex]=q.casing;
      box(l-c,l,b,hi+c,0,.045,hex);box(r,r+c,b,hi+c,0,.045,hex);box(l,r,hi,hi+c,0,.045,hex);
      if(!q.sill)box(l-c,r+c,b-.08,b,0,.08,hex);
    }
    if(q.sill){const [m,y0,y1,d,hex]=q.sill;box(q.u-m,q.u+m,y0,y1,0,d,hex);}
    if(q.lintel){const [m,y0,y1,d,hex]=q.lintel;box(q.u-m,q.u+m,y0,y1,0,d,hex);box(q.u-m+.12,q.u+m-.12,y0-.12,y0,0,d*.5,hex);}
  }
  if(door){
    const {l,r,g:y,t:hi}=door,dd=-(door.depth??.18),uv=[[0,0],[1,0],[1,1],[0,1]];
    face(PLAIN,door.hex,l,r,Math.min(low,y)-.1,hi,dd);
    quad(PLAIN,w.hex,P(l,low,dd),P(l,low,0),P(l,hi,0),P(l,hi,dd),T,uv);
    quad(PLAIN,w.hex,P(r,low,dd),P(r,low,0),P(r,hi,0),P(r,hi,dd),B,uv);
    quad(PLAIN,w.hex,P(l,hi,dd),P(r,hi,dd),P(r,hi,0),P(l,hi,0),[0,-1,0],uv);
    const dark='#'+new Color(door.hex).multiplyScalar(.45).getHexString();
    if(door.gate)for(let k=1;k<5;k++)box(l,r,y+(hi-y)*k/5-.012,y+(hi-y)*k/5+.012,dd,dd+.01,dark);
    else{
      const leaves=door.double?2:1,w1=(r-l)/leaves;
      for(let k=0;k<leaves;k++){
        const x=l+k*w1;
        for(const [a,c] of [[.12,.36],[.44,.9]])box(x+.16,x+w1-.16,y+(hi-y)*a,y+(hi-y)*c,dd,dd+.025,dark);
      }
      if(door.double)box((l+r)/2-.02,(l+r)/2+.02,y,hi,dd,dd+.04,dark);
    }
  }
  for(const q of w.boxes??[])box(...q);
  for(const {us,box:[a,c,...rest],hex,mat} of w.repeat??[])for(const u of us)box(u+a,u+c,...rest,hex,mat);
  if(w.arch){
    const {u,r,ring,y,hex,fill}=w.arch,n=14,at=(k,q)=>{const a=Math.PI*(1-k/n);return [u+Math.cos(a)*q,y+Math.sin(a)*q];};
    for(let k=0;k<n;k++){
      const [ax,ay]=at(k,r),[bx,by]=at(k+1,r),[cx,cy]=at(k+1,r+ring),[dx,dy]=at(k,r+ring),uv=[[0,0],[.1,0],[.1,.1],[0,.1]];
      tri(fill,P(u,y,.012),P(ax,ay,.012),P(bx,by,.012),N);
      quad(PLAIN,hex,P(ax,ay,.1),P(bx,by,.1),P(cx,cy,.1),P(dx,dy,.1),N,uv);
      quad(PLAIN,hex,P(dx,dy,0),P(cx,cy,0),P(cx,cy,.1),P(dx,dy,.1),[0,1,0],uv);
      quad(PLAIN,hex,P(ax,ay,0),P(bx,by,0),P(bx,by,.1),P(ax,ay,.1),[0,-1,0],uv);
    }
  }
  for(const q of w.gables??[])gable74(builder,f,base,g,q);
}

// A gable standing on the wall face with its own small ridged roof.
function gable74(builder,f,base,g,q){
  const {P,N,box,tri,quad}=g,{l,r,b,u,t,back,over,hex,rake:[rw,rhex,rd]}=q;
  tri(hex,P(l,b),P(r,b),P(u,t),N);
  for(const [x,s] of [[l,1],[r,-1]]){
    // Raking board along the slope, inside the outline.
    const len=Math.hypot(u-x,t-b),cx=(t-b)/len*rw,k=cx*len/(t-b)*1;
    quad(PLAIN,rhex,P(x,b,rd),P(x+s*k,b,rd),P(u,t-k*(t-b)/Math.abs(u-x),rd),P(u,t,rd),N,[[0,0],[.2,0],[.2,1],[0,1]]);
  }
  for(const c of q.boxes??[])box(...c);
  for(const [a,c,y0,y1] of q.panes??[]){
    box(a-.07,c+.07,y0-.07,y1+.07,0,.03,'#e6e2da');
    builder.addQuad('sashPane',P(a,y0,.034),P(c,y0,.034),P(c,y1,.034),P(a,y1,.034),[a,0],[a+.9,0],[a+.9,1],[a,1],N,[.05,.085,.115]);
  }
  const m=(t-b)/(u-l),y=x=>t-Math.abs(x-u)*m+.06,L=l-.25,R=r+.25;
  for(const x of [L,R]){
    roofPlane(builder,f,base,q.roof,'#62605d',[[x,y(x),-over],[u,y(u),-over],[u,y(u),back],[x,y(x),back]],'#4a3730');
    quad(PLAIN,'#2c2523',P(x,y(x)-.16,over),P(u,y(u)-.16,over),P(u,y(u)+.01,over),P(x,y(x)+.01,over),N,[[0,0],[1,0],[1,.1],[0,.1]]);
  }
}

function hip74({rect:[u0,u1,d0,d1],eave,ridge,from,to}){
  const m=(d0+d1)/2;
  return [
    [[u0,eave,d0],[u1,eave,d0],[to,ridge,m],[from,ridge,m]],
    [[u1,eave,d1],[u0,eave,d1],[from,ridge,m],[to,ridge,m]],
    [[u0,eave,d1],[u0,eave,d0],[from,ridge,m]],
    [[u1,eave,d0],[u1,eave,d1],[to,ridge,m]]
  ];
}

function dormer74(builder,q,base){
  const f=frame74(q.o,q.e),g=tools(builder,{...f,o:[f.o[0]-f.n[0]*q.d,f.o[1]-f.n[1]*q.d]},base),{P,N,T,B,face,tri,quad,box}=g;
  const {l,r,b,h,u,t,hex,over:[side,front],back}=q,m=(t-h)/(u-l),y=x=>t-Math.abs(x-u)*m;
  const uv=[[0,0],[1,0],[1,1],[0,1]];
  face(PLAIN,hex,l,r,b-1,h,0);
  tri(hex,P(l,h),P(r,h),P(u,t),N);
  quad(PLAIN,hex,P(l,b-1,0),P(l,b-1,-back),P(l,h,-back),P(l,h,0),B,uv);
  quad(PLAIN,hex,P(r,b-1,0),P(r,b-1,-back),P(r,h,-back),P(r,h,0),T,uv);
  for(const [a,c] of q.panes??[]){
    box(a-.06,c+.06,q.py[0]-.06,q.py[1]+.06,0,.03,q.frame);
    builder.addQuad('sashPane',P(a,q.py[0],.035),P(c,q.py[0],.035),P(c,q.py[1],.035),P(a,q.py[1],.035),[a,0],[a+.9,0],[a+.9,1],[a,1],N,[.05,.085,.115]);
  }
  const at=d=>d+q.d;
  for(const x of [l-side,r+side]){
    roofPlane(builder,f,base,'tile',q.roof,[[x,y(x)+.08,at(-front)],[u,y(u)+.08,at(-front)],[u,y(u)+.08,at(back)],[x,y(x)+.08,at(back)]],'#5a3324');
    quad(PLAIN,'#4a2a20',P(x,y(x)-.1,front),P(u,y(u)-.1,front),P(u,y(u)+.09,front),P(x,y(x)+.09,front),N,uv);
  }
}

const same=(b,x,z)=>b.p.some(p=>Math.hypot(p[0]-x,p[1]-z)<.05);
// The hand model applies only while the plan it was measured on is unchanged.
const plan={4224:[-916.8,-218.4],4641:[-606.2,-363.4],4642:[-623.9,-350.4],4643:[-588.9,-376.3]};
export const isHouse74=b=>{
  const id=b?.partOf??b?.i,q=plan[id];
  return !!q&&(id===4224?b.partOf===4224:true)&&(b.i===1422401||same(b,...q));
};

// Returns true when the building is drawn here and the general path must not.
export function renderHouses74(b,builder,dem,grid){
  if(!isHouse74(b))return false;
  // 4642 is the left end of one house with 4641, which draws the rest of it.
  const spec=data.houses[b.i===1422400?'4224':b.i===1422401?'422401':b.i],base=b.yg+.14,low=(b.y0??b.yg)-2.5-base;
  if(spec.collider!==false)grid?.addPolygon?.((spec.collider??b.p).map(q=>[...q]));
  if(b.i===4643)grid?.addPolygon?.([[-606.37,-363.37],[-603.4,-365.57],[-606.4,-369.6],[-609.35,-367.38]]);
  for(const w of spec.walls){
    const f=frame74(w.o,w.e);
    drawWall74(builder,f,base,w,low,u=>dem.surfaceAt(w.o[0]+f.t[0]*u+f.n[0]*.4,w.o[1]+f.t[1]*u+f.n[1]*.4)-base);
  }
  for(const q of spec.roofs??[]){
    const f=frame74(q.o,q.e),polys=q.hip?hip74(q.hip):q.polys;
    for(const p of polys)roofPlane(builder,f,base,q.kind,q.hex,p,'#8a7a6a');
    if(q.gutter){
      const [a,c]=polys[0],g=tools(builder,f,base);
      g.box(a[0],c[0],a[1]-.13,a[1]+.02,-a[2]-.02,-a[2]+.1,q.gutter);
    }
  }
  for(const q of spec.dormers??[])dormer74(builder,q,base);
  if(spec.chimneys){
    const f=frame74([-623.9,-350.4],[-588.9,-376.3]),g=tools(builder,f,base);
    for(const [u,d,top,w,t,hex] of spec.chimneys){
      g.box(u-w/2,u+w/2,top-2.2,top-.1,-d-t/2,-d+t/2,hex);
      g.box(u-w/2-.06,u+w/2+.06,top-.1,top,-d-t/2-.06,-d+t/2+.06,hex);
    }
  }
  return true;
}

export const faces74=data.faces;
// Paint of the remaining plaster of a building (edge null: roof gables;
// `roof` false: the steep faces of the surveyed roof keep their colour).
export function paint74(id,edge=null){
  const q=data.paint[id];
  return q&&(edge!==null||q.roof!==false)?tint74(q[edge]??q.all):null;
}
// One wall of a building whose other walls and roof stay.
export function renderFace74(b,i,builder,base,dem){
  const w=data.faces[b.i+'_'+i];
  if(!w)return false;
  const f=frame74(b.p[i],b.p[(i+1)%b.p.length]);
  drawWall74(builder,f,base,{...w,h:Math.max(b.h,w.h)},(b.y0??b.yg)-2.5-base,
    u=>dem.surfaceAt(f.o[0]+f.t[0]*u+f.n[0]*.4,f.o[1]+f.t[1]*u+f.n[1]*.4)-base);
  return true;
}

// 2022: the brown skirt reaches lower and further out than the surveyed break.
export const roof2022_74=data.roof2022;
export const skirt2022_74=tint74(data.roof2022.hex);

const depotDark=new Set(data.depot.dark),depotWall=linear(data.depot.hex);
// The south-east gable was pale in the older scan and is painted dark on the
// photographs: a coat over the wall of yardDepot50.js, open at the windows.
export function depotCoat74(f,key,openings,bottom,top){
  if(!depotDark.has(key))return;
  const us=[...new Set([0,f.L,...openings.flatMap(q=>[q.l,q.r])])].sort((a,b)=>a-b);
  for(let i=1;i<us.length;i++){
    const m=(us[i-1]+us[i])/2,holes=openings.filter(q=>q.l<m&&q.r>m).sort((a,b)=>a.b-b.b);
    let y=bottom;
    for(const q of [...holes,{b:top,t:top}]){
      if(q.b>y+.001)f.face(us[i-1],us[i],y,q.b,.012,depotWall);
      y=Math.max(y,q.t);
    }
  }
}
export const depotFaces74=key=>data.depot.faces[key]?.map(([l,r,b,t,panes])=>panes?[l,r,b,t,'strip74',panes]:[l,r,null,t,'gate'])??null;
export const depotPale74=key=>{
  const q=data.depot.pale;
  return q.key===key?[{l:0,r:q.r,b:-2,t:20,rgb:linear(q.hex)}]:[];
};
// Corrugated sheet laid over the wall crown, with the timber seen from below.
export function depotEaves74(f,key,base){
  if(!data.depot.eaves.includes(key))return;
  const y=6.37-base,o=data.depot.over;
  f.slab(0,f.L,y+.035,0,o,[0,1,0],linear('#6a6d72'),'anthraciteMetal');
  f.slab(0,f.L,y-.05,0,o,[0,-1,0],linear('#8a6a4c'));
  f.face(0,f.L,y-.05,y+.035,o,linear('#55585e'),'anthraciteMetal');
  for(let u=.6;u<f.L;u+=1.2)f.box(u-.05,u+.05,y-.2,y-.05,0,o-.08,linear('#7a5c40'));
}
// The windows of 2026 have dark frames and undivided panes.
export function depotWindow74(f,{l,r,b,t,lights}){
  const d=-.12,frame=linear('#3a3c42'),n=lights,w=(r-l)/n;
  f.side(l,b,t,d,0,1,frame);f.side(r,b,t,d,0,-1,frame);
  f.slab(l,r,t,d,0,[0,-1,0],frame);f.slab(l,r,b,d,0,[0,1,0],frame);
  f.face(l,r,b,t,d,frame);
  // Half of the two-leaf glass picture: one pane without a mullion.
  for(let k=0;k<n;k++){
    const x0=l+k*w+.05,x1=l+(k+1)*w-.05,y0=b+.06,y1=t-.06,e=d+.016;
    f.builder.addQuad('winGlassModern',f.p(x0,y0,e),f.p(x1,y0,e),f.p(x1,y1,e),f.p(x0,y1,e),[.06,.06],[.38,.06],[.38,.94],[.06,.94],f.n);
  }
}
