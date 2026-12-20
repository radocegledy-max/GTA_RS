import {Color} from 'three';
import earcut from 'earcut';
import houses from '../data/tomasova122.json' with {type:'json'};
import {localFacade47} from './retail47.js';
import {housePitch62} from './houseSections.js';

const same=(a,b)=>a?.length===b.length&&a.every(([x,z],i)=>Math.hypot(x-b[i][0],z-b[i][1])<.00001);
const copy=p=>p.map(q=>q.slice());
const rgb=hex=>new Color('#'+hex).toArray();
const pale=rgb('dedfdf'),cream=rgb('f2e3b2'),sill=rgb('bcb6ab'),edge=rgb('777268');
const oak=rgb('76432b'),slat=rgb('a9553c'),metal=rgb('353637'),base=rgb('c1a08f');
const blue=rgb('909ba8'),shade=rgb('635a53');

// Tomášová C 493/1, 675/1. The original footprints include only a
// fraction of each roof. Keep the official contour separately from
// the measured ground-level walls under the overhanging gables.
export function addTomasova122(models,raw){
  for(const rec of houses){
    const b=models.find(q=>q.i===rec.i);
    if(!b||b.c!=='house'||b.zbgis||b.square||b.west||b.ho?.length||b.h!==3.8||
       b.roof46||!same(b.p,rec.old)||!same(raw?.[b.i]?.p,b.i===1512?[rec.old[0],...rec.old.slice(1).reverse()]:rec.old)||
       models.some(q=>q.i!==b.i&&q.zbgis===rec.ref))continue;
    const p=copy(rec.p),s=rec.section;
    Object.assign(b,{p,f:rec.f.slice(),buFootprint:copy(rec.official),zbgis:rec.ref,
      tomasova122:rec,rf:{m:'hip',e:p},h:s.h,sectionEave:s.h,roof46:s,
      surveyRidge:s.crest,rise:s.crest-s.h,estimate:{h:s.h,source:'scan'},
      x:b.i===1425?'#f2e3b2':'#dedfdf',r:b.i===1425?'roofSlate':'roofBrownTile'});
    raw[b.i]={...raw[b.i],p,h:rec.height,zbgis:rec.ref};
  }
}
function record(b){
  const r=b.tomasova122;
  return r&&r.i===b.i&&b.zbgis===r.ref&&b.h===r.section.h&&same(b.p,r.p)?r:null;
}
export function ground122(b){
  return record(b)?.ground;
}

// Apertures: along-wall left, sill, right, head and measured setback.
// Distances use the wall, not the roof overhang, as zero.
const openings={
  '1425_0':[
    [1.86,1.54,3.54,3.00,.24,'blind'],
    [6.25,1.54,7.94,3.00,.26,'half'],
    [3.65,5.02,6.41,6.06,.53,'dark']
  ],
  '1512_2':[[7.99,1.53,9.23,2.77,.22]],
  '1512_3':[
    [4.57,1.21,6.72,2.74,.22],[6.91,1.21,8.35,2.74,.22],
    [1.70,4.19,3.13,5.38,.29],[3.22,3.25,3.99,5.38,.27],
    [4.61,3.25,5.40,5.38,.24],[5.49,4.19,6.74,5.38,.28],
    [3.72,6.76,5.34,7.64,.15]
  ]
};

function opening(f,[l,b,r,t,d,k]){
  const trim=k?oak:shade,door=t-b>1.92;
  f.side(l,b,t,-d,0,1,edge);f.side(r,b,t,-d,0,-1,edge);
  f.slab(l,r,b,-d,.04,[0,1,0],sill);f.slab(l,r,t,-d,0,[0,-1,0],edge);
  f.face(l,r,b,t,-d-.008,trim);
  f.face(l+.055,r-.055,b+.065,t-.06,-d,undefined,'winGlassModern');
  if(!door){
    const n=r-l>2?3:2;
    for(let i=1;i<n;i++){
      const u=l+(r-l)*i/n;
      f.box(u-.03,u+.03,b,t,-d,-d+.045,trim);
    }
    f.box(l-.03,r+.03,b-.056,b,-.06,.10,sill);
  }
  if(k==='blind'||k==='half'){
    const a=k==='blind'?l+.032:(l+r)*.5;
    f.box(l-.04,r+.04,t-.115,t+.057,-.08,.04,oak);
    f.face(a,r-.032,b+.10,t-.115,-.091,slat);
    for(let y=b+.15;y<t-.125;y+=.07)f.face(a,r-.032,y,y+.009,-.088,oak);
    f.box(l-.026,r+.026,b+.047,b+.10,-.103,-.063,oak);
  }
}

function wall(f,profile,cells,paint,draw=opening){
  const xy=[0,-3,f.L,-3,...profile.slice().reverse().flat()],holes=[];
  for(const [l,b,r,t] of cells){
    holes.push(xy.length/2);
    xy.push(l,b,l,t,r,t,r,b);
  }
  const pos=[],uv=[];
  for(let n=0;n<xy.length;n+=2){
    pos.push(f.p(xy[n],xy[n+1],0));
    uv.push([xy[n]/4.2,xy[n+1]/4.2]);
  }
  const tris=earcut(xy,holes,2);
  if(f.builder.addPanel)f.builder.addPanel('plasterClean',pos,uv,tris,f.n,paint);
  else for(let j=0;j<tris.length;j+=3){
    const [a,b,c]=tris.slice(j,j+3);
    f.builder.addTri('plasterClean',pos[a],pos[b],pos[c],uv[a],uv[b],uv[c],f.n,paint);
  }
  cells.forEach(q=>draw(f,q));
}
function lipova(f){
  // Closed projecting left bay, glass along the recessed right half.
  f.box(.08,4.30,-3,3.08,.001,.79,pale);
  f.box(.22,2.37,-.35,2.96,.79,.835,metal);
  f.box(2.40,4.30,-.4,.74,.79,.804,blue);
  f.box(0,8.96,2.99,3.21,0,.85,sill);
  f.box(8.57,8.83,-3,3,0,.75,pale);
  for(const y of [3.24,4.21])f.box(.085,8.85,y,y+.041,.728,.788,metal);
  for(let i=0;i<9;i++){
    const u=.12+1.084*i;
    f.box(u-.024,u+.024,3.18,4.24,.72,.792,metal);
    if(i<8){
      f.face(u+.021,u+1.065,3.29,3.87,.754,blue);
      f.face(u+.021,u+1.065,3.84,3.88,.762,edge);
    }
  }
  for(const u of [.12,8.792])f.box(u-.022,u+.022,4.21,4.251,0,.75,metal);
}
function novosadska(f){
  // Recessed upper opening with a solid brown lower parapet.
  f.box(3.16,6.95,4.07,5.00,-.01,.22,rgb('947472'));
  f.box(3.14,6.97,4.99,5.06,-.02,.245,edge);
  for(let j=0;j<10;j++){
    const u=3.23+.40*j;
    f.box(u-.014,u+.014,5.06,5.31,.153,.19,metal);
  }
  f.box(3.16,6.95,5.30,5.336,.146,.204,metal);
  for(const u of [.29,9.77])f.box(u-.047,u+.047,-.14,4.05,.03,.13,edge);
}
export function renderTomasova122(b,builder,baseY,key,roofTint){
  const r=record(b);
  if(!r)return false;
  const g={p:r.body},yellow=b.i===1425;
  for(let e=0;e<g.p.length;e++){
    const f=localFacade47(g,e,builder,baseY);
    wall(f,r.profiles[e],openings[b.i+'_'+e]??[],yellow?cream:pale);
    f.face(0,f.L,-3,yellow ? .79 : .47,.009,yellow?base:edge);
    if(yellow&&e===0)novosadska(f);
    if(!yellow&&e===3)lipova(f);
  }
  return pitchedRoof122(b,builder,baseY,key,roofTint,r);
}
export {wall as surveyedWall122};
export function pitchedRoof122(b,builder,baseY,key,roofTint,r){
  const verts=r.section.v.map(([x,z,h])=>[x,baseY+h,z]);
  const soffit=verts.map(([x,y,z])=>[x,y-.124,z]);
  const uv=([x,,z])=>[x/3.5,z/3.5];
  for(const [a,d,c] of r.section.t){
    housePitch62(builder,key,roofTint,verts[a],verts[d],verts[c],'plasterClean');
    const l=soffit[a],m=soffit[d],n=soffit[c];
    builder.addTri('roofSoffit',l,n,m,uv(l),uv(n),uv(m),[0,-1,0]);
  }
  // The roof extends beyond all four walls on Lipová. Close its thin
  // exposed rim down to the underside along the actual ridge breaks.
  for(let e=0;e<b.p.length;e++){
    const f=localFacade47(b,e,builder,baseY);
    const rim=[];
    for(const [i,[x,,z]] of verts.entries()){
      const dx=x-f.x,dz=z-f.z,t=dx*f.a+dz*f.c;
      if(t>=-.00001&&t<=f.L+.00001&&Math.abs(dx*f.c-dz*f.a)<.00001)rim.push([t,i]);
    }
    rim.sort((a,b)=>a[0]-b[0]);
    for(let k=1;k<rim.length;k++){
      const [,l]=rim[k-1],[,r]=rim[k];
      builder.addQuad('plasterClean',soffit[l],soffit[r],verts[r],verts[l],
        [0,0],[1,0],[1,1],[0,1],f.n,edge);
    }
  }
  return true;
}
