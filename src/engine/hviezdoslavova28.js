// Hviezdoslavova 450/28, C 241. The OSM features split a single roof in
// Building.2063373 (BU height 9 m). Ridges, valley and courtyard canopy
// from GKÚ Bratislava and NLC Ortofoto_hres, checked against cycle 2.
// Eaves, canopy height and slopes are estimated. Keep the exposed walls
// neutral until street observations establish doors or windows.
const ref='7844DD5D-2115-41C4-A5A4-C7CF555FD0B9';
const plans={
  4828:{c:'commercial',color:[2.314,1.519,1.296],
    p:[[-290.5,-356.1],[-284.3,-363.3],[-296.6,-377.1],[-302.7,-369.3]]},
  4825:{c:'house',color:[2.911,1.998,1.534],
    p:[[-292.3,-372.2],[-283.8,-383.3],[-288.9,-387.2],[-296.6,-377.1]]},
};
const matches=b=>{
  const q=plans[b.i];
  return q&&b.c===q.c&&!b.zbgis&&!b.ho?.length&&b.surveyRidge==null&&
    (!b.estimate||b.estimate.ref===ref)&&q.p.length===b.p.length&&
    q.p.every(([x,z],i)=>b.p[i][0]===x&&b.p[i][1]===z);
};
export function prepareHviezdoslavova(models){
  for(const b of models){
    if(!matches(b))continue;
    b.roofPair116=true;
    b.rise=2.75;
    b.h=1.4+9-b.yg-b.rise;
    b.estimate={source:'bu_group',ref,h:b.h};
    b.rf={m:b.i===4828?'hip':'shed',e:b.p};
    b.r='roofSlate';
    b.roofFinish44={key:b.r,rgb:plans[b.i].color};
  }
}

export function renderHviezdoslavova(b,builder,base,key,rgb){
  if(!matches(b))return false;
  const eave=base+b.h,peak=eave+b.rise,low=b.y0-.52;
  const at=([x,z],y=eave)=>[x,y,z];
  const [a,c,d,l]=plans[4828].p;
  const [,f,g]=plans[4825].p;
  // The cadastral split and the OSM corner overlap by 4 cm. Clip
  // the wing at the exact intersection, leaving the collision union intact.
  const A=at(l),B=at(a),C=at(c),D=at(d,peak),F=at(f),G=at(g,peak);
  const E=at([-292.26885710908874,-372.24066895166055]);
  const J=at([-298.43,-374.76],peak);
  const ridge=peak-.205*b.rise;
  const Q=at([-298.407,-372.662],ridge),R=at([-290.572,-363.614],ridge);
  const uv=([x,,z])=>[(x+300)/3.2,(z+380)/3.2];
  const under=([x,y,z],h=.085)=>[x,y-h,z];
  const plate=(points,color=rgb,mat=key)=>{
    const map=points.map(uv);
    const add=points.length===3?'addTri':'addQuad';
    builder[add](mat,...points,...map,[0,1,0],color,true);
    builder[add]('roofSoffit',...points.map(p=>under(p)),...map,[0,-1,0],null,true);
  };
  const wall=(a,c)=>{
    const n=[a[2]-c[2],0,c[0]-a[0]],length=Math.hypot(...n)/3;
    builder.addQuad('plasterClean',[a[0],low,a[2]],[c[0],low,c[2]],under(c,.025),under(a,.025),
      [0,0],[length,0],[length,(c[1]-low)/3],[0,(a[1]-low)/3],n,[.54,.52,.48],true);
    trim(a,c);
  };
  const trim=(a,c)=>builder.addQuad('anthraciteMetal',a,c,under(c),under(a),
    [0,0],[1,0],[1,1],[0,1],[a[2]-c[2],0,c[0]-a[0]],null,true);
  // Open-sided light strip over the yard. No new ground obstacle.
  const canopy=(a,c,s,t)=>{
    const y=base+b.h-1.6;
    const support=([x,,z])=>[x,y,z];
    const l=at(s,y-.33),r=at(t,y-.33);
    plate([support(a),support(c),r,l],[.37,.46,.50],'plasterClean');
    trim(l,r);
    trim(support(c),r);
  };
  if(b.i===4825){
    plate([D,E,F,G]);
    wall(E,F);wall(F,G);wall(G,D);
    canopy(E,F,[-288.917,-371.890],[-281.745,-381.710]);
  }else{
    plate([A,B,R,Q]);plate([A,Q,J]);
    plate([B,C,R]);plate([C,E,Q,R]);
    plate([Q,E,D,J],plans[4825].color);
    wall(A,B);wall(B,C);wall(C,E);wall(D,J);wall(J,A);
    const h=at([E[0]*.2+C[0]*.8,E[2]*.2+C[2]*.8]);
    canopy(E,h,[-288.917,-371.890],[-284.062,-366.703]);
    trim([E[0],eave-1.6,E[2]],[-288.917,eave-1.93,-371.89]);
  }
  return true;
}
