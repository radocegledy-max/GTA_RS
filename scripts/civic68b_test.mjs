import assert from 'node:assert/strict';
import {readFileSync as file} from 'node:fs';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {DemField} from '../src/engine/dem.js';
import {renderSchoolFront} from '../src/engine/schoolFronts.js';

const read=k=>JSON.parse(file(new URL('../public/data/'+k+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),survey=read('rs-scan-facades');
const dem=new DemField(read('rimavska-sobota-dem'));
useMeasuredHeights(models,read('rs-bu'),survey.facades,read('rs-height-estimates'));
for(const key of ['6_1','4503_3','4503_17'])assert.ok(survey.photoKeys.includes(key));

function measured(id,i){
  const b=models.find(q=>q.i===id),[x,z]=b.p[i],[a,c]=b.p[(i+1)%b.p.length];
  const L=Math.hypot(a-x,c-z),dx=(a-x)/L,dz=(c-z)/L,base=b.yg+.14;
  const local=([u,y,v])=>[(u-x)*dx+(v-z)*dz,y-base,(u-x)*dz-(v-z)*dx];
  const quads=[];
  const builder={addPanel(){},addTri(){},addQuad(key,...args){
    const p=args.slice(0,4).map(local);
    if(p.every(q=>Math.abs(q[2]-p[0][2])<.001)){
      const xs=p.map(q=>q[0]),ys=p.map(q=>q[1]);
      quads.push([key,Math.min(...xs),Math.max(...xs),Math.min(...ys),Math.max(...ys),p[0][2]]);
    }
  }};
  assert.ok(renderSchoolFront(b,i,builder,base,dem));
  const check=(key,...expected)=>assert.ok(quads.some(([name,...q])=>
    key===name&&expected.every((v,k)=>Math.abs(v-q[k])<.001)),[id,i,key,...expected]);
  return {check,count:quads.filter(q=>q[0]==='winGlassModern').length};
}
const glass='winGlassModern',frame='trimWhite';
{
  const {check,count}=measured(6,1);
  assert.equal(count,8);
  check(glass,1.845,5.095,3.42,4.03,.65);
  for(const [l,r] of [[.53,5.79],[6.53,11.76],[12.68,17.78]]){
    check(glass,l,r,5.92,8.14,.34);
    if(l>1){
      check(glass,l,r,1.02,4.03,.73);
      for(const f of [.18,.79])check(frame,l,r,1.02+3.01*f,1.08+3.01*f,.677);
    }
    for(const k of [1,2,3]){
      const u=l+k*(r-l)/4;
      check(frame,u-.03,u+.03,5.92,8.14,.308);
      if(l>1)check(frame,u-.03,u+.03,1.02,4.03,.698);
    }
  }
}
{
  const {check,count}=measured(4503,0);
  assert.equal(count,73);
  const end=measured(4503,17);
  for(const [s,t] of [[2.28,4.59],[6.24,8.52],[10.19,12.48]]){
    for(const [a,n] of [[1.94,1],[7.8,10],[41.13,13]])for(let k=0;k<n;k++){
      const u=a+3*k;
      check(glass,u-1.2,u+1.2,s,t,.34);
      check(frame,u-.03,u+.03,s,t,.308);
    }
    end.check(glass,2.1,4.36,s,t,.34);
  }
  const front=measured(4503,3);
  assert.equal(front.count,5);
  for(const u of [2.54,4.87])front.check(glass,u-.5,u+.5,2.51,4.48,.32);
}
console.log('Verified four-light openings on Okružná and both classroom grids on K. Mikszátha.');
