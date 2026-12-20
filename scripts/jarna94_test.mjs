import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MeshStandardMaterial,Ray,Vector3,Box3} from 'three';
import {jarna94} from '../src/engine/jarna94.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {DemField} from '../src/engine/dem.js';

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),atlas=read('rs-scan-facades'),dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new MeshStandardMaterial({name:key})});
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
const report={};

for(const id of [5033,5036]){
  const b=models.find(q=>q.i===id),base=b.yg+.14,before=structuredClone(b);
  const stale=structuredClone(b);
  stale.p[1][1]+=.14;
  for(const copy of [stale,{...b,c:'garage'},{...b,rf:{m:'gable'}},{...b,cloudRoof90:null}])
    jarna94(copy,{addQuad(){assert.fail('stale geometry '+id);}},base+b.h);
  const point=([x,y,z])=>new Vector3(x,y-base,z);
  function collect(offset){
    const boxes=[],antennas=[];
    let active=false;
    jarna94(b,{
      antennaPass(flag){active=flag;},
      addQuad(k,a,c,d,e){
        if(!boxes.length||boxes.at(-1).length===6){
          boxes.push([]);
          antennas.push(active);
        }
        boxes.at(-1).push([a,c,d,e].map(point));
      }
    },base+b.h+offset);
    assert.ok(!active);
    assert.equal(boxes.length,id===5033?8:5);
    assert.equal(antennas.filter(Boolean).length,id===5033?2:1);
    return boxes;
  }
  const boxes=collect(0),upper=collect(.39).flat(2);
  assert.ok(boxes.flat(2).every((p,j)=>p.clone().add(new Vector3(0,.39,0)).distanceTo(upper[j])<1e-6));
  const rendered=[],roof=[],rings=[];
  let cheeks=0;
  buildLoD3Buildings([b],dem,mats,{
    addPanel(){},
    addQuad(k,a,c,d,e){rendered.push([a,c,d,e].map(point));},
    addTri(k,a,c,d){
      if(/^(rs_)?roof/.test(k))roof.push([a,c,d].map(point));
      if(k==='roofFlatWhite')cheeks++;
    }
  },{addPolygon(q){rings.push(q);},addOrientedBox(){}},atlas);
  assert.deepEqual(b,before);
  assert.deepEqual(rings,[b.p]);
  assert.equal(cheeks,id===5033?0:3);
  assert.equal(roof.length,b.cloudRoof90.t.length);
  const bounds=boxes.map(box=>new Box3().setFromPoints(box.flat()));
  for(const [j,box] of boxes.entries()){
    for(const q of box)
      assert.ok(rendered.some(h=>h.every((p,k)=>p.distanceTo(q[k])<.00001)),[id,j]);
    if(j===0||j===2||j===(id===5033?5:4)){
      for(const p of box[5]){
        const ray=new Ray(new Vector3(p.x,15,p.z),new Vector3(0,-1,0));
        const hits=roof.map(t=>ray.intersectTriangle(...t,true,new Vector3())).filter(Boolean);
        assert.ok(hits.some(hit=>hit.y>p.y&&hit.y<bounds[j].max.y),[id,j,p.y,...hits]);
      }
    }else{
      assert.ok(bounds.slice(0,j).some(prev=>prev.intersectsBox(bounds[j])),[id,j]);
    }
  }
  report[id]={roof:roof.map(t=>t.map(p=>p.toArray())),boxes:boxes.map(box=>box.flat().map(p=>p.toArray()))};
}
console.log('Jarná 4 and 9: roof contacts, four chimney bodies, two aerials and raised street end.');
if(process.argv.includes('--report'))console.log(JSON.stringify(report));
