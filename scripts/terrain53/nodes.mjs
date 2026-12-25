const L=console.error;console.error=()=>{};const {dem,osm}=await import('./grid.mjs');import {writeFileSync} from 'node:fs';
const {aerialDelta}=await import('/tmp/claude-0/s/895844480482/scratchpad/ag/teren/src/engine/aerialGround.js');
const nx=336*4+1,nz=268*4+1,a=new Float32Array(nx*nz),b=new Float32Array(nx*nz),S=15.75/4;
for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const x=-3276+i*S,z=-2016+j*S;a[j*nx+i]=dem.heightAt(x,z);b[j*nx+i]=aerialDelta(x,z);}
writeFileSync(process.argv[2]||'nodes.f32',Buffer.from(a.buffer));writeFileSync((process.argv[2]||'nodes.f32')+'.aer',Buffer.from(b.buffer));
const t={};for(const w of osm.waterways)t[w.t+'|'+(w.n||'')]=(t[w.t+'|'+(w.n||'')]||0)+1;L(JSON.stringify(t));
