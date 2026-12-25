import {readFileSync,writeFileSync} from 'node:fs';
const A=process.argv[2];
const {roofMesh53,roofFixes53}=await import(A+'/src/engine/roofFixes53.js');
const B=JSON.parse(readFileSync(process.argv[3]));const by=new Map(B.map(b=>[b.i,b]));
const area=p=>Math.abs(p.reduce((s,[x,z],i)=>{const [a,c]=p[(i+1)%p.length];return s+x*c-a*z;},0))/2;
const bad=[];
for(const [id,f] of Object.entries(roofFixes53)){if(!f.q||(f.q.length===1&&f.q[0].t==='f'))continue;const b=by.get(+id);const {v,t}=roofMesh53(f.q,b.p);let s=0;
  for(const tri of t){const [p,q,r]=tri.map(k=>v[k]);s+=Math.abs((q[0]-p[0])*(r[1]-p[1])-(r[0]-p[0])*(q[1]-p[1]))/2;}
  const pl=area(b.p);if(Math.abs(s-pl)>=Math.max(.6,.03*pl))bad.push([id,+s.toFixed(1),+pl.toFixed(1),f.q.map(q=>q.t).join('+'),b.p.length]);}
console.log(bad.length,JSON.stringify(bad));writeFileSync(process.argv[4],JSON.stringify(bad.map(b=>b[0])));
