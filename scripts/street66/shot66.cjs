// node scripts/street66/shot66.cjs URL VIEWS.json
// Renders the game from the cameras of the street views (v66), written by pair.py.
// URL = the running game, e.g. http://127.0.0.1:5173/ (npm run dev). Needs playwright.
// VIEWS = [{key, cam:[x,y,z], above, yaw, pitch, hfov, vfov, size:[W,H], out}]:
// a level pinhole camera at cam (x east, y up, z south), yaw from north over east.
// Y=abs (default) uses the height y of the camera as it is, Y=above puts it
// `above` metres over the terrain of the game when the page exposes it (window.__P.dem).
// The inspection camera of the game is 54 degrees upright. With window.__P.camera
// the field of the view is set exactly; without it the picture stays 54 degrees
// and VIEWS.json.info.json says so, pair.py then cuts the middle out of it.
const {chromium}=require('playwright'),fs=require('fs');
const url=new URL(process.argv[2]),file=process.argv[3],V=JSON.parse(fs.readFileSync(file));
url.searchParams.set('pohlad',url.searchParams.get('pohlad')||'radnica');
url.searchParams.set('cas',url.searchParams.get('cas')||'den');
const mode=process.env.Y||'abs';
(async()=>{
  const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
  const [W,H]=V[0]?.size||[1280,800];
  const p=await b.newPage({viewport:{width:W,height:H}});
  p.on('pageerror',e=>console.log('PAGE ERROR',e.message));
  await p.goto(url.href);
  await p.waitForFunction(()=>window.__snap,null,{timeout:150000});
  await p.waitForTimeout(2500);
  const info={};
  for(const v of V){
    const [x,y,z]=v.cam;
    // Photographed walls and trees are loaded around the camera.
    await p.evaluate(([x,z])=>{const P=window.__P;if(!P)return;P.scene.getObjectByName('PhotoWalls')?.userData.update(x,z);P.scene.traverse(q=>q.userData.update&&q.name==='AerialTrees'&&q.userData.update(x,z,99));},[x,z]);
    await p.waitForTimeout(200);
    const r=await p.evaluate(([x,y,z,above,yaw,pitch,vfov,mode])=>{
      const P=window.__P,a=yaw*Math.PI/180,e=pitch*Math.PI/180;
      const f=[Math.sin(a)*Math.cos(e),Math.sin(e),-Math.cos(a)*Math.cos(e)];
      const ground=P?.dem?P.dem.heightAt(x,z):null;
      const cy=mode==='above'&&ground!==null&&above!==null?ground+above:y;
      let used=54,old=null;
      if(P?.camera){old=P.camera.fov;P.camera.fov=vfov;P.camera.updateProjectionMatrix();used=vfov;}
      const png=window.__snap(x,cy,z,x+30*f[0],cy+30*f[1],z+30*f[2]);
      const at=P?.camera?P.camera.position.toArray():null;
      if(old!==null){P.camera.fov=old;P.camera.updateProjectionMatrix();}
      return {png,ground,y:cy,vfov:used,at};
    },[x,y,z,v.above??null,v.yaw,v.pitch,v.vfov,mode]);
    fs.writeFileSync(v.out,Buffer.from(r.png.split(',')[1],'base64'));
    info[v.key]={ground:r.ground,y:r.y,vfov:r.vfov,at:r.at};
  }
  fs.writeFileSync(file+'.info.json',JSON.stringify(info));
  await b.close();
  console.log('done',V.length);
})();
