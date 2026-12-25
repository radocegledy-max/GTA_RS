// node grid.mjs STEP out.f32  — model terrain (dem.heightAt after all patches) on a grid
import {readFileSync,writeFileSync} from 'node:fs';
const R='/tmp/claude-0/s/895844480482/scratchpad/ag/teren/';
const {DemField}=await import(R+'src/engine/dem.js');
const {useAerialGround}=await import(R+'src/engine/aerialGround.js');
const {addOutbuildings}=await import(R+'src/engine/outbuildings.js');
const read=n=>JSON.parse(readFileSync(R+`public/data/${n}.json`));
export const osm=read('rimavska-sobota-osm'),dem=new DemField(read('rimavska-sobota-dem')),models=read('rs-buildings-3d');
try{addOutbuildings(models,osm.buildings,dem);}catch(e){console.error('outb',e.message)}
try{const w=await import(R+'src/engine/westWorks.js');}catch(e){}
console.error('patches',!!dem.narcisovaGround,!!dem.westWorksGround,!!dem.kosickaPumpGround,useAerialGround(dem,models));
if(process.argv[1].endsWith('grid.mjs')&&process.argv[2]){
const st=+process.argv[2],X0=-1900,X1=1700,Z0=-1700,Z1=1500,nx=Math.round((X1-X0)/st)+1,nz=Math.round((Z1-Z0)/st)+1;
const a=new Float32Array(nx*nz);
for(let j=0;j<nz;j++)for(let i=0;i<nx;i++)a[j*nx+i]=dem.heightAt(X0+i*st,Z0+j*st);
writeFileSync(process.argv[3],Buffer.from(a.buffer));console.log(nx,nz);
writeFileSync(process.argv[3]+'.yg.json',JSON.stringify(models.map(b=>({i:b.i,yg:b.yg,y0:b.y0,gs:b.groundShift}))));
}
