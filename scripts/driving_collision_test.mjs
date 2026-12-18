import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {SpatialCollisionGrid,BucketBuilder} from '../src/engine/city.js';
import * as THREE from 'three';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {vehicleHull,driveStep,armLength,constrainChase,safePlacement,exitSpot,canOccupy} from '../src/engine/drivingCollision.js';
import {addPassage} from '../src/engine/passage.js';
import {VEHICLE_SPECS} from '../src/engine/vehicles.js';
import {advanceVehicle,parkVehicle} from '../src/engine/traction.js';

const specs=[[1.72,4.36],[1.94,4.52],[2,4.86],[1.85,4.68]].map(([width,length])=>({width,length}));
const car=(x,z,heading=0,spec=specs[1])=>({pos:{x,y:0,z},heading,hull:vehicleHull(spec)});
const walls=new SpatialCollisionGrid();
walls.addOrientedBox(0,-5,100,5,0);
const close=(v,e,tol=.001)=>assert.ok(Math.abs(v-e)<=tol,v+' vs '+e);
const read=name=>JSON.parse(readFileSync(new URL('../public/data/'+name+'.json',import.meta.url)));
const models=read('rs-buildings-3d');
const grid=new SpatialCollisionGrid();
for(const b of models){
  if(b.i===4529) addPassage(b,{addQuad(){},addTri(){}},grid);
  else if(b.c!=='canopy') grid.addPolygon(b.p);
}

test('Both bumpers stop at the facade in every car, even crossing thin obstacles at speed',()=>{
  for(const spec of specs){
    const g=new SpatialCollisionGrid();
    g.addOrientedBox(0,-.015,36,.015,0);
    for(const dir of [-1,1]){
      const v=car(0,7,dir===-1?0:Math.PI,spec);
      const impact=driveStep(g,v,dir*22,0);
      close(impact,1);
      close(v.pos.z,v.hull.l);
      for(let i=0;i<200;i++)driveStep(g,v,dir*.15,0);
      close(v.pos.z,v.hull.l);
      driveStep(g,v,-dir*1.6,0);
      close(v.pos.z,v.hull.l+1.6);
    }
  }
  assert.ok(vehicleHull(specs[0],{x:2,z:5}).l>2.5);
});

test('Rotating corners stay outside a wall and tangential translation still works',()=>{
  for(const direction of [-1,1]){
    const v=car(0,1.3,Math.PI/2);
    for(let i=0;i<130;i++){
      driveStep(walls,v,direction*-.24,direction*.047);
      const reach=v.hull.l*Math.abs(Math.cos(v.heading))+v.hull.w*Math.abs(Math.sin(v.heading));
      assert.ok(v.pos.z>=reach-1e-6);
    }
  }
  const v=car(0,1.2,Math.PI/2);
  driveStep(walls,v,-11,0);
  close(v.pos.x,-11);
});

test('All cars can steer away from a parallel wall in either gear without clipping the trailing bumper',()=>{
  for(const angle of [0,.71,Math.PI/2]){
    const sx=Math.sin(angle),sz=Math.cos(angle);
    const point=(u,v)=>[u*sz+v*sx,-u*sx+v*sz];
    for(const side of [-1,1]){
      const g=new SpatialCollisionGrid();
      g.addPolygon([point(0,-30),point(0,30),point(-side*4,30),point(-side*4,-30)]);
      for(const spec of VEHICLE_SPECS)for(const dir of [-1,1])for(const gap of [0,.02]){
        const hull=vehicleHull(spec), [x,z]=point(side*(hull.w+gap),0);
        const v={spec,hull,pos:{x,z},heading:angle};
        parkVehicle(v);
        v.speed=dir*5/3.6;
        const distance=()=>side*(v.pos.x*sz-v.pos.z*sx);
        for(let i=0;i<60;i++){
          advanceVehicle(g,v,dir,side,false,1/60);
          const a=v.heading-angle;
          const reach=hull.w*Math.abs(Math.cos(a))+hull.l*Math.abs(Math.sin(a));
          assert.ok(distance()>=reach-1e-8,'corner through wall');
          assert.ok(canOccupy(g,v.pos.x,v.pos.z,v.heading,hull));
        }
        assert.ok(side*dir*(v.heading-angle)>.28,spec.id+' did not turn, gear '+dir);
        assert.ok(distance()>hull.w+.7,'continued straight along the wall');
      }
    }
  }
});

test('The escape turn never pushes through a second wall or sidesteps a blocked bumper',()=>{
  for(const spec of VEHICLE_SPECS)for(const dir of [-1,1]){
    const g=new SpatialCollisionGrid(),hull=vehicleHull(spec);
    g.addOrientedBox(-1,0,1,25,0);
    g.addOrientedBox(2*hull.w+1.02,0,1,25,0);
    g.addOrientedBox(hull.w,dir*5,6,1,0);
    const v={spec,hull,pos:{x:hull.w,z:0},heading:0};
    parkVehicle(v);
    for(let i=0;i<120;i++){
      advanceVehicle(g,v,dir,1,false,1/60);
      assert.ok(canOccupy(g,v.pos.x,v.pos.z,v.heading,hull));
    }
    assert.equal(v.speed,0);
    // Correcting the steering can free a corner in the narrow gap.
    // At actual bumper contact, neither direction may move the car.
    for(let i=0;i<120;i++){
      advanceVehicle(g,v,dir,-1,false,1/60);
      assert.ok(canOccupy(g,v.pos.x,v.pos.z,v.heading,hull));
    }
    const x=hull.w,z=dir*(4-hull.l);
    parkVehicle(v);v.pos={x,z};v.heading=0;
    for(const steer of [-1,1])for(let i=0;i<120;i++)advanceVehicle(g,v,dir,steer,false,1/60);
    assert.equal(v.speed,0);
    close(v.pos.x,x);close(v.pos.z,z);
  }
});

test('Corner trapping, concave footprints and round landmarks',()=>{
  const g=new SpatialCollisionGrid(3);
  g.addPolygon([[-12,-12],[-12,8],[0,8],[0,0],[8,0],[8,-12]]);
  const v=car(5,5,Math.PI/4);
  for(let i=0;i<15;i++)driveStep(g,v,-2,0);
  const reach=(v.hull.l+v.hull.w)/Math.SQRT2;
  close(v.pos.x,reach);
  close(v.pos.z,reach);
  g.addCircle(4,9,1);
  const c=car(4,16);
  driveStep(g,c,-13,0);
  close(c.pos.z,c.hull.l+10);
  close(armLength(g,{x:4,z:16},{x:4,z:0},.55),5.45);
});

test('A parking exit cannot send the driver through the wall',()=>{
  const v=car(0,1.3,-Math.PI/2);
  const spot=exitSpot(walls,v);
  assert.ok(spot.z>v.pos.z);
  const placed=safePlacement(walls,0,-6,0,v.hull);
  assert.ok(placed && !walls.contains(placed.x,placed.z));
  assert.ok(placed.z>=v.hull.l||placed.z<=-10-v.hull.l);
});

test('Rear, cinematic and pedestrian cameras retract even when the camera end is beyond a thin wall',()=>{
  const g=new SpatialCollisionGrid();
  g.addOrientedBox(0,-.1,100,.1,0);
  for(const [distance,inCar] of [[6.4,true],[9.5,true],[4.5,false],[7.2,false]]){
    const anchor={x:0,z:inCar?2.45:.55,y:0};
    for(let i=-16;i<=16;i++){
      const eye={x:distance*Math.sin(i/10),z:anchor.z-distance*Math.cos(i/10),y:2.5};
      const target={x:0,z:anchor.z+2.5,y:1.15};
      constrainChase(g,anchor,eye,target,distance,inCar,.19,2.4,54);
      assert.ok(eye.z>=.48-1e-6);
    }
  }
  close(armLength(g,{x:0,z:1},{x:5,z:1},.9),5);
});

test('Both bumpers fit during approach, at contact and while pulling away from a wall',()=>{
  for(const distance of [6.4,9.5])for(const aspect of [1.777,.54]){
    const camera=new THREE.PerspectiveCamera(54,aspect,.19,2800);
    const height=distance===6.4 ? 2.55 : 3.8;
    const eye=camera.position.set(0,height,12-distance);
    for(let i=0;i<=480;i++){
      const z=2.59+Math.abs(i-240)*.04;
      const target=new THREE.Vector3(0,1.15,z+2.5);
      eye.lerp(new THREE.Vector3(0,height,z-distance),1-Math.exp(-9/60));
      constrainChase(walls,{x:0,y:0,z},eye,target,distance,true,.19,aspect,54);
      camera.lookAt(target);
      camera.updateMatrixWorld(true);
      for(const s of [-1,1])for(const y of [.25,1.25]){
        const corner=new THREE.Vector3(1,y,z+2.43*s).project(camera);
        assert.ok(Math.abs(corner.y)<1 && Math.abs(corner.x)<1,'bumper cropped at '+z);
      }
    }
    close(eye.y,height);
  }
});

test('Škultétyho road remains passable in both directions and keeps camera beneath the ceiling',()=>{
  const a={x:-495.6,z:-197.3},b={x:-474.1,z:-214.2};
  const angle=Math.atan2(b.x-a.x,b.z-a.z);
  const dist=Math.hypot(b.x-a.x,b.z-a.z);
  for(const dir of [1,-1]){
    const v=car(a.x,a.z,dir===1?angle:angle+Math.PI,specs[2]);
    for(let i=0;i<100;i++){
      close(driveStep(grid,v,dir*dist/100,0),0);
      assert.ok(!grid.contains(v.pos.x,v.pos.z));
    }
    close(v.pos.x,b.x);
    close(v.pos.z,b.z);
  }
  const p={x:-484,z:-206.6,y:-2};
  const eye={x:-490,z:-201.9,y:2.1};
  constrainChase(grid,p,eye,{x:p.x,z:p.z,y:0},9.5,true,.19,1.77,54);
  assert.ok(eye.y<1.24);
  const side=car(p.x,p.z,angle+Math.PI/2);
  assert.ok(driveStep(grid,side,7,0)>.8);
  assert.ok(!grid.contains(side.pos.x,side.pos.z));
});

function renderBuilding(id){
  const b=models.find(b=>b.i===id);
  const dem=new DemField(read('rimavska-sobota-dem'));
  const mats=new Proxy({}, {get(target,key){
    if(typeof key!=='string' || key.startsWith('rs_'))return target[key];
    return target[key]??=new THREE.MeshStandardMaterial({name:key,side:THREE.DoubleSide});
  }});
  const builder=new BucketBuilder(),g=new SpatialCollisionGrid();
  const obj=buildLoD3Buildings([b],dem,mats,builder,g,null);
  obj.add(builder.buildMeshes(mats));
  obj.updateMatrixWorld(true);
  return {obj,b,g,dem};
}

test('Retracted chase view clears projecting balcony panels and slabs at RS 2310',()=>{
  const {obj,b,g,dem}=renderBuilding(2310);
  let rays=0;
  for(const [i,[x,z]] of b.p.entries()){
    const [u,v]=b.p[(i+1)%b.p.length];
    const len=Math.hypot(u-x,v-z);
    if(len<5)continue;
    const nx=(z-v)/len,nz=(u-x)/len;
    for(let d=1.5;d<len-1.5;d+=.25){
      const carX=x+nz*d+nx*2.42,carZ=z-nx*d+nz*2.42;
      const pos=new THREE.Vector3(carX,dem.surfaceAt(carX,carZ),carZ);
      const eye=new THREE.Vector3(carX-6.4*nx,pos.y+2.55,carZ-6.4*nz);
      const target=new THREE.Vector3(carX+2.5*nx,pos.y+1.15,carZ+2.5*nz);
      constrainChase(g,pos,eye,target,6.4,true,.19,1.77,54);
      const ray=new THREE.Raycaster(eye,target.clone().sub(eye).normalize(),0,eye.distanceTo(target));
      assert.equal(ray.intersectObject(obj,true).length,0,'obstruction at face '+i+' / '+d);
      rays++;
    }
  }
  assert.ok(rays>500);
  console.log({balconyRays:rays});
});

test('Škultétyho mesh is open through both portals below the beam and closed above',()=>{
  const {obj,b,g}=renderBuilding(4529);
  const start=new THREE.Vector3(-495.6,-.4,-197.3),end=new THREE.Vector3(-474.1,-.4,-214.2);
  const ray=new THREE.Raycaster(start,end.clone().sub(start).normalize(),0,start.distanceTo(end));
  // Query both flanks as well as the centre at bumper, eye and roof level.
  for(const n of [-1,0,1]){
    for(const y of [-1.7,-.3,.65,2.8]){
      ray.ray.origin.set(-495.6+.62*n,y,-197.3+.78*n);
      const hits=ray.intersectObject(obj,true);
      if(y===2.8) assert.ok(hits.length>=2,'missing upper wall');
      else assert.equal(hits.length,0,'geometry obstructs passage');
    }
  }
  assert.equal(g.contains(-484,-206.6),false);
  close(g.ceilingAlong({x:-484,z:-206.6},{x:-483,z:-207.4}),b.yg+.14+3.24);
});

test('Reverse approach to exposed walls across all building categories',()=>{
  let approaches=0,apartmentWalls=0;
  const ids=new Set(),apartments=new Set();
  for(const b of models){
    if(b.c==='canopy'||b.i===4529)continue;
    for(const [i,[x,z]] of b.p.entries()){
      const [x2,z2]=b.p[(i+1)%b.p.length];
      const len=Math.hypot(x2-x,z2-z);
      if(len<5)continue;
      const nx=(z-z2)/len,nz=(x2-x)/len;
      const mx=(x+x2)/2,mz=(z+z2)/2;
      const v=car(mx+nx*4,mz+nz*4,Math.atan2(nx,nz));
      if(grid.contains(v.pos.x,v.pos.z)||grid.resolve({...v.pos},v.hull.radius).hit)continue;
      for(let k=0;k<15;k++)driveStep(grid,v,-.54,0);
      const d=(v.pos.x-mx)*nx+(v.pos.z-mz)*nz;
      assert.ok(d>=v.hull.l-.001,'bumper inside '+b.i+' / '+i);
      assert.ok(!grid.contains(v.pos.x,v.pos.z),'centre inside '+b.i+' / '+i);
      const eye={x:v.pos.x-6.4*nx,y:2.5,z:v.pos.z-6.4*nz};
      constrainChase(grid,v.pos,eye,{x:mx,y:1,z:mz},6.4,true,.19,1.77,54);
      assert.ok(!grid.contains(eye.x,eye.z),'camera inside '+b.i+' / '+i);
      approaches++; ids.add(b.i);
      if(['cinziak','tower'].includes(b.c)){apartmentWalls++; apartments.add(b.i);}
    }
  }
  console.log({testedWalls:approaches,buildings:ids.size,apartmentWalls,apartmentBuildings:apartments.size});
  assert.ok(approaches>10000 && apartments.size>150);
});
