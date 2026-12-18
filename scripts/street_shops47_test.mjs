import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {renderStreetShops47} from '../src/engine/streetShops47.js';

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),scan=read('rs-scan-facades');
const dem=new DemField(read('rimavska-sobota-dem'));
useMeasuredHeights(models,read('rs-bu'),scan.facades,read('rs-height-estimates'));
assert.equal(renderStreetShops47({i:0},0),false);
const checks=[
  [4929,0,9,14,1.44,[12.11]],
  [4781,2,10,10,.135,[]],
  [4744,2,6,6,2.1,[1.39,3.56]],
  [4933,3,4,5,.135,[2.67]]
];
for(const [id,edge,count,openings,projection,entries] of checks){
  const model=models.find(b=>b.i===id),base=model.yg+.14;
  const [x,z]=model.p[edge],[a,c]=model.p[(edge+1)%model.p.length];
  const L=Math.hypot(a-x,c-z),dx=(a-x)/L,dz=(c-z)/L;
  assert.ok(scan.photoKeys.includes(id+'_'+edge));
  assert.equal(renderStreetShops47(model,edge+1),false);
  assert.equal(renderStreetShops47({...model,f:{[edge]:1}},edge),false);
  const local=([a,b,c])=>[(a-x)*dx+(c-z)*dz,b-base,(c-z)*dx-(a-x)*dz];
  for(const scale of [1,.93,1.07]){
    const b={...model,h:model.h*scale},unchanged=JSON.stringify(b);
    let panes=0,faces=0,depth=-Infinity,top=-Infinity;
    const finite=v=>assert.ok(v.flat(Infinity).filter(x=>x!=null).every(x=>Number.isFinite(x)||typeof x==='boolean'),id);
    const inspect=points=>{
      for(const [u,y,v] of points.map(local)){
        assert.ok(u>=-.001 && u<=L+.001,id+' outside wall '+u);
        top=Math.max(top,y);
        depth=Math.max(depth,v);
      }
    };
    const builder={
      addPanel(key,p,uv,index,n,rgb){
        finite([p,uv,index,n,rgb]);
        inspect(p);
        assert.equal(p.length,4+4*openings);
        assert.equal(uv.length,p.length);
        const doors=[];
        for(let i=4;i<p.length;i+=4){
          const [l,bottom]=local(p[i]),[r,head]=local(p[i+2]),u=(l+r)/2;
          const ground=dem.surfaceAt(x+u*dx,z+u*dz)-base;
          if(bottom<ground){
            assert.ok(Math.abs(bottom-ground)<.03);
            doors.push(+u.toFixed(2));
          }
          assert.ok(head>bottom&&r>l);
        }
        assert.deepEqual(doors,entries);
      },
      addQuad(k,...v){
        finite(v);inspect(v.slice(0,4));faces++;
        if(k==='sashPane'){
          assert.ok(v.slice(0,4).every(p=>local(p)[2]<-.09));
          panes++;
        }
      }
    };
    assert.equal(renderStreetShops47(b,edge,builder,base,dem),true);
    assert.equal(JSON.stringify(b),unchanged);
    assert.equal(count,panes);
    assert.ok(Math.abs(depth-projection)<.001);
    assert.ok(Math.abs(top-b.h)<.001);
    if(scale===1)console.log({id,edge,openings,panes,faces,entries,projection});
  }
}
