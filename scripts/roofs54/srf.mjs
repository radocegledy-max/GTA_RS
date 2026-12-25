// node srf.mjs ROOT ID  — terrestrial scan points near each wall: counts and mean colour per height band
import {readFileSync,existsSync} from 'node:fs';import {gunzipSync} from 'node:zlib';
const R=process.argv[2],id=+process.argv[3];
const read=p=>JSON.parse(readFileSync(R+'/public/data/'+p+'.json'));
const b=read('rs-buildings-3d').find(b=>b.i===id);
const [bx,bz]=read('rs-wall-alignment').registration.bias;
const {DemField}=await import(R+'/src/engine/dem.js');const dem=new DemField(read('rimavska-sobota-dem'));
const yg=+process.argv[4];
const P=b.p,xs=P.map(p=>p[0]),zs=P.map(p=>p[1]);const pts=[];
for(let a=Math.floor((Math.min(...xs)-5)/80);a<=Math.floor((Math.max(...xs)+5)/80);a++)for(let d=Math.floor((Math.min(...zs)-5)/80);d<=Math.floor((Math.max(...zs)+5)/80);d++){
  const f=R+'/public/scan-tiles/t_'+a+'_'+d+'.srf.gz';if(!existsSync(f))continue;
  const data=gunzipSync(readFileSync(f)),size=data.readUInt32LE(4);
  const dec=[0,1,2].map(j=>{const o=data.readFloatLE(8+j*4),s=data.readFloatLE(20+j*4)/65535;let v=0;return k=>{v=(v+data.readUInt16LE(36+2*(j*size+k)))&65535;return o+v*s}});
  const rgb=36+6*size;
  for(let k=0;k<size;k++){const x=dec[0](k)-bx,y=dec[1](k),z=dec[2](k)-bz;
    if(x>Math.min(...xs)-5&&x<Math.max(...xs)+5&&z>Math.min(...zs)-5&&z<Math.max(...zs)+5)pts.push([x,y-yg,z,data[rgb+k],data[rgb+k+size],data[rgb+k+2*size]]);}
}
console.log('points',pts.length,'max h',pts.reduce((m,p)=>Math.max(m,p[1]),-99).toFixed(1));
for(let i=0;i<P.length;i++){
  const [x,z]=P[i],[x1,z1]=P[(i+1)%P.length],L=Math.hypot(x1-x,z1-z),tx=(x1-x)/L,tz=(z1-z)/L;
  const rows=[];
  for(let h=0;h<18;h+=1){
    const s=pts.filter(p=>{const u=(p[0]-x)*tx+(p[2]-z)*tz,v=(p[2]-z)*tx-(p[0]-x)*tz;return u>0&&u<L&&Math.abs(v)<1.5&&p[1]>=h&&p[1]<h+1});
    if(s.length<5)continue;
    const m=j=>Math.round(s.reduce((t,p)=>t+p[j],0)/s.length);
    const v=s.map(p=>(p[2]-z)*tx-(p[0]-x)*tz).sort((a,b)=>a-b)[s.length>>1];
    rows.push(h+':n'+s.length+' rgb('+m(3)+','+m(4)+','+m(5)+') d'+v.toFixed(2));
  }
  console.log('edge',i,'L',L.toFixed(1),rows.join(' | '));
}
