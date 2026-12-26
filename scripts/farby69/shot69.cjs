// node scripts/farby69/shot69.cjs URL VIEWS.json [WALLS.json] [REC.json]
// Renders the game from the cameras of the street views (as shot66.cjs) into
// JPEGs outside the repository. WALLS.json = whole data tried in place of
// src/data/wall-colors69.json; REC.json receives the plaster colours of every
// building as the game drew them, the walls of the page and the sun.
// VIEWS = [{key, cam:[x,y,z], yaw, pitch, vfov, out}], W and H from the environment.
const {chromium}=require('playwright'),fs=require('fs');
const [url,file,wallsFile,recFile]=process.argv.slice(2),V=JSON.parse(fs.readFileSync(file));
const W=+process.env.VW||640,H=+process.env.VH||400;
(async()=>{
  const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
  const p=await b.newPage({viewport:{width:W,height:H}});
  p.on('pageerror',e=>console.log('PAGE ERROR',e.message));
  const walls=wallsFile&&wallsFile!=='-'?JSON.parse(fs.readFileSync(wallsFile)):null;
  await p.addInitScript(([walls,rec])=>{if(walls)globalThis.__data69=walls;if(rec)globalThis.__rec69={};},[walls,!!recFile]);
  const u=new URL(url);u.searchParams.set('pohlad','radnica');u.searchParams.set('cas','den');
  await p.goto(u.href);
  await p.waitForFunction(()=>window.__P&&window.__snap,null,{timeout:200000});
  await p.waitForTimeout(2500);
  if(recFile){
    const r=await p.evaluate(()=>{
      let sun=null;__P.scene.traverse(q=>{if(q.isDirectionalLight&&!sun)sun=q.position.clone().sub(q.target.position).normalize().toArray();});
      const R=globalThis.__rec69;return {rec:R.rec,after:R.after,mats:R.mats,frames:R.frames,gates:R.gates,walls:globalThis.__walls||null,sun};});
    fs.writeFileSync(recFile,JSON.stringify(r));
  }
  let n=0;
  for(const v of V){
    const [x,y,z]=v.cam;
    await p.evaluate(([x,z])=>{const P=window.__P;P.scene.getObjectByName('PhotoWalls')?.userData.update(x,z);P.scene.traverse(q=>q.userData.update&&q.name==='AerialTrees'&&q.userData.update(x,z,99));},[x,z]);
    await p.waitForTimeout(v.wait??200);
    const jpg=await p.evaluate(([x,y,z,yaw,pitch,vfov])=>{
      const P=window.__P,a=yaw*Math.PI/180,e=pitch*Math.PI/180;
      const f=[Math.sin(a)*Math.cos(e),Math.sin(e),-Math.cos(a)*Math.cos(e)];
      const old=P.camera.fov;P.camera.fov=vfov;P.camera.updateProjectionMatrix();
      window.__snap(x,y,z,x+30*f[0],y+30*f[1],z+30*f[2]);
      const out=P.renderer.domElement.toDataURL('image/jpeg',.9);
      P.camera.fov=old;P.camera.updateProjectionMatrix();
      return out;
    },[x,y,z,v.yaw,v.pitch,v.vfov]);
    fs.writeFileSync(v.out,Buffer.from(jpg.split(',')[1],'base64'));
    if(++n%100===0)console.log(n,'/',V.length);
  }
  await b.close();
  console.log('done',V.length);
})();
