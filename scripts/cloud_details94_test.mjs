import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MeshStandardMaterial} from 'three';
import {cloudDetails94} from '../src/engine/cloudDetails94.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {DemField} from '../src/engine/dem.js';

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),atlas=read('rs-scan-facades'),dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({},{get:(cache,key)=>cache[key]??=new MeshStandardMaterial({name:key})});
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
const result={};
for(const [id,count] of [[13,1],[1199,3],[1414,4]]){
  const b=models.find(q=>q.i===id),ground=b.yg+.14;
  const stale=structuredClone(b);
  stale.p[1][1]+=.14;
  assert.equal(cloudDetails94(stale,null,ground+b.h),false);
  assert.equal(cloudDetails94({...b,h:b.h+.33},null,ground+b.h),false);
  const collect=delta=>{
    const panels=[],caps=[],stems=[],mast=[],soffit=[],rings=[],roof=[];
    const expected={addQuad(k,a,c,d,e){panels.push([a,c,d,e]);}};
    assert.ok(cloudDetails94(b,expected,ground+b.h+delta));
    let active=false;
    buildLoD3Buildings([{...b,yg:b.yg+delta}],dem,mats,{
      addPanel(key,p){assert.ok(p.flat().every(Number.isFinite));},
      addQuad(k,a,c,d,e,u,v,w,f,n,rgb){
        const p=[a,c,d,e];
        assert.ok(p.flat().every(Number.isFinite));
        const ix=panels.findIndex(t=>p.every((q,i)=>q.every((r,j)=>Math.abs(r-t[i][j])<1e-6)));
        if(ix<0)return;
        panels.splice(ix,1);
        if(active)mast.push(p);
        else if(k==='anthraciteMetal'&&n[1]>.99)caps.push(p);
        else if(k==='plasterClean'&&n[1]<-.99){
          if(rgb[1]===.010)soffit.push(p);
          else if(rgb[0]===.36)stems.push(p);
        }
      },
      antennaPass(flag){active=flag;},
      addTri(k,a,c,d){if(/^(rs_)?roof/.test(k))roof.push([a,c,d]);},
    },{addPolygon(p){rings.push(p);},addOrientedBox(){}},atlas);
    assert.deepEqual(panels,[],'fittings not rendered');
    assert.equal(active,false);
    assert.equal(stems.length,count);
    assert.equal(caps.length,count);
    assert.equal(mast.length,id===1199?6:0);
    assert.equal(soffit.length,id===1414?1:0);
    assert.equal(roof.length,b.cloudRoof90.t.length);
    assert.deepEqual(rings,[b.p]);
    return {caps,stems,mast,soffit,roof,ground:ground+delta,p:b.p};
  };
  const old=collect(0),higher=collect(.32);
  old.caps.forEach((p,j)=>assert.ok(Math.abs(higher.caps[j][0][1]-p[0][1]-.32)<1e-6));
  result[id]=old;
}
console.log('Verified eight stacks, one ridge mast, one projecting soffit, roof mesh counts and original collision rings.');
if(process.argv.includes('--report'))console.log(JSON.stringify(result));
