import {CanvasTexture,Color,MeshStandardMaterial,SRGBColorSpace} from 'three';
import {housePitch62} from './houseSections.js';
import {localFacade47} from './retail47.js';
import {perforatedWall} from './facadePlan.js';

// Železničná 16/45. SRF1 pass 30 is the height reference. Pass 47
// overlaps it with a +2.08 m height shift, resolved on the forecourt,
// tower, upper windows, two dormers and ridge. See station67_runs.py.
// The platform canopy is part of the footprint but not a solid wall.
const color=s=>new Color('#'+s).toArray();
const pale=color('ddc4b8'),sand=color('c79779'),brown=color('885e54');
const burgundy=color('703831'),chalk=color('e6ded2'),baseTint=color('90685b');
const tint=color('765a50'),frame=color('473d3a'),black=color('293139'),silver=color('a09d97');
const blue=color('264d81'),up=[0,1,0],down=[0,-1,0];
const pane=(u,w,b,t,n=1,rail,door=false)=>({l:u-w/2,r:u+w/2,b,t,n,rail,door});
const door=(u,w,b,t)=>pane(u,w,b,t,2,t-.54,true);

function wall(f,lo,hi,cells=[],paint=pale){
  if(!cells.length){f.face(0,f.L,lo,hi,0,paint);return;}
  perforatedWall(f.builder,[f.x,f.z],[f.a,f.c],f.n,f.L,f.p(0,0,0)[1],lo,hi,cells,paint);
  for(const {l,r,b,t,n,rail,door} of cells){
    const d=door?-.33:-.19;
    f.side(l,b,t,d,0,1,tint);
    f.side(r,b,t,d,0,-1,tint);
    f.slab(l,r,b,d,0,up,silver);
    f.slab(l,r,t,d,0,down,tint);
    f.face(l,r,b,t,d,undefined,'winGlassModern');
    const ink=paint===sand?chalk:frame;
    for(let i=0;i<=n;i++){
      const x=l+.038+i*(r-l-.076)/n;
      f.face(x-.038,x+.038,b,t,d+.015,ink);
    }
    for(const s of [b,t-.08,...(rail?[rail]:[])])f.face(l,r,s,s+.08,d+.024,ink);
    if(door){
      for(const x of [(l+r)/2-.11,(l+r)/2+.11])
        f.box(x-.015,x+.015,b+.84,b+1.23,d+.02,d+.115,silver);
    }else f.box(l-.07,r+.07,b-.07,b,d-.01,.115,tint);
  }
}

// The blue station identifier spans a portion of the lower return, not
// the whole building. It is a fixed wayfinding sign, not an ad slot.
function stationName(f,mats){
  const key='railStationName67',l=.67,r=10.4,s=5.16,t=5.89;
  f.box(l,r,s,t,-.03,.07,blue);
  if(!mats||typeof document==='undefined')return;
  if(!Object.hasOwn(mats,key)){
    const canvas=document.createElement('canvas');
    canvas.width=1536;canvas.height=120;
    const c=canvas.getContext?.('2d');
    if(!c)return;
    c.fillStyle='#254e8a';c.fillRect(0,0,1536,120);
    c.textAlign='center';c.textBaseline='middle';
    c.font='bold 86px Arial, sans-serif';c.fillStyle='#f1f3f5';
    c.fillText('RIMAVSKÁ  SOBOTA',768,69,1460);
    const map=new CanvasTexture(canvas);map.colorSpace=SRGBColorSpace;
    mats[key]=new MeshStandardMaterial({map,roughness:.6});
  }
  f.face(l,r,s,t,.077,undefined,key);
}

// Round dials are visible on the front and the east wall. Ticks and
// hand dimensions are estimates at the default daylight scene time.
function clock(f,u,y){
  const pt=(a,r,d)=>f.p(u+Math.sin(a)*r,y+Math.cos(a)*r,d);
  for(let i=0;i<36;i++){
    const a=i*Math.PI/18,b=(i+1)*Math.PI/18;
    f.builder.addTri('plasterClean',pt(a,.59,.117),pt(b,.59,.117),pt(a,0,.117),
      [0,0],[1,0],[.5,1],f.n,chalk);
    f.builder.addQuad('plasterClean',pt(a,.59,.117),pt(b,.59,.117),pt(b,.70,.135),pt(a,.70,.135),
      [0,0],[1,0],[1,1],[0,1],f.n,black);
    const n=[f.a*Math.sin((a+b)/2),Math.cos((a+b)/2),f.c*Math.sin((a+b)/2)];
    f.builder.addQuad('plasterClean',pt(a,.70,0),pt(b,.70,0),pt(b,.70,.135),pt(a,.70,.135),
      [0,0],[1,0],[1,1],[0,1],n,frame);
  }
  const needle=(angle,start,end,w,d)=>{
    const a=Math.sin(angle),b=Math.cos(angle);
    const p=(r,t)=>f.p(u+r*a+t*b,y+r*b-t*a,d);
    f.builder.addQuad('plasterClean',p(start,-w),p(start,w),p(end,w),p(end,-w),
      [0,0],[1,0],[1,1],[0,1],f.n,black);
  };
  for(let j=0;j<12;j++)needle(j*Math.PI/6,.46,.56,.022,.123);
  needle(3.5*Math.PI/6,-.08,.32,.034,.131);
  needle(Math.PI,-.05,.48,.022,.137);
}

function tower(face){
  const front=face('DW'),side=face('WS');
  wall(front,-3,16.84,[pane(1.88,1.39,1.35,2.77,3),
    ...[4.01,7.36,10.96].map(b=>pane(1.88,1.43,b,b+2.18,2,b+1.53))]);
  front.box(0,front.L,-2,1.28,-.015,.033,baseTint);
  for(const f of [front,side,face('ST'),face('TR'),face('RC'),face('CD')]){
    if(f!==front)wall(f,f===side?5.8:f.L<2.8?-3:12.17,16.84);
    f.box(0,f.L,16.52,16.83,-.02,.087,chalk);
    // The top guard is visible in both independent passes.
    const count=Math.ceil(f.L/1.26);
    for(let i=0;i<count;i++){
      const x=.036+(f.L-.072)*i/count;
      f.box(x-.024,x+.024,16.83,17.92,-.11,-.052,black);
    }
    for(const h of [17.12,17.48,17.86])f.box(0,f.L,h,h+.04,-.11,-.05,black);
  }
  clock(front,1.86,14.95);
  clock(side,2.41,14.95);
}

function vestibule(face,mats){
  const front=face('WE'),side=face('EY'),high=face('UV');
  wall(front,-3,5.90,[pane(1.82,2.94,1.52,3.8,4,2.97),pane(5.68,2.90,1.52,3.8,4,2.97)],sand);
  front.box(0,front.L,-2,1.26,-.02,.028,baseTint);
  for(const u of [1.84,5.69])front.face(u-.46,u+.46,.27,.54,.055,frame);
  front.box(0,front.L,4.76,5.04,-.04,.21,brown);
  wall(side,3.61,5.90,[],sand);
  side.box(0,side.L,4.76,5.04,-.04,.21,brown);
  stationName(face('WY'),mats);
  wall(high,5.88,8.72,[pane(1.66,2.12,6.21,7.93,2,7.25),
    ...[4.91,6.83,8.64,10.55].map(u=>pane(u,1.05,6.19,7.97,1,7.35)),
    pane(13.78,1.92,6.21,7.93,2,7.25)]);
  high.box(0,high.L,8.46,8.71,-.02,.33,burgundy);
  const entry=face('FX');
  wall(entry,-3,3.61,[door(2.04,3.14,.12,2.79),pane(6.39,2.61,1.51,2.41,4)],sand);
  entry.box(0,entry.L,3.08,3.57,-.02,.38,brown);
  entry.box(.36,3.78,-.9,.12,-.33,.25,silver);
  entry.box(3.84,entry.L,-2,1.26,-.018,.038,baseTint);
  entry.face(5.76,6.81,.26,.52,.064,frame);
  wall(face('EF'),-3,3.61,[],sand);
  const stairs=face('XG');
  wall(stairs,-3,10.90,[door(2.29,1.42,.09,2.93),pane(2.29,1.33,4.03,5.97,2,5.35),pane(2.29,1.40,7.43,9.93,2,8.99)]);
  wall(face('GH'),-3,10.90);
  wall(face('VX'),3.61,10.90);
  stairs.box(0,stairs.L,6.51,6.81,-.02,.22,brown);
  stairs.box(0,stairs.L,10.67,10.91,-.02,.29,burgundy);
}

function ancillary(face){
  const east=face('HI'),end=face('IJ'),annex=face('JK');
  wall(east,-3,8.72,[pane(1.46,2.38,1.44,3.98,3,3.21),door(4.2,1.39,-.07,3.33),
    door(6.76,1.43,-.07,3.47),pane(1.3,1.95,6.17,7.88,2),pane(4.04,1.37,6.17,7.88,2)]);
  east.box(0,3.34,-2,1.26,-.02,.02,baseTint);
  east.box(0,4.14,4.33,4.59,-.017,1.03,brown);
  wall(end,-3,8.72,[door(3.21,1.32,-.12,3.39),pane(2.07,.75,6.46,7.58),
    pane(4.9,1.43,5.97,7.86,2)]);
  for(const f of [east,end,face('JO')])f.box(0,f.L,8.51,8.72,-.012,.29,burgundy);
  wall(face('JO'),4.71,8.72);
  wall(annex,-3,4.72,[door(1.01,1.34,.1,2.47),door(3.13,1.34,.1,2.47),
    ...[5.85,8.01,10.05].map(x=>pane(x,1.48,2.82,3.96,2))],sand);
  annex.box(0,annex.L,4.46,4.72,-.02,.22,brown);
  wall(face('KP'),-3,4.72,[],sand);
  wall(face('PO'),-3,4.72,[],sand);
  wall(face('ON'),-3,8.72);
  wall(face('NA'),-3,12.24);
}

function dormers(f,axes){
  // Both independent runs show two triangular dormers above UV.
  // GKÚ/NLC orthophoto places three on ON and one on IJ.
  // Their profile follows the measured front pair.
  for(const u of axes){
    const p=(x,y,d)=>f.p(u+x,y,-d);
    const a=p(-1.11,9.42,.61),b=p(1.11,9.42,.61),c=p(0,10.98,.61),d=p(0,10.98,2.62);
    const tri=(key,A,B,C,N,col)=>f.builder.addTri(key,A,B,C,[0,0],[1,0],[.5,1],N,col,N===up);
    tri('plasterClean',a,b,c,f.n,burgundy);
    tri('winGlassModern',p(-.73,9.62,.59),p(.73,9.62,.59),p(0,10.71,.59),f.n);
    tri('plasterClean',a,c,d,up,tint);
    tri('plasterClean',b,c,d,up,tint);
    f.slab(u-1.11,u+1.11,9.42,-.95,-.61,down,burgundy);
  }
}

// N-O-P is the back of the station. The pale P-L-M-N strip is a
// cantilever above the platform in the ortho. The scanner can see
// across it to the trackside edge. Do not seal it with a long wall.
function platform(face,points,base,builder,grid){
  const awning=points('PLMNO');
  grid.addPolygon(points('ABCDEFGHIJKPON'));
  grid.addCeiling?.(awning,base+4.02);
  const pts=awning.map(([x,z])=>[x,base+4.02,z]);
  const uv=pts.map(([x,,z])=>[x/5,z/5]);
  for(const [a,b,c] of [[0,1,4],[4,1,2],[4,2,3]])
    builder.addTri('roofSoffit',pts[a],pts[b],pts[c],uv[a],uv[b],uv[c],down);
  for(const pair of ['PL','LM','MN']){
    const f=face(pair);
    f.face(0,f.L,4.02,4.32,0,silver);
  }
}

export function renderStation67(b,builder,dem,mats,grid,end,north){
  const s=b.roof53;
  if(b.i!==5069||b.c!=='commercial'||b.zbgis||b.square||b.ho?.length||
    !s?.decks||!s.corners||b.airborneRoof||b.p.length!==14||b.rf?.m!=='hip'||
    b.p.some(([x,z],i)=>Math.hypot(s.v[s.ring[i]][0]-x,s.v[s.ring[i]][1]-z)>.001))return false;
  const base=b.yg+.14+b.h-s.h;
  const points=names=>[...names].map(name=>s.v[s.corners[name]].slice(0,2));
  const face=names=>localFacade47({p:points(names)},0,builder,base);
  const model=b.h===s.h?b:{...b,h:s.h};
  // Keep the windows previously measured from 5069_0 and 5069_1.
  end(model,0,builder,base,dem,grid);
  north(model,1,builder,base,dem,grid);
  for(const side of ['AB','BC']){
    const f=face(side);
    wall(f,s.h,12.24);
    f.box(0,f.L,11.89,12.23,-.025,.22,burgundy);
  }
  tower(face);
  vestibule(face,mats);
  ancillary(face);
  platform(face,points,base,builder,grid);
  const roof=s.v.map(([x,z,h])=>[x,base+h,z]);
  for(const [first,stop,key] of s.decks){
    for(let i=first;i<stop;i++)housePitch62(builder,key,null,...s.t[i].map(index=>roof[index]));
  }
  // Close the stepped cheeks between wings while leaving the platform
  // completely open. Their hidden rear slopes follow the orthophoto.
  // The main roof crosses the west hip eave between its crest and N.
  // Use one face on each exposed side, without coplanar triangles.
  const [t,c,n]=[38,47,46].map(i=>roof[i]);
  const level=roof[5][1],ratio=(level-c[1])/(n[1]-c[1]);
  const seam=c.map((x,j)=>x+(n[j]-x)*ratio);
  const low=([x,,z])=>[x,level,z];
  const join=(p,q,r,n)=>builder.addTri('plasterClean',p,q,r,[0,0],[1,0],[0,1],n,pale);
  join(low(t),t,c,face('NT').n);
  join(low(t),c,seam,face('NT').n);
  join(seam,low(n),n,face('TN').n);
  const gable=(l,m,r,baseHeight)=>{
    const [a,b,c]=[l,m,r].map(k=>roof[k]);
    const f=localFacade47({p:[[a[0],a[2]],[c[0],c[2]]]},0,builder,base);
    for(const [p,q] of [[a,b],[b,c]]){
      const under=([x,,z])=>[x,base+baseHeight,z];
      builder.addQuad('plasterClean',under(p),under(q),q,p,[0,0],[1,0],[1,1],[0,1],f.n,pale);
    }
  };
  gable(25,28,26,8.65);
  dormers(face('UV'),[5.06,10.61]);
  dormers(face('ON'),[6.39,14.4,22.4]);
  dormers(face('IJ'),[6.10]);
  return true;
}
