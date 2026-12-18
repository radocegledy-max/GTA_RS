import {Color} from 'three';
import earcut from 'earcut';
import {bartokYard59} from './bartokYard59.js';

const at=([a,b,c],[u,v])=>a*u+b*v+c;
const cross=([u,v],[x,z],[s,t])=>(x-u)*(t-v)-(z-v)*(s-u);

// Intersect an already convex patch with the crease of two measured
// slopes. Shared points are interpolated once for both sides of the cut.
function divide(poly,f,g){
  const high=[],low=[];
  let a=poly.at(-1),d=at(f,a)-at(g,a);
  for(const b of poly){
    const e=at(f,b)-at(g,b);
    if(d*e<0){
      const t=d/(d-e),point=[a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])];
      high.push(point);low.push(point);
    }
    if(e>=0)high.push(b);
    if(e<=0)low.push(b);
    a=b;d=e;
  }
  return [high,low];
}

function join(cells,wing){
  const out=[];
  for(const [poly,roof] of cells){
    if(wing.some(f=>poly.every(p=>at(f,p)<=at(roof,p)+1e-8))){
      out.push([poly,roof]);
      continue;
    }
    let area=poly;
    for(const f of wing){
      const [inside,outside]=divide(area,f,roof);
      if(outside.length>=3)out.push([outside,roof]);
      area=inside;
      if(area.length<3)break;
    }
    if(area.length<3)continue;
    for(const f of wing){
      let patch=area;
      for(const g of wing)if(f!==g && patch.length>=3)patch=divide(patch,g,f)[0];
      if(patch.length>=3)out.push([patch,f]);
    }
  }
  return out;
}

export function squareMesh(b,profile){
  const {edge,eave,wings,floor=eave}=profile;
  const [x,z]=b.p[edge],[ex,ez]=b.p[(edge+1)%b.p.length];
  const len=Math.hypot(ex-x,ez-z),tx=(ex-x)/len,tz=(ez-z)/len;
  const outer=b.p.map(([u,v])=>[(u-x)*tx+(v-z)*tz,(u-x)*tz-(v-z)*tx]);
  const index=earcut(outer.flat());
  let cells=[];
  for(let i=0;i<index.length;i+=3){
    cells.push([index.slice(i,i+3).map(j=>outer[j]),[0,0,floor]]);
  }
  for(const wing of wings)cells=join(cells,wing);
  let top=eave;
  for(const [poly,f] of cells)for(const p of poly)top=Math.max(top,at(f,p));
  return {...profile,outer,cells,top,x,z,tx,tz};
}

// UVs in metres in the measured plane, with level tile courses.
function texture([a,b],[u,v]){
  const m=Math.hypot(a,b);
  if(m<.01)return [u/3.2,v/3.2];
  return [(u*b-v*a)/m/3.2,(u*a+v*b)*Math.hypot(1,m)/m/3.2];
}

export function drawSquareRoof(builder,b,yTop,key,color){
  const {outer,cells,eave,floor=eave,x,z,tx,tz,customWalls,dormers,peak}=b.squareRoof;
  const bottom=yTop-b.h-2.6;
  // A large user reduction of the street eave must not bury the rear
  // wings. Only compress the portion below the eave when necessary.
  const scale=eave>floor ? Math.min(1,Math.max(0,b.h-1)/(eave-floor)) : 1;
  const yard=b.i===2393 ? bartokYard59(builder,b,yTop-b.h,b.h+(floor-eave)*scale) : null;
  const patches=scale===1?cells:cells.flatMap(([poly,f])=>
    divide(poly,f,[0,0,eave]).filter(part=>part.length>=3).map(part=>[part,f]));
  const world=([u,v],h)=>[x+tx*u+tz*v,yTop+(h-eave)*(h<eave?scale:1),z+tz*u-tx*v];
  const tint=new Color(b.square.color).toArray();
  const trim=new Color(b.square.trim||'#eee6d4').toArray();
  const edges=outer.map((a,i)=>{
    const c=outer[(i+1)%outer.length],dx=c[0]-a[0],dz=c[1]-a[1],len=Math.hypot(dx,dz);
    return {a,c,dx,dz,len,normal:[(tx*dz-tz*dx)/len,0,(tx*dx+tz*dz)/len]};
  });
  for(const [poly,f] of patches){
    const points=poly.map(p=>world(p,at(f,p)));
    const uv=poly.map(p=>texture(f,p));
    const cheek=Math.hypot(f[0],f[1])>5;
    for(let i=2;i<poly.length;i++){
      if(Math.abs(cross(poly[0],poly[i-1],poly[i]))<1e-8)continue;
      builder.addTri(cheek?'plasterClean':key,points[0],points[i-1],points[i],
        uv[0],uv[i-1],uv[i],[0,1,0],cheek?tint:color,true);
    }
    // Perimeter segments follow the same subdivision as the roof. Close
    // normal gables above the existing wall and low wings down to grade.
    for(const [i,p] of poly.entries()){
      const j=(i+1)%poly.length,q=poly[j];
      if(Math.hypot(q[0]-p[0],q[1]-p[1])<1e-7)continue;
      for(const [k,{a,c,dx,dz,len,normal}] of edges.entries()){
        if(!len || Math.abs(cross(a,c,p))+Math.abs(cross(a,c,q))>len*1e-6)continue;
        const u=((p[0]-a[0])*dx+(p[1]-a[1])*dz)/len;
        const v=((q[0]-a[0])*dx+(q[1]-a[1])*dz)/len;
        if(Math.min(u,v)<-1e-6||Math.max(u,v)>len+1e-6)continue;
        const edgeTop=yTop+((b.squareRoof.wallLevels?.[k]??eave)-eave)*scale;
        const base=yard!==null && k===10 ? yard : customWalls?.includes(k)?bottom:edgeTop;
        const l=points[i],r=points[j];
        if(Math.max(l[1],r[1])>base+.0001){
          builder.addQuad('plasterClean',[l[0],base,l[2]],[r[0],base,r[2]],r,l,
            [u/4,0],[v/4,0],[v/4,(r[1]-base)/4],[u/4,(l[1]-base)/4],normal,tint);
        }
        break;
      }
    }
  }
  if(!dormers)return;
  // The airborne crests set the width and position. The recess and frame
  // dimensions are estimates. Follow the actual segment at the bent front.
  for(const centre of dormers){
    const edge=edges.find(({a,c})=>a[0]<centre && centre<=c[0] && Math.abs(a[1])<.5 && Math.abs(c[1])<.5);
    if(!edge)continue;
    const {a,dx,dz,normal}=edge;
    const place=(u,h,d)=>world([u,a[1]+(u-a[0])*dz/dx-d],h);
    const pane=(m,w,lo,hi,d,paint)=>{
      const left=centre-w,right=centre+w;
      builder.addQuad(m,place(left,lo,d),place(right,lo,d),place(right,hi,d),place(left,hi,d),
        [0,0],[1,0],[1,1],[0,1],normal,paint);
    };
    const hi=peak-.63,lo=Math.max(eave+.21,hi-1.42);
    pane('plasterClean',.46,lo-.08,hi+.08,.035,trim);
    pane('sashPane',.39,lo,hi,.047,[.085,.128,.16]);
    pane('plasterClean',.026,lo,hi,.06,trim);
  }
}
