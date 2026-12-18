import assert from 'node:assert/strict';
import {readFileSync as file} from 'node:fs';
import {Vector3,Triangle,Ray} from 'three';
import {prepareReviewedRoofs,renderReviewedRoofs} from '../src/engine/reviewedRoofs.js';

const read=name=>JSON.parse(file(new URL('../public/data/'+name+'.json',import.meta.url)));
const b=read('rs-buildings-3d').find(b=>b.i===2198);
const before=structuredClone(b.p);
prepareReviewedRoofs([b]);
const close=(a,b)=>assert.ok(Math.abs(a-b)<.001,a+' vs '+b);
const dx=.757634,dz=-.65268,base=b.yg+.14;
for(const shift of [0,.83]){
  const world=([x,h,z])=>new Vector3((x+450.385)*dx+(z-37.473)*dz,
    h-base-shift,(x+450.385)*dz-(z-37.473)*dx);
  const triangles=[];
  let equipment=false;
  const builder={antennaPass(on){equipment=on;},addQuad(key,...values){
    const p=values.slice(0,4).map(world);
    assert.ok(p.every(v=>v.toArray().every(Number.isFinite)));
    for(const [a,b,c] of [[0,1,2],[0,2,3]])
      triangles.push({key,equipment,t:new Triangle(p[a],p[b],p[c])});
  }};
  renderReviewedRoofs({...b,h:b.h+shift},builder,base);
  assert.deepEqual(b.p,before);
  assert.ok(!equipment);
  const hits=(origin,direction)=>{
    const ray=new Ray(new Vector3(...origin),new Vector3(...direction));
    const hits=[];
    for(const {key,t:{a,b,c},equipment} of triangles){
      const p=ray.intersectTriangle(a,b,c,false,new Vector3());
      if(p)hits.push({key,p,equipment,d:ray.origin.distanceTo(p)});
    }
    return hits.sort((a,b)=>a.d-b.d);
  };
  let panes=0, fins=0;
  for(const cross of [false,true])for(const side of [-1,1]){
    const face=cross?(side<0?-.38:24.63):(side<0?18.45:37.5);
    const start=cross?18.45:-.38, count=cross?16:21;
    const pitch=(cross?19.05:25.01)/count;
    function probe(s,h,key,depth){
      const at=face+side;
      const hit=cross?hits([at,h,s],[-side,0,0])[0]:hits([s,h,at],[0,0,-side])[0];
      assert.equal(hit.key,key);
      close(hit.d,1-depth);
    }
    for(let i=0;i<count;i++){
      const s=start+(i+.5)*pitch;
      if(i){
        probe(s-pitch/2,12.77,'plasterClean',.289);
        fins++;
      }
      probe(s,11.91,'plasterClean',0);
      probe(s,13.85,'plasterClean',0);
      if(i%5===0)probe(s,12.77,'plasterClean',-.092);
      else{
        const depth=cross?(side<0?.32:.157):i<5?(side<0?.44:.51):.17;
        probe(s,12.77,'sashPane',-depth);
        probe(s,12.07,'anthraciteMetal',-.018);
        panes++;
      }
    }
  }
  assert.equal(panes,56);
  assert.equal(fins,70);
  for(const [u,v,top,bottom] of [[12.26,25.46,20.19,18.145],[13.26,31.37,19.87,17.92]]){
    const column=hits([u,23,v],[0,-1,0]);
    close(column[0].p.y,top);
    assert.ok(column[0].equipment);
    close(Math.min(...column.filter(t=>t.equipment).map(t=>t.p.y)),bottom);
  }
  for(const x of [12.26,13.10]){
    const column=hits([x,21,x===13.10?31.37:25.46],[0,-1,0]);
    close(column.find(t=>!t.equipment).p.y,18.17);
    assert.ok(column.some(t=>t.equipment&&t.p.y<18.17));
  }
  console.log('Jánošíkova 1',{shift,panes,fins,devices:2});
}

// The production wall renderer carries the same 15 fins down the
// street wall to the second office band. The lowest band has thin jambs.
const {renderCentreWall48,prepareCentreRoofs48}=await import('../src/engine/centreRoofs48.js');
prepareCentreRoofs48([b]);
const sides=[];
renderCentreWall48(b,0,{
  addPanel(){},addTri(){},addQuad(key,...values){
    const verts=values.slice(0,4).map(([x,h,z])=>new Vector3((x+450.385)*dx+(z-37.473)*dz,
      h-base,(x+450.385)*dz-(z-37.473)*dx));
    for(const [a,b,c] of [[0,1,2],[0,2,3]])
      sides.push({key,t:new Triangle(verts[a],verts[b],verts[c])});
  }
},base,{surfaceAt:()=>base});
function face(v,h,key,depth){
  const ray=new Ray(new Vector3(-2,h,v),new Vector3(1,0,0));
  const candidates=[];
  for(const {key,t:{a,b,c}} of sides){
    const p=ray.intersectTriangle(a,b,c,false,new Vector3());
    if(p)candidates.push({key,x:p.x});
  }
  const first=candidates.sort((a,b)=>a.x-b.x)[0];
  assert.equal(first.key,key);
  close(first.x,depth);
}
for(let j=0;j<16;j++){
  const pitch=19.05/16,v=18.45+j*pitch;
  if(j){
    face(v,9.33,'plasterClean',-.669);
    face(v,6.12,'plasterClean',-.359);
  }
  if(j%5){
    face(v+pitch/2,9.33,'sashPane',-.22);
    face(v+pitch/2,6.12,'sashPane',-.206);
  }else{
    face(v+pitch/2,9.33,'plasterClean',-.27);
    face(v+pitch/2,6.12,'plasterClean',-.27);
  }
}
console.log('Pošta 1 · two lower window bands under 15 continuous fins');
