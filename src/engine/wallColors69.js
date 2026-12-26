// v69 wall colours. The street views of v66 (whole houses seen from the
// road) give the paint of the sunlit render of each house; the earlier
// layers read narrow oblique crops and often took the colour of a shadow.
// An entry of src/data/wall-colors69.json exists only for a building that
// was measured itself (scripts/farby69/): `c` is the paint, `was` the main
// colour (linear, as drawn) its plaster had when it was measured. Every plaster face of that
// building that had the main colour takes the paint; faces that were drawn
// clearly darker or lighter than the main colour (jambs, foundations, shaded
// strips) keep that step, faces of another paint (bands, fields) stay. Faces with a photograph, brick, sheet or trim are not plaster
// and stay as they are, and so do the hand-modelled buildings, which have
// no entry.
import {PLINTH80,TRIM80,finish80,materials80} from './bases80.js';
import stored from '../data/wall-colors69.json' with {type:'json'};

// scripts/farby69 try other entries in place of the stored ones.
const data=()=>globalThis.__data69??stored;

// Buckets whose vertex colour is the paint of a wall.
const KEYS=['plasterClean','sheet53'];
const PLINTH='plinthArch',PLINTH69='plinth69';
const MARKED=[...KEYS,PLINTH,PLINTH80,TRIM80];
// Mean of the stone texture of the plinth (public/textures/T_HF_Plinth_Stone.jpg, linear).
const STONE=[.294,.271,.244];
const lin=v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4;
export const linear69=hex=>[1,3,5].map(i=>lin(parseInt(hex.slice(i,i+2),16)/255));
const lum=c=>.2126*c[0]+.7152*c[1]+.0722*c[2];
// Mean of the plaster texture, so that its product is the measured paint
// (as photoWalls.js does for the colours of the survey).
const PLASTER=[.882,.855,.795];
export const tint69=hex=>linear69(hex).map((v,i)=>Math.min(1.6,v/PLASTER[i]));
// Parts of one house measured from the air share the number of its plan.
export const house69=idx=>idx>=1e6?Math.floor((idx-1e6)/100):idx;

// A face belongs to the main paint when its colour is the main one or a
// lighter or darker step of it (jambs, foundations, shaded strips): the same
// proportions of red, green and blue within a quarter. Another paint on the
// same building (a band, a painted field) is not touched.
export function family69(c,main){
  const l=lum(c),m=lum(main);
  if(l<1e-4||m<1e-4)return false;
  return c.every((v,i)=>Math.abs(v/l-main[i]/m)<.25);
}
// The step of a face against the main colour: within a fifth it is the same
// paint, beyond that the drawn step is kept.
export function step69(l,main){
  const k=l/Math.max(main,1e-4);
  return k>.8&&k<1.25?1:Math.max(.3,Math.min(1.3,k));
}

let marks=[];
export function mark69(builder,idx){
  // A builder without buckets (tests, exporters) has nothing to repaint.
  const len=key=>builder.buckets?.get?.(key)?.pos.length??0;
  const all=globalThis.__rec69&&builder.buckets?.keys?[...builder.buckets.keys()].map(k=>[k,len(k)]):null;
  marks.push([house69(idx),MARKED.map(len),all]);
}

// A building read as sheet metal that the game draws as smooth plaster.
export const material69=idx=>data().sheet?.includes(house69(idx))?'sheet53':undefined;

// The colour of the gate of a garage read from the photograph, for a gate
// that has no measured colour of its own.
export function gate69(idx){
  const rgb=data().gates?.[house69(idx)],rec=globalThis.__rec69;
  if(rgb&&rec)(rec.gates??=[]).push(house69(idx));
  return rgb;
}

// Window frames of one building: the pool of white trim, of dark frames or
// of brown ones (one more instanced mesh for the whole town).
let brown=null;
export function frame69(idx,chosen,white,dark,note){
  const id=house69(idx),rec=globalThis.__rec69;
  if(rec&&note)(rec.frames??={})[id]=chosen===white?'biele':'tmavé';
  const want=data().frames?.[id];
  if(want==='biele')return white;
  if(want==='tmavé')return dark;
  if(want==='hnedé')return brown??=new white.constructor();
  return chosen;
}
export function frames69(root,geo,mats){
  const pool=brown;
  brown=null;
  if(!pool?.transforms.length)return null;
  // A stand-in material of a test or an exporter has no clone; it serves as it is.
  let mat=mats.winFrameDark;
  if(mat?.clone){
    mat=mats.winFrameBrown69?.color?mats.winFrameBrown69:(mats.winFrameBrown69=Object.assign(mat.clone(),{name:'winFrameBrown69'}));
    mat.color.set(0x6e4a30);
  }
  const mesh=pool.buildMesh(geo,mat,false,true);
  if(mesh)root.add(mesh);
  return mesh;
}

// Every face goes by the colour it had: the main paint and its steps take
// `c`, the second paint of the building (bands, fields) and its steps `c2`;
// `also` lists the paints of side and yard walls that take `c` as well.
// Steps, door slabs and pavings are drawn with the plaster but are concrete:
// flat faces and the fixed greys of these parts are not paint.
const CONCRETE=[[.212,.209,.188],[.445,.429,.381],[.342,.332,.301],[.672,.644,.578]];
const concrete=c=>CONCRETE.some(g=>g.every((v,i)=>Math.abs(v-c[i])<.0015));
function repaint(col,nrm,from,to,q){
  const paints=[[q.was,tint69(q.c)]];
  if(q.c2)paints.push([q.was2,tint69(q.c2)]);
  for(const was of q.also??[])paints.push([was,paints[0][1]]);
  for(let i=from;i<to;i+=3){
    const c=[col[i],col[i+1],col[i+2]];
    if(Math.abs(nrm?.[i+1]??0)>.85||concrete(c))continue;
    const hit=paints.find(([was])=>family69(c,was));
    if(!hit)continue;
    const s=step69(lum(c),lum(hit[0]));
    col[i]=hit[1][0]*s;col[i+1]=hit[1][1]*s;col[i+2]=hit[1][2]*s;
  }
}

// The plinth of a building in its own colour: its faces leave the shared
// stone bucket (they shrink to nothing there) for one coloured bucket.
function plinth(builder,from,to,hex){
  const b=builder.buckets.get(PLINTH),{pos,nrm,uv}=b;
  const rgb=linear69(hex).map((v,i)=>Math.min(1.6,v/STONE[i]));
  for(let i=from;i<to;i+=9){
    const p=k=>[pos[i+k*3],pos[i+k*3+1],pos[i+k*3+2]],t=k=>[uv[(i/3+k)*2],uv[(i/3+k)*2+1]];
    builder.addTri(PLINTH69,p(0),p(1),p(2),t(0),t(1),t(2),[nrm[i],nrm[i+1],nrm[i+2]],rgb);
    for(let k=3;k<9;k++)pos[i+k]=pos[i+k%3];
  }
}

// Garages of a row painted by one reading of the whole row (garages78.js).
export const settled69=new Set();
export function paint69(builder,mats,d=data()){
  const list=marks;
  marks=[];
  if(!builder.buckets?.get)return 0;
  const rec=globalThis.__rec69;
  let n=0;
  list.forEach(([id,from,all],k)=>{
    const next=list[k+1];
    const to=j=>next?next[1][j]:builder.buckets.get(MARKED[j])?.pos.length??0;
    if(rec){
      const bucket=builder.buckets.get(KEYS[0]);
      if(bucket&&to(0)>from[0])record(rec.rec??={},bucket,id,from[0],to(0));
      if(all)for(const [key,b] of builder.buckets){
        const at=m=>m.find(q=>q[0]===key)?.[1]??0,a=at(all),e=next?at(next[2]):b.pos.length;
        const sum=e>a?area(b.pos,b.nrm,a,e):0;
        if(sum>0)((rec.mats??={})[id]??={})[key]=(rec.mats[id][key]??0)+sum;
      }
    }
    const q=settled69.has(id)?null:d.walls?.[id];
    if(q)KEYS.forEach((key,j)=>{
      const {col,nrm}=builder.buckets.get(key)??{};
      if(!col||to(j)<=from[j])return;
      repaint(col,nrm,from[j],to(j),q);
    });
    if(rec&&q&&to(0)>from[0])record(rec.after??={},builder.buckets.get(KEYS[0]),id,from[0],to(0));
    if(q)n++;
    const base=d.plinth?.[id];
    if(base&&to(2)>from[2])plinth(builder,from[2],to(2),base);
    if(to(3)>from[3]||to(4)>from[4])finish80(builder,[from[0],to(0)],[from[3],to(3)],[from[4],to(4)],base);
  });
  materials80(mats);
  if(mats&&builder.buckets.get(PLINTH69)&&!mats[PLINTH69]){
    mats[PLINTH69]=mats[PLINTH].clone();
    mats[PLINTH69].color.set(0xffffff);
    mats[PLINTH69].vertexColors=true;
  }
  return n;
}

// Area of the upright faces of a range of a bucket.
function area(pos,nrm,from,to){
  let sum=0;
  for(let i=from;i<to;i+=9){
    if(Math.abs(nrm[i+1])>=.3)continue;
    const u=[pos[i+3]-pos[i],pos[i+4]-pos[i+1],pos[i+5]-pos[i+2]],v=[pos[i+6]-pos[i],pos[i+7]-pos[i+1],pos[i+8]-pos[i+2]];
    sum+=Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])/2;
  }
  return sum;
}

// For scripts/farby69: the colours of the plaster of each building by area.
function record(rec,bucket,id,from,to){
  const {pos,nrm,col}=bucket,m=rec[id]??={};
  for(let i=from;i<to;i+=9){
    const a=[pos[i],pos[i+1],pos[i+2]],b=[pos[i+3],pos[i+4],pos[i+5]],c=[pos[i+6],pos[i+7],pos[i+8]];
    const u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],v=[c[0]-a[0],c[1]-a[1],c[2]-a[2]];
    const area=Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])/2;
    const key=[col[i],col[i+1],col[i+2]].map(x=>x.toFixed(3)).join(',');
    const e=m[key]??=[0,0];
    e[Math.abs(nrm[i+1])<.3?0:1]+=area;
  }
}
