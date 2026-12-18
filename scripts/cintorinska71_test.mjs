import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MeshStandardMaterial} from 'three';
import {cintorinskaEntry71,houseAerials71} from "../src/engine/cintorinska71.js";
import {Matrix4} from "three";
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {DemField} from '../src/engine/dem.js';
const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),atlas=read('rs-scan-facades'),dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new MeshStandardMaterial({name:key})});
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
for(const [id,i,h,tip,arms] of [[1532,5,9.05,11.94,46],[5473,7,8.44,9.39,18]]){
  const b=models.find(q=>q.i===id),base=b.yg+.14;
  const [x,z]=b.p[i],[u,v]=b.p[(i+1)%b.p.length],L=Math.hypot(u-x,v-z),tx=(u-x)/L,tz=(v-z)/L;
  const local=([X,Y,Z])=>[(X-x)*tx+(Z-z)*tz,(Z-z)*tx-(X-x)*tz,Y-base];
  const rings=[],rails=[],mast=[],boxes=[],heights=[];
  let on=false,runs=0;
  const collect=(k,points)=>{
    const ps=points.map(local);assert.ok(ps.flat().every(Number.isFinite));
    if(on){assert.equal(k,'anthraciteMetal');mast.push(ps);}
    else{heights.push(...ps.map(q=>q[2]));if(k==='plasterClean')rails.push(ps);}
  };
  const root=buildLoD3Buildings([b],dem,mats,{
    antennaPass(flag){assert.notEqual(on,flag);on=flag;if(flag)runs++;},
    addPanel(k,verts){collect(k,verts);},
    addQuad(k,a,c,d,e){collect(k,[a,c,d,e]);},
    addTri(k,a,c,d){collect(k,[a,c,d]);}
  },{addPolygon(q){rings.push(q);},addOrientedBox(...a){boxes.push(a);}});
  assert.deepEqual(rings,[b.p]);assert.equal(on,false);assert.equal(runs,1);
  assert.equal(mast.length,arms,id);
  const close=(a,b)=>Math.abs(a-b)<.0001;
  assert.ok(close(Math.max(...mast.flat().map(q=>q[2])),tip),id);
  assert.ok(close(Math.max(...heights),h),id);
  const edited={...b,p:b.p.map(([x,z])=>[x-.02,z])};
  houseAerials71(edited,{antennaPass:()=>assert.fail('stale footprint')},base);
  if(id===1532){assert.equal(boxes.length,0);continue;}
  assert.equal(cintorinskaEntry71(edited,7,9.47),null);
  assert.equal(cintorinskaEntry71(b,7,9.45),null);
  assert.equal(boxes.length,1);
  const [X,Z,w,d,angle]=boxes[0],[s,z0]=local([X,0,Z]);
  assert.ok(close(s,9.43)&&close(z0,1.35)&&close(w,1.244)&&close(d,1.36)&&close(angle,Math.atan2(-tz,tx)));
  for(const height of [.11,.27,.43,.59,.75,.91])
    assert.ok(rails.some(q=>q.length===4&&q.every(([x,d,y])=>x>8.16&&x<10.71&&close(y,height))),height);
  const door=root.children.find(c=>c.material?.name==='shopDoorArch');
  assert.equal(door.count,1);
  const m=new Matrix4();door.getMatrixAt(0,m);
  const [station,depth,y]=local(m.elements.slice(12,15));
  assert.ok(close(station,9.47)&&close(depth,.055)&&close(y,.91+.02+1.08));
}
console.log('5 steps, landing and collision, 3 rods and 1 crossed aerial');
