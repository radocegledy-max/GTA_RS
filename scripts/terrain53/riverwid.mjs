// Samples for the bank slope width: node riverwid.mjs ROOT > riverwid.json
import {readFileSync} from 'node:fs';
const R=process.argv[2].replace(/\/?$/,'/');
const {DemField}=await import(R+'src/engine/dem.js');const {useAerialGround}=await import(R+'src/engine/aerialGround.js');const {rimavaWaterDepth}=await import(R+'src/engine/rimavaRiver.js');
const read=n=>JSON.parse(readFileSync(R+`public/data/${n}.json`));
const osm=read('rimavska-sobota-osm'),dem=new DemField(read('rimavska-sobota-dem'));useAerialGround(dem,[]);
const src=readFileSync(R+'src/engine/rimavaRiver.js','utf8'),banks=eval(src.slice(src.indexOf('const banks=')+12,src.indexOf('];',src.indexOf('const banks='))+1));
const p=osm.waterways.find(w=>w.t==='river'&&w.n==='Rimava').p,d=[0];
for(let i=1;i<p.length;i++)d.push(d[i-1]+Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]));
const pos=s=>{let i=1;while(i<p.length-1&&d[i]<s)i++;const t=(s-d[i-1])/(d[i]-d[i-1]);return [p[i-1][0]+t*(p[i][0]-p[i-1][0]),p[i-1][1]+t*(p[i][1]-p[i-1][1])]};
const out=[];let k=1;
for(let n=0;n<516;n++){const s=2200+12.5*n,[x,z]=pos(s),[a,b]=pos(s-10),[c,e]=pos(s+10),l=Math.hypot(c-a,e-b),nx=(b-e)/l,nz=(c-a)/l;
 while(k<banks.length-1&&banks[k][0]<s)k++;const [f,l0,r0]=banks[k-1],[to,l1,r1]=banks[k],t=Math.max(0,Math.min(1,(s-f)/(to-f)));
 const lo=l0+(l1-l0)*t,hi=r0+(r1-r0)*t,wd=rimavaWaterDepth(s),side=[];
 for(const [edge,sg] of [[lo,-1],[hi,1]]){const row=[];for(let m=0;m<=13;m+=.5){const u=edge+sg*m,px=x+nx*u,pz=z+nz*u;row.push([px,pz,dem.heightAt(px,pz)]);}side.push(row);}
 out.push({s,wd,water:dem.heightAt(x,z)-wd,side});}
console.log(JSON.stringify(out));
