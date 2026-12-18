// Non-destructive comparison of flagged SRF1 roof cells with the antenna
// triangles actually emitted by the game. Run after the regular city audit.
// node scripts/estate_high_returns59.mjs > /tmp/antenna-evidence.json
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {Triangle,Vector3} from 'three';
import {DemField} from '../src/engine/dem.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {fitFronts} from '../src/engine/photoGeometry.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
const file=p=>readFileSync(new URL('../public/'+p,import.meta.url));
const read=p=>JSON.parse(file('data/'+p+'.json'));
const models=read('rs-buildings-3d'),atlas=read('rs-scan-facades');
const dem=new DemField(read('rimavska-sobota-dem'));
addOutbuildings(models,read('rimavska-sobota-osm').buildings,dem);
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
const scan=fitFronts(models,atlas,()=>{});
const mats=new Proxy({},{get:(_,name)=>({name})});
const grid={addPolygon(){},addOrientedBox(){},addCeiling(){}};
const [bx,bz]=read('rs-wall-alignment').registration.bias;
const index=JSON.parse(file('scan-tiles/index.json'));
function geometry(b){
  let active;
  const items=[];
  function tri(p,q,r){
    if(active)active.push(new Triangle(...[p,q,r].map(v=>new Vector3(...v))));
  }
  buildLoD3Buildings([{...b,s:null}],dem,mats,{
    antennaPass(flag){active=flag?[]:null;if(flag)items.push(active);},
    addQuad(k,p,q,r,s){tri(p,q,r);tri(p,r,s);},
    addTri(k,p,q,r){tri(p,q,r);},
    addPanel(k,v,uv,indices){for(let j=0;j<indices.length;j+=3)tri(...indices.slice(j,j+3).map(i=>v[i]));}
  },grid,scan);
  return items.filter(t=>t.length);
}
function inside(x,z,p){
  let ok=false;
  for(let i=0;i<p.length;i++){
    const [a,c]=p[i],[d,e]=p[(i+1)%p.length],u=d-a,v=e-c;
    const t=Math.max(0,Math.min(1,((x-a)*u+(z-c)*v)/(u*u+v*v||1)));
    if((a+u*t-x)**2+(c+v*t-z)**2<=.36)return false;
    if((c>z)!==(e>z)&&x<a+u*(z-c)/v)ok=!ok;
  }
  return ok;
}
function collect(b){
  const cells=new Map();
  const top=b.baseY+b.structureTop;
  const x=b.p.map(p=>p[0]),z=b.p.map(p=>p[1]),s=index.tileSize/2+1;
  const l=Math.min(...x),r=Math.max(...x),m=Math.min(...z),t=Math.max(...z);
  // Only for the reviewed footprints here. Never fill a courtyard.
  assert.equal(b.ho.length,0);
  for(const tile of index.tiles){
    if(tile.cx+s-bx<l||tile.cx-s-bx>r||tile.cz+s-bz<m||tile.cz-s-bz>t)continue;
    const data=gunzipSync(file('scan-tiles/'+tile.file));
    assert.equal(data.toString('ascii',0,4),'SRF1');
    const n=data.readUInt32LE(4);
    assert.equal(n,tile.n);
    const [X,Y,Z]=[bx,0,bz].map((bias,j)=>{
      const origin=data.readFloatLE(8+j*4)-bias,f=data.readFloatLE(20+j*4)/65535;
      let val=0;
      return k=>{
        val=(val+data.readUInt16LE(36+2*(j*n+k)))&65535;
        return origin+val*f;
      };
    });
    for(let i=0;i<n;i++){
      const a=X(i),y=Y(i),c=Z(i);
      if(a<l||a>r||c<m||c>t||y<=top+1.5||y>top+5)continue;
      const j=36+6*n+i;
      if(data[j+n]>1.08*data[j]&&data[j+n]>1.10*data[j+2*n])continue;
      if(!inside(a,c,b.p)||y<=dem.heightAt(a,c)+.48)continue;
      const key=Math.floor(a)+','+Math.floor(c);
      if(!cells.has(key))cells.set(key,[]);
      cells.get(key).push(new Vector3(a,y,c));
    }
  }
  const eligible=[...cells].filter(([,v])=>v.length>=2);
  assert.equal(eligible.length,b.highCells,'Re-run the regular SRF1 audit first for '+b.id);
  return eligible;
}
// The 0.60 m distance is descriptive only. No finding is cleared. A cell
// counts here if two or more samples lie near a modelled aerial surface.
const rows=read('rs-city-audit').buildings;
const report={};
for(const id of [854,2361,2380,2381,3324,3333,4045,4347,4605,4707,4711,4885]){
  const b=rows.find(v=>v.id===id);
  if(!b.structureTop||b.highCells<5)continue;
  const items=geometry(models.find(v=>v.i===id)),target=new Vector3();
  assert.ok(items.length,id);
  const hits=items.map(()=>0),details=[];
  for(const [key,pts] of collect(b)){
    let close=0;
    for(const p of pts){
      let best=Infinity,choice=-1;
      items.forEach((triangles,i)=>{
        for(const t of triangles){
          const q=t.closestPointToPoint(p,target).distanceTo(p);
          if(q<best){best=q;choice=i;}
        }
      });
      if(best<=.60){close++;hits[choice]++;}
    }
    details.push({key,samples:pts.length,close});
  }
  report[id]={highCells:b.highCells,nearCells:details.filter(x=>x.close>=2).length,
    structuralTop:b.structureTop,top:b.top,
    elements:items.map((triangles,i)=>{
      const pts=triangles.flatMap(t=>[t.a,t.b,t.c]);
      const mid=k=>Number(((Math.max(...pts.map(p=>p[k]))+Math.min(...pts.map(p=>p[k])))/2).toFixed(2));
      return {x:mid('x'),z:mid('z'),top:Number((Math.max(...pts.map(p=>p.y))-b.baseY).toFixed(2)),samples:hits[i]};
    }),details};
}
process.stdout.write(JSON.stringify(report,null,2)+'\n');
