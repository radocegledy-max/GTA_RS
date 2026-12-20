import earcut from 'earcut';
import {localFacade47} from './retail47.js';
import {band} from './sobotkaUtilities.js';

// GKÚ Bratislava and NLC, Ortofoto_hres. Use the same registration as
// the older two cycles. Three roof edges on each house plus the garden
// terrace and poolside path show that a BU wing is open ground. Preserve
// the registered ring. No street views or SRF1 returns at either house.
// Heights remain estimates. Tints use scripts/sobotka_homes.py on HRES.
const house={category:'house',flag:'ortho_shift',source:'ortho_proxy',h:3.68,render:yard};
export const sobotkaYards114={
  6360:{...house,west:'bu/B0E4F5D5-F009-4BCA-8763-D97E5D599F18',edge:5,
    ring:[[-2247.01,-232.31],[-2246.26,-235.68],[-2253.23,-237.19],[-2254.69,-230.87],
      [-2251.77,-230.23],[-2252.85,-225.34],[-2247.99,-224.25],[-2248.42,-222.39],
      [-2246.19,-221.87],[-2245.77,-223.74],[-2242.1,-222.91],[-2240.32,-230.78]],
    paint:[1.693,2.652,2.258]},
  6389:{...house,west:'bu/C466AD05-BCE7-47F6-B2F4-4DFA3558FB66',edge:6,
    ring:[[-2225.77,-459],[-2227.8,-460.51],[-2227.19,-461.33],[-2234.37,-466.68],[-2234.96,-465.88],
      [-2238.01,-468.15],[-2242.87,-461.59],[-2231.54,-453.17],[-2233.45,-450.59],[-2230.56,-448.45],
      [-2228.66,-451.03],[-2227.76,-450.36],[-2222.32,-457.7],[-2225.17,-459.81]],
    paint:[.829,1.613,2.494]},
};

function yard(b,builder,dem,grid,mats){
  const site=sobotkaYards114[b.i],base=b.yg+.14;
  const f=localFacade47(b,site.edge,builder,base);
  const xz=([u,v])=>f.at(u,-v);
  const point=([u,v,y])=>f.p(u,y,-v);
  const key=mats?.roofTerra?.isMaterial?'rs_roofTerra':'roofTerra';
  if(key==='rs_roofTerra'&&!mats[key]){
    mats[key]=mats.roofTerra.clone();
    mats[key].vertexColors=true;
  }
  const face=(vertices,rgb=site.paint)=>{
    const idx=earcut(vertices.flatMap(([u,v])=>[u,v]));
    const at=i=>point(vertices[i]),uv=i=>vertices[i].slice(0,2).map(c=>c/3.2);
    const under=i=>point([vertices[i][0],vertices[i][1],(b.i===6389?b.h:vertices[i][2])-.1]);
    for(let i=0;i<idx.length;i+=3){
      const [a,d,c]=idx.slice(i,i+3);
      builder.addTri(key,at(a),at(d),at(c),uv(a),uv(d),uv(c),[0,1,0],rgb,true);
      builder.addTri('roofSoffit',under(a),under(d),under(c),uv(a),uv(d),uv(c),[0,-1,0],null,true);
    }
  };
  const border=(ring,minY=Infinity)=>{
    for(const [j,a] of ring.entries()){
      const c=ring[(j+1)%ring.length],A=point(a),C=point(c);
      const n=[A[2]-C[2],0,C[0]-A[0]];
      builder.addQuad('anthraciteMetal',A,C,[C[0],Math.min(C[1]-.1,minY),C[2]],[A[0],Math.min(A[1]-.1,minY),A[2]],
        [0,0],[1,0],[1,1],[0,1],n,null,true);
    }
  };
  const wall=[.59,.57,.53],bottom=b.y0-.48;
  if(b.i===6389){
    // South terrace on C 4396/2. Keep the two recesses on the street
    // side and the small step visible at the north-west roof corner.
    const footprint=[...b.p.slice(0,8),...b.p.slice(10)];
    grid.addPolygon(footprint);
    band(builder,footprint,bottom,base+b.h,'plasterClean',wall);
    const e=b.h,peak=e+2.97;
    const A=[-.80,-.70,e],B=[19.55,-.70,e],C=[19.55,10.05,e],D=[3.15,10.05,e];
    const left=[4.16,4.52,peak],right=[13.52,4.52,peak];
    const fraction=(10.05-9.2)/(10.05-4.52);
    const H=e+2.97*fraction;
    const E=[3.15,9.20,H],F=[-.8+(4.16+.8)*fraction,9.20,H],G=[-.80,9.20,e];
    face([A,B,right,left]);
    face([B,C,right]);
    face([C,D,E,F,left,right]);
    face([A,left,F,G]);
    border([A,B,C,D,E,F,G],base+e-.1);
    const patio=b.p.slice(7,11).map(([x,z])=>[x,dem.surfaceAt(x,z),z]);
    builder.addQuad('roadPlain',...patio,[0,0],[1,0],[1,1],[0,1],[0,1,0],[1.68,1.58,1.46]);
    return;
  }
  // Žánovská 4884/8. The ridge runs across both end walls. The
  // northern sheet is behind the ridge, on the pool side. Its
  // underside is left open as no wall can be identified there.
  const peak=b.h+3.20;
  const y=v=>peak-3.20*Math.abs(v-3.92)/4.78;
  const r=(u,v)=>[u,v,y(v)];
  const A=r(-.53,-.86),B=r(4.5,-.86),C=r(4.5,-2.14),D=r(7.6,-2.14);
  const E=r(7.6,-.86),F=r(11.38,-.86),G=r(11.38,3.92),H=r(11.38,8.70);
  const I=r(4.26,8.70),J=r(4.26,10.12),K=r(1.63,10.12),L=r(1.63,8.70);
  const M=r(-.53,8.70),N=r(-.53,3.92);
  face([A,B,C,D,E,F,G,N]);
  face([N,G,H,I,J,K,L,M]);
  border([A,B,C,D,E,F,G,H,I,J,K,L,M,N]);
  const cover=[[4.26,8.70,b.h-.10],[10.61,8.70,b.h-.10],
    [10.61,11.67,b.h-.46],[4.26,11.67,b.h-.46]];
  face(cover,[1.136,1.803,1.894]);
  border(cover);
  const plan=[[0,0],[4.98,0],[4.98,-1.91],[7.26,-1.91],[7.26,0],
    [11.02,0],[11.02,3.92],[11.02,8.06],[0,8.06],[0,3.92]];
  grid.addPolygon(plan.map(xz));
  for(const [j,a] of plan.entries()){
    const c=plan[(j+1)%plan.length],A=point(r(...a)),C=point(r(...c));
    builder.addQuad('plasterClean',[A[0],bottom,A[2]],[C[0],bottom,C[2]],C,A,
      [0,0],[1,0],[1,1],[0,1],[A[2]-C[2],0,C[0]-A[0]],wall,true);
  }
}
