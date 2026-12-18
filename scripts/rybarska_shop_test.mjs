// node --test scripts/rybarska_shop_test.mjs
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {Vector3,MeshStandardMaterial} from 'three';
import {DemField} from '../src/engine/dem.js';
import {SpatialCollisionGrid} from '../src/engine/city.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {prepareRybarskaShop,rybarskaShopOutline,addShopForecourt,isShopForecourt} from '../src/engine/rybarskaShop.js';
import {VEHICLE_SPECS} from '../src/engine/vehicles.js';
import {vehicleHull,canOccupy,driveStep} from '../src/engine/drivingCollision.js';

const read=file=>JSON.parse(readFileSync(new URL('../public/data/'+file+'.json',import.meta.url)));
const dem=new DemField(read('rimavska-sobota-dem'));
const models=read('rs-buildings-3d').filter(b=>[915,916,917,918,4055].includes(b.i));
const before=structuredClone(models);
prepareRybarskaShop(models);
const b=models.find(m=>m.i===917);
const close=(x,y,tol=1e-6)=>assert.ok(Math.abs(x-y)<tol,x+' vs '+y);
const origin=before.find(m=>m.i===917).p[2];
const len=Math.hypot(14.4,14.5),dx=14.4/len,dz=14.5/len;
const xy=(u,v)=>[origin[0]+u*dx+v*dz,origin[1]+u*dz-v*dx];
const alongSide=([x,,z])=>(x-origin[0])*dz-(z-origin[1])*dx;

test('Rybárska 666 keeps its datum and neighbours and replaces only the former industrial block',()=>{
  const once=structuredClone(models);
  prepareRybarskaShop(models);
  assert.deepEqual(models,once);
  for(const [i,m] of models.entries()){
    if(m.i!==917)assert.deepEqual(m,before[i]);
    else for(const key of ['i','yg','y0','zbgis'])assert.deepEqual(m[key],before[i][key]);
  }
  assert.equal(b.c,'retail');
  assert.equal(b.use,'trade');
  assert.equal(b.calibrated,true);
  assert.equal(b.h,4.39);
  assert.equal(b.rf.m,'flat');
  assert.equal(b.shopParts.length,3);
  assert.equal(b.estimate,undefined);
});

function render(){
  const grid=new SpatialCollisionGrid(),sides=[[],[]],doors=[];
  const materials=new Proxy({}, {get:(target,key)=>target[key]??=new MeshStandardMaterial({name:key})});
  const faces=new Set();
  let top=-Infinity,triangles=0;
  const forbidden=/garageWall|gateSteel|industrialWall|warehouse/i;
  function verify(key,pts,uv,n,rgb){
    assert.doesNotMatch(key,forbidden);
    const signature=pts.map(p=>p.join(',')).sort().join('|');
    assert.ok(!faces.has(signature),'coplanar duplicate in Blender export: '+key);
    faces.add(signature);
    assert.ok([...pts.flat(),...uv.flat(),...n,...(rgb??[])].every(Number.isFinite),key);
    close(Math.hypot(...n),1);
    for(let i=2;i<pts.length;i++){
      const [a,c,d]=[pts[0],pts[i-1],pts[i]].map(p=>new Vector3(...p));
      const cross=c.sub(a).cross(d.sub(a));
      assert.ok(cross.length()>1e-7,key+' collapsed triangle');
      assert.ok(cross.normalize().dot(new Vector3(...n))>(key==='sidewalk' ? .96 : .999),
        key+' winding '+JSON.stringify(pts));
      triangles++;
    }
    const heights=pts.map(p=>p[1]-b.yg-.14);
    top=Math.max(top,...pts.map(p=>p[1]));
    if(key!=='shopGlass')return;
    const v=pts.map(alongSide),out=n[0]*dx+n[2]*dz;
    // Ignore edges and back faces of the glass boxes. Count only the
    // opening faces visible from outside each photographed elevation.
    const u=(pts[0][0]-origin[0])*dx+(pts[0][2]-origin[1])*dz;
    if((out<-.999&&u<.7 || out>.999&&u>19.72)&&Math.max(...v)-Math.min(...v)>.5&&Math.max(...heights)>3){
      sides[out<0?0:1].push((Math.min(...v)+Math.max(...v))/2);
    }
    if(n[2]*dx-n[0]*dz>.999&&Math.min(...heights)<.5&&Math.max(...heights)>2){
      assert.ok(Math.max(...v)<-1.7,'shop panes must stay in the projecting entry');
      doors.push(pts);
    }
  }
  const group=buildLoD3Buildings([b],dem,materials,{
    addQuad(k,a,b,c,d,u,v,w,q,n,rgb){verify(k,[a,b,c,d],[u,v,w,q],n,rgb);},
    addTri(k,a,b,c,u,v,w,n,rgb){verify(k,[a,b,c],[u,v,w],n,rgb);}
  },grid,null);
  group.traverse(o=>{if(o.isMesh)assert.doesNotMatch(o.material.name,forbidden);});
  return {grid,sides,doors,top,triangles};
}

test('Five-metre parapet, valid faces and distinct openings from atlas 917_1 and 917_3',()=>{
  const {sides,doors,top,triangles}=render();
  close(top-b.y0,5,.01);
  const measured=[[16.975],[7.545,10.23,16.145]];
  for(const [i,row] of sides.entries()){
    row.sort((a,b)=>a-b);
    assert.equal(row.length,measured[i].length);
    row.forEach((v,j)=>close(v,measured[i][j],.05));
  }
  assert.equal(doors.length,4);
  console.log({triangles,parapet:top-b.y0,sideWindows:sides.map(s=>s.length)});
});

test('Entrance, columns and rear rooms are solid while access road 152 stays usable',()=>{
  const {grid}=render();
  for(const p of [b.p,...b.shopParts]){
    const center=[0,1].map(k=>p.reduce((s,q)=>s+q[k],0)/p.length);
    assert.ok(grid.contains(...center),'missing footprint '+center);
  }
  for(const u of [13.79,18.34])assert.ok(grid.contains(...xy(u,-2.4)));
  assert.ok(grid.contains(...xy(16,-1.6)));
  assert.ok(!grid.contains(...xy(16,-2.4)));
  assert.ok(!grid.contains(...xy(10,-1.6)));
  const [a,c]=read('rimavska-sobota-osm').roads[152].p.slice(-2);
  const heading=Math.atan2(c[0]-a[0],c[1]-a[1]);
  const distance=Math.hypot(c[0]-a[0],c[1]-a[1]);
  for(let i=0;i<=80;i++){
    const t=i/80;
    for(const offset of [-2.1,0,2.1])assert.ok(!grid.contains(
      a[0]+(c[0]-a[0])*t+offset*Math.cos(heading),
      a[1]+(c[1]-a[1])*t-offset*Math.sin(heading)),'loading lane obstructed');
  }
  for(const spec of VEHICLE_SPECS){
    const [x,z]=xy(16,-9);
    const reverse={spec,heading:Math.atan2(-dz,dx),pos:{x,z},hull:vehicleHull(spec)};
    assert.equal(driveStep(grid,reverse,-12,0),1,'reverse through vestibule '+spec.id);
    close(alongSide([reverse.pos.x,0,reverse.pos.z])+reverse.hull.l,-1.81,.001);
    const v={spec,heading,pos:{x:a[0],z:a[1]},hull:vehicleHull(spec)};
    assert.ok(canOccupy(grid,...a,heading,v.hull));
    // At the blind end leave room for the front bumper before reversing.
    assert.equal(driveStep(grid,v,distance-.5,0),0,spec.id);
    assert.equal(driveStep(grid,v,.5-distance,0),0,spec.id);
    close(v.pos.x,a[0]);close(v.pos.z,a[1]);
  }
});

test('Map follows the shop, and the pavement leaves the nine perpendicular bays open',()=>{
  const area=p=>Math.abs(p.reduce((a,[x,z],i)=>{
    const [u,v]=p[(i+1)%p.length];
    return a+x*v-z*u;
  },0)/2);
  close(area(rybarskaShopOutline()),[b.p,...b.shopParts].reduce((a,p)=>a+area(p),0));
  const {grid}=render(), parked=[], bays=[];
  addShopForecourt({addQuad(k,a,b,c,d){
    if(k==='roadPlain')bays.push([a,b,c,d]);
    assert.ok([a,b,c,d].flat().every(Number.isFinite));
  }},dem,grid,parked);
  assert.equal(parked.length,2);
  assert.equal(bays.length,9);
  for(const [x,z] of parked)assert.ok(grid.contains(x,z));
  for(let i=0;i<9;i++){
    const u=-.25+2.55*(i+.5), v=-11.18+.035*u;
    assert.ok(isShopForecourt(...xy(u,v+1)));
    assert.ok(!isShopForecourt(...xy(u,v-7)));
    for(const spec of VEHICLE_SPECS){
      const hull=vehicleHull(spec), heading=Math.atan2(-dz,dx);
      assert.equal(canOccupy(grid,...xy(u,v+2.46),heading,hull),i<7,spec.id+' bay '+i);
    }
  }
});
