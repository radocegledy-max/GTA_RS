import earcut from 'earcut';
import {Color} from 'three';
import {localFacade47} from './retail47.js';
import {perforatedWall} from './facadePlan.js';
import {roofBox} from './rimava.js';

// Registered SRF1 elevations and scan atlas 5107_2, 5107_3, 5112_0,
// 5116_0 and 5116_2. The two similar plans on the south side of the
// street differ in their west wings. Only No. 9 has an open terrace.
const data={
  5107:[4.35,'hip',7.45,[7.93,7.93,7.45,7.45],
    [[-315.4,-964.9],[-305.2,-962.8],[-303,-972.9],[-313.2,-975.3]]],
  5112:[3.8,'mansard',7.29,[7.29,7.29,7.29,7.29,7.29,7.29,7.29,7.29],
    [[-172.7,-948.8],[-181.8,-950.7],[-182,-949.3],[-186.5,-950.3],
     [-188.1,-942.5],[-183.7,-941.6],[-184.1,-939.4],[-175,-937.5]]],
  5116:[3.8,'mansard',7.14,[7.14,7.14,7.66,null,null,7.66,7.14,7.14],
    [[-192.3,-952.2],[-202.1,-954.3],[-202.5,-952.4],[-206.2,-953.3],
     [-207.8,-946],[-204.1,-945.1],[-204.4,-943.5],[-194.6,-941.4]]]
};
const paint=s=>new Color('#'+s).toArray();
const cream=paint('d9d2cd'),white=paint('ece9e6'),dark=paint('4d3e40');
const grey=paint('bbb7be'),brown=paint('714e46'),cap=paint('70666b');

export function prepareMarkusaRoofs58(models){
  for(const b of models){
    const row=data[b.i];
    if(!row||b.c!=='house'||b.zbgis||b.west||b.ho?.length||b.sectionEave||
       b.roof46||b.roofMesh44||b.roofMesh45||b.airborneRoof||b.ringHeights)continue;
    const [old,kind,h,ys,p]=row;
    if(b.rf?.m!==kind||Math.abs(b.h-old)>.001||p.length!==b.p.length||
       !b.p.every(([x,z],i)=>Math.hypot(x-p[i][0],z-p[i][1])<.001))continue;
    const v=b.p.flatMap(([x,z],i)=>ys[i]==null?[]:[[x,z,ys[i]]]);
    const tris=earcut(v.flatMap(([x,z])=>[x,z]));
    const t=[];
    for(let i=0;i<tris.length;i+=3)t.push(tris.slice(i,i+3));
    b.markusaRoof58=true;
    b.h=b.sectionEave=h;
    b.surveyRidge=Math.max(...v.map(q=>q[2]));
    b.rise=b.surveyRidge-h;
    b.roof46={h,crest:b.surveyRidge,v,t};
    b.rf={m:'hip',e:b.p};
    b.r='roofBitumen';
    b.calibrated=false;
    b.estimate={source:'scan',h};
    // Stop additional inferred entrances on the remaining walls.
    b.sectionWindows={...b.sectionWindows};
    const edge=b.i===5107?2:b.i===5112?0:2;
    b.sectionWindows[edge]=[h,[],b.i===5107?1.69:b.i===5112?8.64:.59,'SRF1'];
    if(b.i===5112)b.sectionWindows[2]=[h,[],null,'SRF1'];
    if(b.i===5116)b.sectionWindows[1]=[h,[],null,'SRF1'];
  }
}

// The rendered front is fitted in metres. Only the occluded sill at
// No. 7 and the rear faces of the roof vents are interpolated.
function front(f,b,dem,base,h,colour,list){
  const cells=list.map(([l,r,s,t,type='glass'])=>{
    const [x,z]=f.at((l+r)*.5,0);
    return {l,r,b:s??dem.surfaceAt(x,z)-base-.05,t,type};
  });
  perforatedWall(f.builder,[f.x,f.z],[f.a,f.c],f.n,f.L,base,-2.4,h,cells,colour);
  for(const {l,r,b:s,t,type} of cells){
    const gate=type==='gate',door=type==='door',d=gate?-.27:door?-.54:-.15;
    const tint=gate||door?dark:white;
    const skin=b.i===5112?cream:brown;
    f.face(l,r,s,t,d,gate||door?skin:undefined,gate||door?'plasterClean':'winGlassModern');
    f.side(l,s,t,d,0,1,colour);f.side(r,s,t,d,0,-1,colour);
    f.slab(l,r,s,d,0,[0,1,0],cap);f.slab(l,r,t,d,0,[0,-1,0],colour);
    for(const a of [l,r])f.box(a-.031,a+.031,s,t,d,d+.054,tint);
    for(const a of [s,t])f.box(l,r,a-.031,a+.031,d,d+.052,tint);
    if(door){
      f.face(l+.11,r-.11,t-.84,t-.12,d+.007,undefined,'winGlassModern');
      f.box(r-.15,r-.11,s+.8,s+1.12,d+.015,d+.077,cap);
    }else if(gate){
      if(b.i===5112)for(let y=s+.36;y<t-.2;y+=.38)f.face(l,r,y,y+.015,d+.004,cap);
      else f.box((l+r)/2-.02,(l+r)/2+.02,s,t,d,d+.04,dark);
    }else{
      const k=r-l>1.8?3:r-l>.9?2:1;
      for(let j=1;j<k;j++){
        const a=l+(r-l)*j/k;
        f.box(a-.024,a+.024,s,t,d,d+.064,white);
      }
      f.box(l-.055,r+.055,s-.057,s+.01,d,.094,white);
    }
  }
}

function vents(b,f,base){
  const room={x:f.x,z:f.z,dx:f.a,dz:f.c};
  const vent=(u,n,h,w,d)=>{
    roofBox(f.builder,room,u,n,base+b.h-.02,base+h-.09,w,d,'plasterClean',grey);
    roofBox(f.builder,room,u,n,base+h-.09,base+h,w+.09,d+.08,'anthraciteMetal');
  };
  if(b.i===5107){
    vent(2.15,-8.56,9.69,.55,.57);
    vent(5.85,-3.56,9.53,.61,.58);
    vent(5.80,-6.98,9.37,.39,.39);
  }else if(b.i===5112){
    vent(2.26,-2.08,8.09,.52,.52);
    vent(7.61,-2.34,8.57,.71,.55);
    roofBox(f.builder,room,7.72,-2.34,base+8.57,base+9.05,.17,.17,'anthraciteMetal');
  }else{
    vent(2.34,-1.92,8.10,.64,.59);
    vent(8.06,-2.36,8.42,.62,.62);
  }
}

function terrace(b,f,base,dem){
  const h=4.02;
  front(f,b,dem,base,h,cream,[[.10,1.04,null,2.50,'door'],[1.23,3.66,null,2.58,'gate']]);
  const v=b.p.map(([x,z],i)=>[x,base+(i===2||i===5?7.66:h),z]);
  const deck=i=>[v[i][0],base+h,v[i][2]];
  const uv=([x,,z])=>[x/3.2,z/3.2];
  for(const tri of [[2,3,4],[4,5,2]]){
    const p=tri.map(deck);
    f.builder.addTri('roofFlatWhite',...p,...p.map(uv),[0,1,0],undefined,true);
  }
  const [x,z]=b.p[2],[a,c]=b.p[5],L=Math.hypot(x-a,z-c);
  f.builder.addQuad('plasterClean',deck(2),deck(5),v[5],v[2],[0,0],[L/4,0],[L/4,1],[0,1],
    [(z-c)/L,0,(a-x)/L],cream);
  // Steel rail along the three exposed edges, plus the observed front
  // canopy above the garage. No floating roof on top of the terrace.
  for(const i of [2,3,4]){
    const q=localFacade47(b,i,f.builder,base),d=i===2?.86:.044;
    if(i!==2)q.face(0,q.L,-2.4,h,0,cream);
    q.box(0,q.L,h-.20,h,0,d,dark);
    q.box(0,q.L,h+.09,h+.87,d-.042,d,grey);
    q.box(0,q.L,h+.94,h+1.01,d-.084,d+.02,cap);
    const count=Math.ceil(q.L/1.12);
    for(let j=0;j<=count;j++){
      const u=.027+(q.L-.054)*j/count;
      q.box(u-.023,u+.023,h,h+.95,d-.057,d+.004,cap);
    }
  }
  for(const u of [0,f.L])f.side(u,h,h+.97,0,.86,u?-1:1,grey);
}

export function renderMarkusaFace58(b,i,builder,base,dem){
  if(!b.markusaRoof58||b.c!=='house')return false;
  if(b.i===5116&&(i===3||i===4))return true;
  if(b.i===5107?i!==2:i!==0&&i!==2)return false;
  const f=localFacade47(b,i,builder,base);
  if(i===(b.i===5107?2:0))vents(b,f,base);
  if(b.i===5107){
    front(f,b,dem,base,b.h,grey,[[1.04,2.26,null,2.30,'door'],[1.03,2.34,3.94,6.65],
      [3.36,5.42,2.30,3.53],[7.20,9.51,2.24,3.54],
      [3.36,5.42,5.37,6.66],[7.20,9.51,5.37,6.65]]);
    f.box(.79,2.57,2.46,2.62,.001,.79,dark);
    f.box(1.02,2.35,3.23,3.94,0,.02,white);
    for(const y of [5.06,5.88])f.box(1.05,2.33,y-.034,y+.033,-.15,-.07,white);
    f.box(0,f.L,7.15,7.45,.001,.175,dark);
    return true;
  }
  if(b.i===5116){
    if(i===0)return false; // Preserve the measured windows in streetHouses.
    terrace(b,f,base,dem);
    return true;
  }
  if(i===0){
    front(f,b,dem,base,b.h,white,[[.37,1.43,1.86,3.20],[3.57,4.61,1.86,3.19],
      [.37,1.43,4.91,6.17],[3.57,4.61,4.91,6.17],[5.60,6.21,2.85,3.22],
      [7.28,7.91,2.85,3.22],[5.60,6.21,5.81,6.16],[7.28,7.91,5.81,6.16],
      [8.14,9.14,null,2.66,'door']]);
  }else{
    front(f,b,dem,base,b.h,white,[[.44,4.09,null,2.63,'gate'],
      [.48,1.62,4.94,6.19],[2.12,3.36,4.94,6.19]]);
    for(const u of [0,f.L-.15])f.box(u,u+.15,.04,7.28,.001,.10,dark);
  }
  f.box(0,f.L,6.27,7.29,.001,.11,dark);
  f.box(0,f.L,3.42,3.90,.001,.13,dark);
  return true;
}
