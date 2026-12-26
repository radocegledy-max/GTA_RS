// v76: walls read from the street views of 2026, each laid onto the plane of
// the wall first. facades76.json holds one entry per wall ("building_edge"),
// never a rule for a class of buildings:
//   win / shop / blind [l,b,r,t]   openings in metres along the wall and above the street
//   door [u,w,h,threshold?]  gate [l,r,t,#]  loggia [l,b,r,t,parapet #|1 rail|0 none]
//   balcony [l,r,y,#?]  rail [l,r,y]  field [l,b,r,t,#,material?]  coat [#,material?]
//   gable [#,material?]      paint of the wall above the eave
//   dormer [l,r,eave,ridge,#wall,#roof,'arc'?]   dormer standing on the wall face
//   trim #                   casings of the windows
//   nod 1                    no other door on this wall
//   low 1                    windows above a head that is too low move under it
//   src                      photograph the wall was read from
// `est` {building:{trim}}: walls nobody photographed take the casings of the
// wall that was seen; an estimate, their windows stay as they were.
// A wall is found by its first corner and its length, so an entry for a plan
// that has moved since is skipped. Heights are clipped to the wall head the
// building has now; an opening above it is drawn only where a gable stands.
import data from '../data/facades76.json' with {type:'json'};
import {tint74} from './houses74.js';
import {frame69} from './wallColors69.js';
import {Color} from 'three';

const store=()=>globalThis.__facades76??data;
// Outline of the front of a dormer above its eave, from left to right.
export function dormerLine76([l,r,e,p,,,kind]){
  if(kind!=='arc')return [[l,e],[(l+r)/2,p],[r,e]];
  const out=[];
  for(let j=0;j<=12;j++){const a=Math.PI*(1-j/12);out.push([(l+r)/2+(r-l)/2*Math.cos(a),e+(p-e)*Math.sin(a)]);}
  return out;
}
// Claddings of halls79.js and the test for its walls.
export const skins76=new Map(),also76=[];
const PLAIN='plasterClean',BRICK='brick53',skin=mat=>skins76.get(mat)?.key??mat;
const paint=(mat,hex)=>skins76.get(mat)?.paint(hex)??(mat===BRICK?new Color(hex).toArray().map(v=>Math.min(1.5,v*1.25)):tint74(hex));
const scale=mat=>skins76.get(mat)?.size??(mat===BRICK?[2.2,1.28]:[4.2,4.2]);

let byHouse=null,of=null;
function walls(id){
  const all=store().walls;
  if(of!==all){
    byHouse=new Map();of=all;
    for(const [key,w] of Object.entries(all)){
      const h=+key.split('_')[0];
      byHouse.set(h,[...(byHouse.get(h)??[]),w]);
    }
  }
  return byHouse.get(id);
}
export function wall76(b,i){
  const list=walls(b.partOf??b.i);
  if(!list||!b.p)return null;
  const [x,z]=b.p[i],[a,c]=b.p[(i+1)%b.p.length],L=Math.hypot(a-x,c-z);
  return list.find(w=>Math.hypot(w.a[0]-x,w.a[1]-z)<.25&&Math.abs(w.L-L)<.4)??null;
}
// Is the point (centre of an opening of an older layer) on a wall listed here?
export function owns76(b,x,z){
  if(also76.some(q=>q(b,x,z)))return true;
  if(!walls(b.partOf??b.i)||!b.p)return false;
  return b.p.some(([x0,z0],i)=>{
    if(!wall76(b,i))return false;
    const [x1,z1]=b.p[(i+1)%b.p.length],L=Math.hypot(x1-x0,z1-z0),t=((x-x0)*(x1-x0)+(z-z0)*(z1-z0))/L;
    return t>-.1&&t<L+.1&&Math.abs((x-x0)*(z1-z0)-(z-z0)*(x1-x0))/L<.4;
  });
}

const EAVE=.12,FOOT=.38;
// The part of an opening below the wall head; null when it belongs to the gable.
export function fit76([l,b,r,t],h,L){
  const top=Math.min(t,h-EAVE),foot=Math.max(b,FOOT);
  if(top-foot<.28||(top-b)/(t-b)<.6)return null;
  const q={l:Math.max(l,.06),b:foot,r:Math.min(r,L-.06),t:top};
  return q.r-q.l<.25?null:q;
}
const apart=(p,q,m)=>p.l>=q.r+m||p.r<=q.l-m||p.b>=q.t+m||p.t<=q.b-m;

// Wall head over the stretch l–r: `parts` are the stretches of floors73.js
// [from, to, lift]; null where the stretch crosses from one to another.
export function head76(b,parts,l,r){
  if(!parts)return b.h;
  const q=parts.find(([a,c])=>l>=a-.01&&r<=c+.01);
  return q?b.h+q[2]:null;
}
// Openings of the wall for the general wall path, and in `over` the windows
// that no single stretch of the wall can hold.
export function bays76(b,i,bays,parts=null){
  const w=wall76(b,i);
  return w?plan(b,i,w,parts).out:bays;
}
export {plan as plan76};
function plan(b,i,w,parts){
  const L=Math.hypot(b.p[(i+1)%b.p.length][0]-b.p[i][0],b.p[(i+1)%b.p.length][1]-b.p[i][1]),out=[],over=[];
  const fit=q=>{const h=head76(b,parts,Math.max(0,q[0]),Math.min(L,q[2]));return h==null?null:fit76(q,h,L);};
  const put=q=>{if(q&&out.every(s=>apart(s,q,.02)))out.push(q);};
  for(const q of w.loggia??[]){const c=fit(q);if(c)put({...c,own76:'loggia',parapet:q[4]});}
  const halls=[...out];
  const covered=[...(w.door??[]).map(([u,dw,dh,y=0])=>({l:u-dw/2-.05,r:u+dw/2+.05,b:-1,t:y+dh+.1})),
    ...(w.gate??[]).map(([l,r,t])=>({l:l-.05,r:r+.05,b:-1,t:t+.08}))];
  for(const kind of ['win','shop'])for(const q of w[kind]??[]){
    let c=fit(q);
    // `low`: the wall of the game is lower than the photographed one and has
    // no gable; the window keeps its size and moves under the eave.
    if(!c&&w.low&&q[1]<b.h-EAVE-.3)c=fit([q[0],Math.max(.5,b.h-EAVE-(q[3]-q[1])),q[2],b.h-EAVE]);
    if(!c){if(kind==='win')over.push(q);continue;}
    const u=(c.l+c.r)/2,y=(c.b+c.t)/2,hall=halls.find(s=>u>s.l&&u<s.r&&y>s.b&&y<s.t);
    if(hall){(hall.back??=[]).push(c);continue;}
    if(!covered.every(s=>apart(s,c,0)))continue;
    put({...c,kind:kind==='shop'?'shop':'window',source:'v76',...(kind==='win'&&c.r-c.l>1.75?{own76:'wide'}:{})});
  }
  return {out,over};
}

let later=[];
const record=(w,b,i,what)=>{const rec=globalThis.__rec76;if(rec){const q=rec[(b.partOf??b.i)+'_'+(b.edgeFull?.[i]??i)]??={};q[what]=(q[what]??0)+1;}};

// Everything else on the wall. `k` carries the shared pools of buildings3d.js.
export function details76(b,i,k){
  let w=k.over?{...wall76(b,i),...k.over}:wall76(b,i);
  // The other walls of the house: its own windows with the casings of the wall that was seen.
  const est=w?null:store().est?.[b.partOf??b.i]?.trim;
  if(est&&k.plain)w={trim:est,est:1};
  if(!w)return;
  record(w,b,i,'wall');
  const {builder,yStreet,groundAt,bays,parts,trim,iron,glass,addDoor}=k,frame=w.frame?w.frame==='w'?trim:k.dark:frame69(k.idx,trim,trim,k.dark);
  const [x0,z0]=b.p[i],[x1,z1]=b.p[(i+1)%b.p.length],L=Math.hypot(x1-x0,z1-z0);
  const t=[(x1-x0)/L,(z1-z0)/L],n=[-t[1],t[0]],rot=Math.atan2(n[0],n[1]);
  const N=[n[0],0,n[1]],T=[t[0],0,t[1]],B=[-t[0],0,-t[1]];
  const P=(u,y,d=0)=>[x0+t[0]*u+n[0]*d,yStreet+y,z0+t[1]*u+n[1]*d];
  const box=(pool,u,y,d,bw,bh,bd)=>pool.pushBox(x0+t[0]*u+n[0]*d,yStreet+y,z0+t[1]*u+n[1]*d,bw,bh,bd,rot);
  const face=(mat,hex,l,r,y0,y1,d)=>{
    const [sx,sy]=scale(mat);
    builder.addQuad(skin(mat),P(l,y0,d),P(r,y0,d),P(r,y1,d),P(l,y1,d),[l/sx,y0/sy],[r/sx,y0/sy],[r/sx,y1/sy],[l/sx,y1/sy],N,paint(mat,hex));
  };
  const uv=[[0,0],[.3,0],[.3,.6],[0,.6]];
  const slab=(hex,l,r,y0,y1,d0,d1)=>{
    const c=paint(PLAIN,hex),q=(a,e,f,g,m)=>builder.addQuad(PLAIN,a,e,f,g,...uv,m,c);
    face(PLAIN,hex,l,r,y0,y1,d1);
    q(P(l,y1,d0),P(r,y1,d0),P(r,y1,d1),P(l,y1,d1),[0,1,0]);
    q(P(l,y0,d0),P(r,y0,d0),P(r,y0,d1),P(l,y0,d1),[0,-1,0]);
    q(P(l,y0,d0),P(l,y0,d1),P(l,y1,d1),P(l,y1,d0),B);
    q(P(r,y0,d0),P(r,y0,d1),P(r,y1,d1),P(r,y1,d0),T);
  };
  // A window of several leaves, its glass `d` behind the wall face.
  const window=(q,d)=>{
    const {l,r}=q,bw=r-l,bh=q.t-q.b,y=(q.b+q.t)/2,leaves=Math.max(1,Math.round(bw/(q.kind==='shop'?1.5:.95))),fw=.055;
    box(q.kind==='shop'&&k.shop||glass,(l+r)/2,y,d-.014,bw-.015,bh-.015,.028);
    for(const s of [-1,1]){
      box(frame,(l+r)/2+s*(bw-fw)/2,y,d+.03,fw,bh,.06);
      box(frame,(l+r)/2,y+s*(bh-fw)/2,d+.03,bw-2*fw,fw,.06);
    }
    for(let j=1;j<leaves;j++)box(frame,l+bw*j/leaves,y,d+.03,.07,bh-2*fw,.055);
  };
  const railing=(l,r,y,d,h=.95)=>{
    box(iron,(l+r)/2,y+h,d,r-l,.045,.045);
    box(iron,(l+r)/2,y+.1,d,r-l,.03,.03);
    const m=Math.max(1,Math.round((r-l)/.13));
    for(let j=0;j<=m;j++)box(iron,l+(r-l)*j/m,y+h/2+.05,d,j%Math.max(1,Math.round(m/3))?.016:.035,h-.1,j%Math.max(1,Math.round(m/3))?.016:.035);
  };
  const wallHex=k.wall;
  bays.forEach((q,j)=>{
    if(!q.own76)return;
    const bw=q.r-q.l;
    if(q.own76==='wide'){
      window(q,-.12);
      const e=[[0,0],[.1,0],[.1,1],[0,1]],side=(a,c,f,g,m)=>builder.addQuad(PLAIN,a,c,f,g,...e,m,wallHex);
      side(P(q.l,q.b,-.12),P(q.l,q.b),P(q.l,q.t),P(q.l,q.t,-.12),T);
      side(P(q.r,q.b,-.12),P(q.r,q.b),P(q.r,q.t),P(q.r,q.t,-.12),B);
      side(P(q.l,q.t,-.12),P(q.r,q.t,-.12),P(q.r,q.t),P(q.l,q.t),[0,-1,0]);
      side(P(q.l,q.b,-.12),P(q.r,q.b,-.12),P(q.r,q.b),P(q.l,q.b),[0,1,0]);
      box(iron,(q.l+q.r)/2,q.b-.019,.035,bw+.1,.046,.16);
      record(w,b,i,'win');
      return;
    }
    // Loggia: a room behind the wall with its windows on the back.
    const D=1.05,e=[[0,0],[.25,0],[.25,.6],[0,.6]],side=(a,c,f,g,m)=>builder.addQuad(PLAIN,a,c,f,g,...e,m,wallHex);
    side(P(q.l,q.b,-D),P(q.r,q.b,-D),P(q.r,q.t,-D),P(q.l,q.t,-D),N);
    side(P(q.l,q.b,-D),P(q.l,q.b),P(q.l,q.t),P(q.l,q.t,-D),T);
    side(P(q.r,q.b,-D),P(q.r,q.b),P(q.r,q.t),P(q.r,q.t,-D),B);
    side(P(q.l,q.t,-D),P(q.r,q.t,-D),P(q.r,q.t),P(q.l,q.t),[0,-1,0]);
    side(P(q.l,q.b,-D),P(q.r,q.b,-D),P(q.r,q.b),P(q.l,q.b),[0,1,0]);
    for(const [m,c] of (q.back??[]).entries())
      window({l:Math.max(c.l,q.l+.08),r:Math.min(c.r,q.r-.08),b:Math.max(c.b,q.b+.05),t:Math.min(c.t,q.t-.12)},-D+.03);
    if(typeof q.parapet==='string')slab(q.parapet,q.l,q.r,q.b,q.b+1,-.1,-.02);
    else if(q.parapet)railing(q.l+.03,q.r-.03,q.b,-.06);
    record(w,b,i,'loggia');
  });
  for(const [l,bb,r,tt] of w.blind??[]){
    // A bricked-up window: the casing stays, the field is wall.
    const c=fit76([l,bb,r,tt],b.h,L);
    if(!c)continue;
    for(const s of [-1,1]){
      box(trim,(l+r)/2+s*(r-l)/2,(c.b+c.t)/2,.02,.12,c.t-c.b+.12,.05);
      box(trim,(l+r)/2,(c.b+c.t)/2+s*(c.t-c.b)/2,.02,r-l,.12,.05);
    }
  }
  for(const [l,r,tt,hex] of w.gate??[]){
    const u=(l+r)/2,g=Math.min(groundAt(l+.1),groundAt(u),groundAt(r-.1)),top=Math.min(tt,b.h-.1);
    if(top-g<1.3)continue;
    slab(hex,l,r,g-.1,top,0,.045);
    const dark='#'+new Color(hex).multiplyScalar(.62).getHexString(),m=Math.round((top-g)/.48);
    for(let j=1;j<m;j++)face(PLAIN,dark,l+.02,r-.02,g+(top-g)*j/m-.012,g+(top-g)*j/m+.012,.05);
    for(const s of [-1,1])box(iron,u+s*(r-l)/2,(g+top)/2,.035,.07,top-g,.1);
    box(iron,u,top+.03,.035,r-l+.07,.07,.1);
    record(w,b,i,'gate');
  }
  for(const [u,dw,dh,y] of w.door??[]){
    const g=groundAt(u),raised=y!=null&&y-g>.22,base=raised?y:g,h=Math.min(dh,b.h-base-.12);
    if(h<1.55)continue;
    addDoor(x0+t[0]*u,yStreet+base,z0+t[1]*u,n[0],n[1],t[0],t[1],rot,dw,h);
    if(raised){
      const rise=base-g,m=Math.max(1,Math.round(rise/.17)),sw=dw+.5;
      box(trim,u,(base+g)/2-.02,.45,sw,rise,.9);
      for(let j=1;j<m;j++){const s=base-rise*j/m;box(trim,u,(s+g)/2,.9+.28*(j-.5),sw,Math.max(.05,s-g),.28);}
    }
    record(w,b,i,'door');
  }
  for(const [l,r,y,hex] of w.balcony??[]){
    if(y+.9>b.h+2.4)continue;
    const D=1.05,A=Math.max(l,.02),Z=Math.min(r,L-.02);
    slab('#b8b4ac',A,Z,y-.16,y,0,D);
    if(hex){
      slab(hex,A,Z,y+.08,y+.95,D-.06,D);
      for(const u of [A,Z-.05])slab(hex,u,u+.05,y+.08,y+.95,.02,D-.06);
    }else{
      railing(A,Z,y,D-.03);
      for(const u of [A+.02,Z-.02]){box(iron,u,y+.95,D/2,.045,.045,D);for(let j=1;j<7;j++)box(iron,u,y+.5,D*j/7,.016,.9,.016);}
    }
    record(w,b,i,'balcony');
  }
  for(const [l,r,y] of w.rail??[])railing(l,r,y,.1);
  // Fields are painted after the colours of the buildings are settled, so
  // the coat of the main wall never runs over them.
  const holes=bays.map(q=>({l:q.l,r:q.r,b:q.b,t:q.t}));
  const field=(l,b0,r,t0,hex,mat=PLAIN,d=.018)=>{
    const us=[...new Set([l,r,...holes.flatMap(q=>[q.l,q.r]).filter(u=>u>l&&u<r)])].sort((p,q)=>p-q);
    for(let j=1;j<us.length;j++){
      const m=(us[j-1]+us[j])/2;let y=b0;
      for(const q of [...holes.filter(q=>q.l<m&&q.r>m).sort((p,s)=>p.b-s.b),{b:t0,t:t0}]){
        const to=Math.min(q.b,t0);
        if(to>y+.005)face(mat,hex,us[j-1],us[j],y,to,d);
        y=Math.max(y,q.t);
      }
    }
  };
  // Casing round an opening, .11 wide, drawn after the coat like the fields.
  const casing=(q,d=0)=>{
    const m=.11,hex=w.trim,L0=Math.max(.01,q.l-m),R0=Math.min(L-.01,q.r+m),t0=d?q.t+m:Math.min(q.t+m,(head76(b,parts,q.l,q.r)??b.h)-.01);
    slab(hex,L0,q.l,q.b-m,t0,d,d+.035);slab(hex,q.r,R0,q.b-m,t0,d,d+.035);
    if(t0>q.t+.02)slab(hex,q.l,q.r,q.t,t0,d,d+.035);
    slab(hex,q.l,q.r,q.b-m,q.b,d,d+.035);
  };
  // A dormer whose front continues the wall: the front with its gable, two
  // cheeks and a roof that runs back until the main roof covers it.
  const dormer=v=>{
    const [l,r,e,p,wallC,roofC,kind]=v,h=head76(b,parts,l,r)??b.h,D=Math.min(5,(p-h)/.6+.6),line=dormerLine76(v),y0=Math.min(h,e)-.35,d=.03,o=kind==='arc'?.04:.28;
    if(e<h-.9)return;
    const c=paint(PLAIN,wallC),k=paint(PLAIN,roofC),at=([u,y])=>[u/4.2,y/4.2];
    face(PLAIN,wallC,l,r,y0,e,d);
    for(let j=1;j<line.length;j++){
      const [a,z]=[line[j-1],line[j]],mid=[(l+r)/2,e];
      if(kind==='arc'||j===1){const q=kind==='arc'?[mid,z,a]:[line[0],line[2],line[1]];builder.addTri(PLAIN,...q.map(([u,y])=>P(u,y,d)),...q.map(at),N,c);}
      // Roof strip, with an overhang in front and at the eaves of a gable.
      const len=Math.hypot(z[0]-a[0],z[1]-a[1]),s=[(z[0]-a[0])/len,(z[1]-a[1])/len],up=[-s[1],s[0]],x=kind==='arc'?0:.3;
      const A=j===1?[a[0]-s[0]*x,a[1]-s[1]*x]:a,Z=j===line.length-1?[z[0]+s[0]*x,z[1]+s[1]*x]:z,m=[t[0]*up[0],up[1],t[1]*up[0]];
      const T1=([u,y],w0)=>[u+up[0]*w0,y+up[1]*w0];
      for(const [w0,sg] of [[.1,1],[0,-1]]){const q=T1(A,w0),g=T1(Z,w0);builder.addQuad(PLAIN,P(...q,o),P(...g,o),P(...g,-D),P(...q,-D),[0,0],[.3,0],[.3,.8],[0,.8],m.map(f=>f*sg),k);}
      builder.addQuad(PLAIN,P(...A,o),P(...Z,o),P(...T1(Z,.1),o),P(...T1(A,.1),o),[0,0],[.3,0],[.3,.1],[0,.1],N,k);
    }
    for(const [u,m] of [[l,B],[r,T]])builder.addQuad(PLAIN,P(u,y0,-D),P(u,y0,d),P(u,e,d),P(u,e,-D),[0,0],[.5,0],[.5,.5],[0,.5],m,c);
    record(w,b,i,'dormer');
  };
  const taken=b.attic73?.some(q=>q[0]===i);
  later.push({b,i,x0,z0,t,n,L,yStreet,P,N,box,glass,frame,iron,gable:w.gable,
    head:u=>head76(b,parts,u,u)??b.h,attic:taken?[]:plan(b,i,w,parts).over,
    casing:w.trim?casing:null,dormer:w.dormer??[],
    paint:()=>{
      for(const v of w.dormer??[])dormer(v);
      if(w.trim)for(const q of bays)if((q.source==='v76'||w.est===1)&&q.kind==='window'&&q.t-q.b>.35)casing(q);
      if(w.coat)for(const [l,r,lift] of parts??[[0,L,0]])field(l,.36,r,b.h+lift-.005,w.coat[0],w.coat[1]??PLAIN,.012);
      for(const [l,b0,r,t0,hex,mat] of w.field??[]){
        const A=Math.max(0,l),Z=Math.min(L,r),top=Math.min(t0,(head76(b,parts,A,Z)??Math.min(...parts.map(q=>b.h+q[2])))-.005);
        if(top>b0+.1&&Z>A+.1){field(A,Math.max(b0,.02),Z,top,hex,mat);record(w,b,i,'field');}
      }
    }});
}

// Once per town, after paint69(): the fields, and what stands above the eaves.
export function finish76(builder){
  const list=later;
  later=[];
  if(!builder.buckets?.get)return 0;
  const upper=list.filter(q=>q.gable||q.attic.length),cell=6,grid=new Map();
  for(const q of upper){
    q.tris=[];
    for(let u=0;u<=q.L+cell/2;u+=cell/2){
      const key=Math.floor((q.x0+q.t[0]*u)/cell)+','+Math.floor((q.z0+q.t[1]*u)/cell);
      const at=grid.get(key)??grid.set(key,new Set()).get(key);
      at.add(q);
    }
  }
  if(upper.length)for(const [mat,{pos,nrm,idx}] of builder.buckets){
    if(mat==='sashPane'||mat.startsWith('winGlass')||!nrm)continue;
    for(let j=0;j<idx.length;j+=3){
      const c=[idx[j]*3,idx[j+1]*3,idx[j+2]*3],i=c[0];
      if(Math.abs(nrm[i+1])>.05)continue;
      const cx=(pos[c[0]]+pos[c[1]]+pos[c[2]])/3,cz=(pos[c[0]+2]+pos[c[1]+2]+pos[c[2]+2])/3,seen=new Set();
      for(const dx of [-1,0,1])for(const dz of [-1,0,1])for(const q of grid.get((Math.floor(cx/cell)+dx)+','+(Math.floor(cz/cell)+dz))??[]){
        if(seen.has(q))continue;
        seen.add(q);
        if(nrm[i]*q.n[0]+nrm[i+2]*q.n[1]<.985)continue;
        const v=c.map(k=>{const x=pos[k]-q.x0,z=pos[k+2]-q.z0;return [x*q.t[0]+z*q.t[1],pos[k+1]-q.yStreet,x*q.n[0]+z*q.n[1]];});
        if(v.some(p=>p[2]<-.06||p[2]>.4)||Math.max(v[0][1],v[1][1],v[2][1])<Math.min(q.b.h,q.head(q.L/2))-.02)continue;
        q.tris.push(v);
      }
    }
  }
  let made=0;
  for(const q of list){
    q.paint();
    for(const [l,b0,r,t0] of q.attic){
      let d=0;
      const on=[[l,b0],[r,b0],[r,t0],[l,t0],[(l+r)/2,(b0+t0)/2]].every(p=>{
        // The lower corners may still lie on the wall under the eave.
        if(p[1]<q.head(p[0])-.01)return p[0]>=0&&p[0]<=q.L;
        if(q.dormer.some(v=>p[0]>=v[0]&&p[0]<=v[1]&&p[1]<=v[2])){d=Math.max(d,.03);return true;}
        if(q.dormer.some(v=>{const g=dormerLine76(v);return g.some((a,j)=>j&&inside(p,[g[j-1],a,[(v[0]+v[1])/2,v[2]]]));})){d=Math.max(d,.03);return true;}
        const hit=q.tris.filter(v=>inside(p,v));
        if(hit.length)d=Math.max(d,...hit.map(v=>v[0][2]));
        return hit.length>0;
      });
      if(!on)continue;
      const w=r-l,h=t0-b0,u=(l+r)/2,y=(b0+t0)/2,fw=Math.min(.06,w*.09,h*.09);
      q.box(q.glass,u,y,d+.022,w-.02,h-.02,.03);
      for(const s of [-1,1]){
        q.box(q.frame,u+s*(w-fw)/2,y,d+.03,fw,h,.07);
        q.box(q.frame,u,y+s*(h-fw)/2,d+.03,w,fw,.07);
      }
      for(let j=1,m=Math.round(w/1.05);j<m;j++)q.box(q.frame,l+w*j/m,y,d+.03,.05,h-.02,.06);
      q.box(q.iron,u,b0-.03,d+.05,w+.12,.05,.14);
      q.casing?.({l,r,b:b0,t:t0},d);
      record(q,q.b,q.i,'attic');made++;
    }
    if(q.gable){
      const [hex,mat=PLAIN]=q.gable,[sx,sy]=scale(mat),h=q.b.h;
      for(const v of q.tris){
        if(Math.max(v[0][2],v[1][2],v[2][2])>.1)continue;
        const cut=clip(v,h);
        for(let j=1;j+1<cut.length;j++){
          const p=[cut[0],cut[j],cut[j+1]];
          builder.addTri(skin(mat),...p.map(([u,y,d])=>q.P(u,y,d+.018)),...p.map(([u,y])=>[u/sx,y/sy]),q.N,paint(mat,hex));
        }
        record(q,q.b,q.i,'gable');made++;
      }
    }
  }
  return made;
}
function inside([x,y],[a,b,c]){
  const s=(p,q)=>(q[0]-p[0])*(y-p[1])-(q[1]-p[1])*(x-p[0]),d=[s(a,b),s(b,c),s(c,a)];
  return d.every(v=>v>=-1e-3)||d.every(v=>v<=1e-3);
}
// The part of a triangle above the height h.
function clip(v,h){
  const out=[];
  v.forEach((p,k)=>{
    const q=v[(k+1)%3],a=p[1]>=h,b=q[1]>=h;
    if(a)out.push(p);
    if(a!==b){const s=(h-p[1])/(q[1]-p[1]);out.push(p.map((c,j)=>c+(q[j]-c)*s));}
  });
  return out;
}
