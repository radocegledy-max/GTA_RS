import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {DemField} from '../src/engine/dem.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {blockInfo,apartmentLayout,blockEntrance} from '../src/engine/blockLayout.js';
import {stairOpening} from '../src/engine/blockStairs.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {SpatialCollisionGrid} from '../src/engine/city.js';
import {vehicleHull,driveStep,armLength} from '../src/engine/drivingCollision.js';

const read=name=>JSON.parse(readFileSync(new URL('../public/data/'+name+'.json',import.meta.url)));
const dem=new DemField(read('rimavska-sobota-dem'));
const models=read('rs-buildings-3d'), atlas=read('rs-scan-facades'), osm=read('rimavska-sobota-osm');
addOutbuildings(models,osm.buildings,dem);
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
const mats=new Proxy({},{get:(_,name)=>({name})});
const close=(a,b)=>Math.abs(a-b)<.00025;

// Exercise the polygons emitted by the renderer with each car facing
// both ways. Test the camera separately from the bumper clearance.
const hulls=[[1.72,4.36],[1.94,4.52],[2,4.86],[1.85,4.68]].map(([width,length])=>vehicleHull({width,length}));
function checkApproach(grid,x,z,nx,nz,id) {
  const at=v=>({x:x+v*nx,z:z+v*nz});
  assert.ok(close(armLength(grid,at(3),at(-1),.2),2.8),id+' chase camera');
  for(const hull of hulls)for(const dir of [-1,1]){
    const car={pos:at(hull.l+1),hull,heading:Math.atan2(-dir*nx,-dir*nz)};
    assert.equal(driveStep(grid,car,dir*8,0),1,id+' drive impact');
    const clearance=()=>(car.pos.x-x)*nx+(car.pos.z-z)*nz-hull.l;
    assert.ok(close(clearance(),0),id+' wrong stop at '+clearance());
    assert.equal(driveStep(grid,car,-dir,0),0,id+' blocked escape');
    assert.ok(close(clearance(),1),id+' wrong escape');
  }
}

test('115 scanned or repeated entrances have aligned landings, rails, doors and collision volumes',()=>{
  const counts={2201:6,601:3,603:4,604:4,915:5,916:5,918:5,920:3,921:7,922:5,4055:6,5724:4,5783:6,5872:4,
    932:3,1205:1,1206:1,2199:1,2200:1,2317:1,2318:1,2319:1,2320:1,4044:1,
    1277:3,2354:2,2358:2,2361:2,2379:4,2380:4,4045:14,854:5};
  assert.equal(Object.values(counts).reduce((a,c)=>a+c,0),115);
  for(const [id,n] of Object.entries(counts)){
    const b=models.find(q=>q.i===Number(id)), datum=b.yg+.14;
    const terrain=(x,z)=>dem.surfaceAt(x,z)-datum;
    const {positions:entries,stairs}=blockEntrance(b,null,terrain);
    const extra=[2354,2358,2361].includes(+id)?2:0;
    assert.equal(entries.length,n+extra,id);
    assert.equal(entries.filter(d=>d.court80||(+id===2354&&d.low85)).length,extra,id);
    assert.ok(stairs.slice(n).every(s=>!s));
    const solids=[], rails=[],grid=new SpatialCollisionGrid();
    const rendered=buildLoD3Buildings([b],dem,mats,{
      addPanel(){},addTri(){},addQuad(key,p,q,r,s,uv1,uv2,uv3,uv4,normal){
        if(key==='anthraciteMetal' && normal[1]>.8 && normal[1]<.99)rails.push([p,q,r,s]);
      }
    },{addPolygon(p){solids.push(p);grid.addPolygon(p)}},atlas);
    const doors=rendered.children.find(o=>o.material?.name==='shopDoorArch');
    assert.equal(doors.count,n+extra,id);
    const rearCheeks=+id===5783?12:0;
    assert.equal(solids.length,n+extra+1+rearCheeks,id);
    assert.equal(rails.length,n*4,id);
    for(const [j,{edge,x:u}] of entries.slice(0,n).entries()){
      const s=stairs[j];
      assert.ok(s,id);
      const {tx,tz,len}=blockInfo(b).edges[edge];
      const [x,z]=b.p[edge];
      const grade=v=>terrain(x+tx*v,z+tz*v);
      const {half,foot,back,base,ground,count,step}=s;
      const end=foot+.02;
      checkApproach(grid,x+tx*u-tz*end,z+tz*u+tx*end,-tz,tx,id+'_'+edge);
      for(const a of [-half,half]){
        const curb=terrain(x+tx*(u+a)-tz*foot,z+tz*(u+a)+tx*foot);
        assert.ok(curb<ground+step && curb>s.bottom,id+' first tread must meet terrain');
      }
      if(entries[j].span){
        const adjacent=blockInfo(b).edges[edge+1].len;
        const doors=[{...entries[j],stairs:s}];
        const left=stairOpening(doors,edge,len),right=stairOpening(doors,edge+1,adjacent);
        assert.ok(left[0]>0 && left[1]===len && right[0]===0 && right[1]<adjacent);
        assert.ok(close(left[2],right[2]) && close(len-left[0]+right[1],half*2+.12));
      }
      assert.ok(half>.7&&u>half&&(entries[j].span??len)-u>half,id);
      assert.ok(step>.14&&step<.185&&close(base-count*step,ground),id);
      assert.ok(close(terrain(x+tx*u-tz*foot,z+tz*u+tx*foot),ground),id);
      for(const q of apartmentLayout(b,edge,grade))
        assert.ok(q.kind==='entrance'||q.b>=base+2.64||q.l>u+half||q.r<u-half,id);
      // Verify the actual rendered instance is raised and, on projecting
      // stair cores, stands at the back of the recessed entrance.
      const transforms=doors.instanceMatrix.array;
      const match=Array.from({length:n+extra},(_,i)=>i*16).some(i=>
        close(transforms[i+12],x+tx*u-tz*(back+.055))&&
        close(transforms[i+13],datum+base+.02+2.16/2)&&
        close(transforms[i+14],z+tz*u+tx*(back+.055)));
      assert.ok(match,id+' door must meet landing on '+edge);
    }
  }
});

test('Rožňavská 856/8–12 has three documented five-step flights',()=>{
  const b=models.find(q=>q.i===3328),d=blockEntrance(b,null,()=>0);
  assert.deepEqual(d.positions.map(p=>p.edge),[1,5,10]);
  assert.ok(d.stairs.every(s=>s.count===5&&Math.abs(s.base-s.ground-.85)<.001));
});

test('Leave unconfirmed rises at pavement level',()=>{
  for(const id of [857,2310,2314]){
    const b=models.find(q=>q.i===id),d=blockEntrance(b,null,()=>0);
    assert.equal(d.stairs?.some(Boolean)??false,false);
  }
});

test('Česká has one narrow stair window per level and a solid lift beside it',()=>{
  const b=models.find(q=>q.i===936);
  const {edges,floors}=blockInfo(b);
  for(const i of [4,12,16,24,28,36,40,48]){
    const cells=apartmentLayout(b,i,()=>0);
    assert.ok(edges[i-1].blind && edges[i+1].blind);
    assert.equal(cells.filter(c=>!c.cellar).length,floors);
    assert.ok(cells.every(c=>!c.balcony && c.r-c.l<1 && edges[i].len-c.r>1.67));
  }
});

test('The three flights of 1277 clear the oblique Sídlisko Rimava lane',()=>{
  const b=models.find(q=>q.i===1277);
  const {positions,stairs}=blockEntrance(b,null,(x,z)=>dem.surfaceAt(x,z)-b.yg-.14);
  const roads=osm.roads.filter(r=>r.n==='Sídlisko Rimava' && r.t==='living_street');
  assert.ok(roads.length);
  for(const [j,{edge,x:u}] of positions.entries()){
    const [x,z]=b.p[edge],{tx,tz}=blockInfo(b).edges[edge];
    const {half,foot}=stairs[j];
    for(const a of [-half-.01,half+.01]){
      const px=x+tx*(u+a)-tz*(foot+.02),pz=z+tz*(u+a)+tx*(foot+.02);
      for(const {p,width=4.6} of roads)for(let k=1;k<p.length;k++){
        const [ax,az]=p[k-1],dx=p[k][0]-ax,dz=p[k][1]-az;
        const t=Math.max(0,Math.min(1,((px-ax)*dx+(pz-az)*dz)/(dx*dx+dz*dz||1)));
        assert.ok(Math.hypot(px-ax-t*dx,pz-az-t*dz)>width/2+.05);
      }
    }
  }
});
