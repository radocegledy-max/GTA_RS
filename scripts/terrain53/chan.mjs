// channel depth of the Rimava at every fine terrain node
const L=console.error;console.error=()=>{};const {osm}=await import('./grid.mjs');import {writeFileSync} from 'node:fs';
const {createRimavaChannel}=await import(new URL('../../src/engine/rimavaRiver.js',import.meta.url).href).catch(()=>import('/tmp/claude-0/s/895844480482/scratchpad/ag/teren/src/engine/rimavaRiver.js'));
const ch=createRimavaChannel(osm.waterways.find(w=>w.t==='river'&&w.n==='Rimava').p);
const nx=336*4+1,nz=268*4+1,a=new Float32Array(nx*nz),S=15.75/4;
for(let j=0;j<nz;j++)for(let i=0;i<nx;i++)a[j*nx+i]=ch.depthAt(-3276+i*S,-2016+j*S);
writeFileSync('chan.f32',Buffer.from(a.buffer));
