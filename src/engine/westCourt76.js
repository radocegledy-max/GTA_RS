import {Color} from 'three';
import {localFacade47} from './retail47.js';
import {perforatedWall} from './facadePlan.js';

// Západ, súp. č. 2847. BU stores only the 121.53 m² dark strip in
// the middle of the larger complex. The GKÚ/NLC ortho also shows
// both white wings. Local coordinates follow the first BU edge.
// Separate sweeps 5/6/7/14, on local ground, resolve the elevations,
// recessed glass frontage and second storey above the long east wing.
// The far SE corner is obscured from the road. Complete its outline
// at the intersection of the scanned sides using the orthophoto.
// Do not use the XY-shifted sweep 11 as another building.
const key='72A2E43C-FF22-462E-867F-373C7AFD087B';
const source=[[-1827.3721,-146.7671],[-1813.4399,-134.2476],[-1809.1137,-139.0863],[-1823.0559,-151.6051]];
const {at}=localFacade47({p:source},0,null,0);
const outline=[[-7.17,.32],[-4.83,.32],[-4.83,3.74],[-3.17,3.74],[-3.17,5.55],
  [5.85,5.55],[5.85,.32],[11.86,.32],[11.86,12.45],[21.81,12.45],[21.81,-6.86],
  [20.73,-6.86],[20.73,-10.54],[-4.83,-10.54],[-4.83,-8.01],[-7.17,-8.01]].map(q=>at(...q));
const same=(p,ring)=>p?.length===ring.length&&ring.every(([x,z],i)=>Math.hypot(p[i][0]-x,p[i][1]-z)<1e-5);
const plan=b=>b?.i===5847&&b.zbgis===key&&b.rf?.m==='flat'&&b.h===6.851&&!b.ho?.length;
const roof=6.93,west=4.82,east=3.98,deck=3.68;
export function prepareWestCourt76(models,raw){
  const b=models.find(q=>q.i===5847);
  if(!plan(b)||b.c!=='garage'||b.buFootprint||!same(b.p,source))return;
  // Retain the BU link, original use and original highest roof datum.
  const p=outline.map(q=>q.slice());
  Object.assign(b,{buFootprint:b.p,p,c:'commercial',l:2,westCourt76:true,
    f:p.map((_,i)=>i===12||i===13?2:0),w:'plasterClean',x:'#e9e7e1'});
  if(raw?.[b.i])raw[b.i]={...raw[b.i],p,buFootprint:raw[b.i].buFootprint??raw[b.i].p};
}
const paint=hex=>new Color('#'+hex).toArray();
const chalk=paint('eae8e2'),sand=paint('cdb8a7'),wood=paint('b46a4b'),silver=paint('a5aaad');
const shadow=paint('716e6b'),steel=paint('414450'),navy=paint('124987'),night=paint('1b345b');
const up=[0,1,0],down=[0,-1,0];
function glaze(f,{l,r,b,t,n,door}){
  const d=-.12;
  f.side(l,b,t,d,0,1,shadow);f.side(r,b,t,d,0,-1,shadow);
  f.slab(l,r,t,d,0,down,shadow);f.slab(l,r,b,d,.035,up,silver);
  f.face(l,r,b,t,d,steel);
  const step=(r-l-.06)/n;
  for(let i=0;i<n;i++){
    const u=l+.03+step*i;
    f.face(u+.035,u+step-.035,b+.074,t-.066,d+.012,undefined,'shopGlass');
    if(i>0)f.box(u-.03,u+.03,b,t,d+.015,.014,steel);
  }
  if(door){
    const u=n===1?r-.14:(l+r)*.5-.10;
    f.box(u-.018,u+.018,b+.86,b+1.36,-.108,.048,silver);
  }
}

function terrace(f,grid){
  const {box,at}=f;
  const block=(l,r,s,t)=>[at(l,s),at(l,t),at(r,t),at(r,s)];
  const steps=19,x=-4.23,edge=-.22,dx=(edge-x)/steps;
  // Flight at the outer edge, beside (not in front of) the doorway.
  // Run and landings measured on sweep 6. Individual risers interpolated.
  for(let i=0;i<steps;i++){
    const a=x+i*dx,h=.06+(deck-.06)*(i+1)/steps;
    box(a,a+dx,h-.27,h,5.57,6.83,silver);
    if(!(i%3))box(a,a+.047,h,h+.91,6.78,6.83,steel);
  }
  box(edge,1.51,deck-.22,deck,5.55,6.83,silver);
  box(1.38,1.51,-.25,deck-.22,6.69,6.82,steel);
  grid.addPolygon(block(x,1.51,5.55,6.83));
  // Continuous handrail along the outside stringer.
  const h0=.96,h1=deck+.91;
  const rail=[f.p(x,h0,6.83),f.p(edge,h1,6.83),f.p(edge,h1+.07,6.83),f.p(x,h0+.07,6.83)];
  for(const s of [-1,1])f.builder.addQuad('plasterClean',...rail,[0,0],[1,0],[1,1],[0,1],f.n.map(a=>s*a),steel);
  for(const [l,r,v] of [[-3.17,edge,5.55],[edge,1.51,6.83],[1.51,5.85,5.55]]){
    const count=Math.ceil((r-l)/1.44);
    for(let i=0;i<=count;i++){
      const u=l+i*(r-l)/count;
      box(u-.025,u+.025,deck,deck+.91,v-.05,v,steel);
    }
    for(const dy of [.4,.9])box(l,r,deck+dy,deck+dy+.06,v-.06,v+.01,steel);
  }
  box(1.49,1.54,deck+.9,deck+.96,5.55,6.83,steel);
  box(5.77,5.83,deck+.9,deck+.96,.32,5.55,steel);
  for(const v of [.34,1.66,2.96,4.26])box(5.78,5.83,deck,deck+.9,v,v+.05,steel);
  // A continuous dark inclined shade is visible over the inner patio.
  // Sweep 6 gives y=3.3815-.07493*v. Leave the space below it open.
  const l=5.85,r=11.86,v=.32,z=7.21;
  const a=f.p(l,3.36,v),b=f.p(r,3.36,v),c=f.p(r,2.84,z),d=f.p(l,2.84,z);
  for(const s of [-1,1])f.builder.addQuad('plasterClean',a,b,c,d,[0,0],[1,0],[1,1],[0,1],
    [f.n[0]*.075*s,.9972*s,f.n[2]*.075*s],steel);
  box(l,r,2.71,2.85,z-.09,z+.02,steel);
  for(const u of [5.96,11.75]){
    box(u-.045,u+.045,-.32,2.72,z-.09,z,steel);
    grid.addPolygon(block(u-.045,u+.045,z-.09,z));
  }
  grid.addCeiling?.(block(l,r,v,z),a[1]-.65);
  // The folded blue shades have two independent groups of returns on
  // sweeps 6 and 7. Keep their measured positions out of the driveway.
  for(const [u,v]of [[8.17,9.15],[8.16,12.75]]){
    box(u-.044,u+.044,-.25,3.94,v-.044,v+.044,silver);
    const point=(i,r,h)=>f.p(u+r*Math.sin(i*Math.PI/4),h,v+r*Math.cos(i*Math.PI/4));
    for(let i=0;i<8;i++){
      const mid=(i+.5)*Math.PI/4;
      const n=[f.a*Math.sin(mid)+f.n[0]*Math.cos(mid),0,f.c*Math.sin(mid)+f.n[2]*Math.cos(mid)];
      for(const [s,t,w,h]of [[.17,.34,1.42,2.26],[.34,.19,2.26,3.84],[.19,.04,3.84,4.05]]){
        f.builder.addQuad('plasterClean',point(i,s,w),point(i+1,s,w),point(i+1,t,h),point(i,t,h),
          [0,0],[1,0],[1,1],[0,1],n,i%2?navy:night);
      }
    }
    grid.addPolygon(block(u-.14,u+.14,v-.14,v+.14));
  }
}

// Four independently visible profiles over the grey roof. In sweep 6
// the horizontal section lies between U −.96 and 2.79, V −4.42 .. −3.55.
// The upturned elbow is visible in 5, 6, 7 and 14. Relative to local
// ground their highest samples are 9.75, 9.48, 9.58 and 9.56 m.
// Keep the inclined line above the far wing out of the solid geometry.
function vent(f){
  for(const u of [-.77,1.94])f.box(u-.08,u+.08,roof-.015,7.49,-4.24,-3.78,shadow);
  f.box(-.94,2.63,7.45,8.10,-4.33,-3.68,silver);
  for(const u of [-.8,.38,1.55])f.box(u-.022,u+.022,7.42,8.13,-4.36,-3.65,shadow);
  f.box(1.96,2.61,8.1,8.89,-4.34,-3.67,silver);
  f.box(1.93,2.64,8.34,8.39,-4.37,-3.64,shadow);
  f.box(1.17,2.58,8.89,9.54,-4.35,-3.66,silver);
  f.side(1.169,8.93,9.50,-4.31,-3.7,-1,steel);
  f.box(1.12,1.21,9.48,9.54,-4.37,-3.64,shadow);
}

export function renderWestCourt76(b,builder,base,grid){
  if(!plan(b)||!b.westCourt76||b.c!=='commercial'||!same(b.p,outline))return false;
  const f=localFacade47({p:source},0,builder,base);
  grid.addPolygon(b.p);
  // Window bounds use the original local U or V even on reversed walls.
  function wall(x,z,u,v,lo,hi,open=[],paint=chalk){
    const g=localFacade47({p:[at(x,z),at(u,v)]},0,builder,base);
    const start=x===u?z:x,end=x===u?v:u;
    const cells=open.map(([a,c,b,t,n=1,door=false])=>({
      l:end>start?a-start:start-c,r:end>start?c-start:start-a,b,t,n,door}));
    if(cells.length)perforatedWall(builder,[g.x,g.z],[g.a,g.c],g.n,g.L,base,lo,hi,cells,paint);
    else g.face(0,g.L,lo,hi,0,paint);
    for(const cell of cells)glaze(g,cell);
    g.box(0,g.L,hi-.11,hi,-.003,.045,steel);
  }
  // Front: two different parapets beside a higher pair of dark openings.
  wall(20.73,-10.54,-4.83,-10.54,-1,3.10,[
    [-4.6,-.04,.26,2.95,2],[.12,4.22,.26,2.95,2],[4.4,8.48,.26,2.95,2],
    [8.62,12.59,-.20,2.95,2],[12.72,14.58,-.2,2.95,2,true],
    [14.68,18.64,.25,2.95,2],[19.1,20.18,1.28,2.17]]);
  wall(-4.83,-10.54,-4.83,-8.01,-1,west,[[-10.33,-8.25,.25,2.98,2]]);
  wall(20.73,-6.86,20.73,-10.54,-1,east);
  wall(6.64,-10.54,-4.83,-10.54,3.10,west);
  wall(20.73,-10.54,13.18,-10.54,3.10,east);
  wall(13.18,-10.54,6.64,-10.54,3.10,roof,[[7.74,9.8,4.02,6.14,2],[10.35,12.32,4.02,6.14,2]],sand);
  wall(6.64,-10.54,6.64,-6.86,west,roof,[],sand);
  wall(13.18,-6.86,13.18,-10.54,east,roof,[],sand);
  wall(6.64,-6.86,-.52,-6.86,west,roof,[[1.5,2.66,4.93,5.77]]);
  wall(-.52,-6.86,-4.83,-6.86,west,roof,[],wood);
  wall(21.81,-6.86,13.18,-6.86,east,roof,[[15.24,15.64,4.56,5.86],[16.32,16.76,4.56,5.86]]);
  wall(21.81,-6.86,20.73,-6.86,-1,east);
  f.box(-4.83,20.73,2.87,3.98,-11.43,-10.52,chalk);
  f.box(-4.83,20.73,3.90,3.99,-11.46,-11.39,silver);
  for(const u of [4.38,14.71]){
    f.box(u-.08,u+.08,-.42,2.87,-11.26,-11.10,steel);
    grid.addPolygon([at(u-.08,-11.26),at(u-.08,-11.1),at(u+.08,-11.1),at(u+.08,-11.26)]);
  }
  grid.addCeiling?.([at(-4.83,-11.43),at(-4.83,-10.54),at(20.73,-10.54),at(20.73,-11.43)],base+2.87);
  // West service bay, upper timber finish and lower stair landing.
  wall(-4.83,-8.01,-7.17,-8.01,-1,west);
  wall(-7.17,-8.01,-7.17,.32,-1,west,[[-6.48,-2.77,2.10,2.89,3]]);
  wall(-7.17,.32,-4.83,.32,-1,west,[[-6.46,-4.98,2.07,2.86]]);
  wall(-4.83,-6.86,-4.83,-.2,west,roof,[[-5.48,-3.83,4.88,6.12,2],[-3.19,-1.47,4.88,6.12,2]],wood);
  wall(-4.83,-.2,-.68,-.2,west,roof,[],wood);
  wall(-.68,-.2,-.68,.32,west,roof);
  wall(-4.83,.32,-.68,.32,deck,west);
  wall(-4.83,.32,-4.83,3.74,-1,deck);
  wall(-4.83,3.74,-3.17,3.74,-1,deck);
  wall(-3.17,3.74,-3.17,5.55,-1,deck);
  wall(-3.17,5.55,5.85,5.55,-1,deck,[[-.83,.11,.05,2.82,1,true],[2.93,3.77,1.90,2.55]]);
  wall(5.85,5.55,5.85,.32,-1,deck);
  // Upper rear and long east wing. No guessed openings at the far end.
  wall(-.68,.32,11.86,.32,deck,roof,[[1.8,2.98,4.2,5.54],[4.13,4.85,4.2,5.54],
    [7.28,9.38,3.79,5.62,2],[10.79,11.14,4.2,5.54]]);
  wall(5.85,.32,11.86,.32,-1,deck,[[6.10,9.44,.15,2.84,2],[9.58,11.52,.04,2.84,2,true]]);
  wall(11.86,.32,11.86,12.45,-1,roof,[[1.05,1.63,4.12,5.98],[2.74,3.48,4.12,5.98],
    [7.45,9.78,3.64,6.05,2],[.52,1.93,.11,2.86],[4.14,6.97,.13,2.86,2],[7.54,9.87,.14,2.86,2]]);
  wall(11.86,12.45,21.81,12.45,-1,roof,[[13.11,14.23,.14,2.76]]);
  wall(21.81,12.45,21.81,-6.86,-1,roof,[[-5.39,-4.21,4.2,6.04],[-1.11,-.55,4.2,6.04],
    [1.32,1.94,4.2,6.04],[3.72,4.26,4.2,6.04],[-5.36,-4.19,1.94,2.54],
    [-3.21,-2.14,1.94,2.54],[-1.14,-.44,1.94,2.54]]);
  for(const [l,r,s,t,h,mat]of [
    [-4.83,6.64,-10.54,-6.86,west],[6.64,13.18,-10.54,-6.86,roof],[13.18,20.73,-10.54,-6.86,east],
    [-7.17,-4.83,-8.01,.32,west],[-4.83,-.68,-.2,.32,west],[-4.83,-.68,-6.86,-.2,roof],
    [-.68,18.73,-6.86,.32,roof,'roofBitumen'],[18.73,21.81,-6.86,.32,roof],
    [11.86,21.81,.32,12.45,roof],[-4.83,5.85,.32,3.74,deck],[-3.17,5.85,3.74,5.55,deck]
  ])f.slab(l,r,h,s,t,up,undefined,mat??'roofFlatWhite');
  terrace(f,grid);
  vent(f);
  return true;
}
