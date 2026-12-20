import assert from 'node:assert/strict';
import {readFileSync as file} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as THREE from 'three';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {BucketBuilder,SpatialCollisionGrid} from '../src/engine/city.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';

const asset=k=>file(new URL('../public/'+k,import.meta.url));
const read=k=>JSON.parse(asset('data/'+k+'.json'));
const models=read('rs-buildings-3d'),bu=read('rs-bu'),survey=read('rs-scan-facades');
const dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({},{get:(cache,k)=>cache[k]??=new THREE.MeshStandardMaterial({name:k})});
const [bx,bz]=read('rs-wall-alignment').registration.bias;
useMeasuredHeights(models,bu,survey.facades,read('rs-height-estimates'));
const V=THREE.Vector3;
for(const [id,tiles,edges] of [
  [2526,['6_2'],[2]], [2529,['5_2'],[2,5,7,9,12,19]], [2528,['5_1','5_2','6_1'],[2,5,7,9,12,15]],
  [3666,['6_0'],[2,3]], [1613,['-8_7','-8_6','-9_6'],[3]]
]){
  const b=models.find(q=>q.i===id),before=structuredClone(b),base=b.yg+.14;
  const bucket=new BucketBuilder(),grid=new SpatialCollisionGrid(),tris=[],cloud=[];
  buildLoD3Buildings([b],dem,mats,bucket,grid,survey);
  assert.deepEqual(b,before);
  for(const [key,q] of bucket.buckets){
    assert.ok(q.pos.every(Number.isFinite));
    for(let k=0;k<q.idx.length;k+=3)
      tris.push({key,t:[0,1,2].map(j=>new V().fromArray(q.pos,3*q.idx[k+j]))});
  }
  const xs=b.p.map(q=>q[0]),zs=b.p.map(q=>q[1]);
  const x0=Math.min(...xs)-2,x1=Math.max(...xs)+2,z0=Math.min(...zs)-2,z1=Math.max(...zs)+2;
  for(const name of tiles){
    const data=gunzipSync(asset('scan-tiles/t_'+name+'.srf.gz'));
    assert.equal(data.toString('ascii',0,4),'SRF1');
    const size=data.readUInt32LE(4);
    const [X,Y,Z]=[0,1,2].map(j=>{
      const lo=data.readFloatLE(8+j*4),step=data.readFloatLE(20+j*4)/65535;
      let val=0;
      return k=>lo+((val=(val+data.readUInt16LE(36+2*(j*size+k)))&65535)*step);
    });
    for(let k=0;k<size;k++){
      const x=X(k)-bx,z=Z(k)-bz,y=Y(k)-base;
      if(x>x0&&x<x1&&z>z0&&z<z1&&y>0&&y<11)cloud.push([x,z,y,data[36+6*size+k]]);
    }
  }
  for(const j of edges){
    const [x,z]=b.p[j],[a,c]=b.p[(j+1)%b.p.length],len=Math.hypot(a-x,c-z);
    const dx=(a-x)/len,dz=(c-z)/len,edge=id+'_'+j;
    const wall=cloud.map(([u,v,y,r])=>[(u-x)*dx+(v-z)*dz,(v-z)*dx-(u-x)*dz,y,r])
      .filter(([u,v])=>u>0&&u<len&&v> -2&&v<1);
    const check=(u,y,material,depth)=>{
      const ray=new THREE.Ray(new V(x+dx*u-dz*1.35,base+y,z+dz*u+dx*1.35),new V(dz,0,-dx));
      let distance=Infinity,key=null;
      for(const {t,key:k} of tris){
        const hit=ray.intersectTriangle(...t,true,new V());
        if(hit&&ray.origin.distanceTo(hit)<distance){distance=ray.origin.distanceTo(hit);key=k;}
      }
      const message=[edge,u,y,key,distance].join(' ');
      assert.equal(key,material,message);
      if(depth!==undefined)assert.ok(Math.abs(distance-1.35-depth)<.002,message);
    };
    const glass=(u,y,depth=.15)=>check(u,y,'winGlassModern',depth);
    const solid=(u,y)=>check(u,y,'plasterClean');
    const threeLights=(x,y,w,d)=>{
      for(const m of [-w/3,0,w/3])glass(x+m,y,d);
      for(const m of [-w/6,w/6])check(x+m,y,'trimWhite',d-.032);
    };
    // Measure against adjacent plaster at the same U to remove the
    // effect of the small skew between SRF1 and the cadastral ring.
    const median=values=>values.sort((a,b)=>a-b)[Math.floor(values.length/2)];
    const depths=(axes,rows)=>{
      for(const [a,b,y0,y1,target,minimum] of rows){
        const measured=[];
        for(const x of axes){
          const sample=(l,r)=>wall.filter(([u,v,h])=>Math.abs(u-x)<.97&&v>-.89&&v<.71&&h>l&&h<r).map(p=>p[1]);
          const plaster=sample(y0,y1),pane=sample(a,b);
          if(pane.length>=7&&plaster.length>=7)measured.push(median(plaster)-median(pane));
        }
        assert.ok(measured.length>=minimum&&Math.abs(median(measured)-target)<.036,
          [edge,a,measured.length,median(measured),target]);
      }
    };
    if(edge==='2526_2'){
      const axes=[4.87,7.75,10.8,13.91,16.99,19.93,22.94];
      depths(axes,[[1.12,2.2,2.8,3.8,.26,7],[4.38,5.51,2.8,3.8,.26,7]]);
      for(const x of axes){
        for(const y of [1.73,5.08])threeLights(x,y,2.26,.26);
        for(const y of [.82,4.19])glass(x,y,.26);
        for(const y of [.61,2.51,4,5.88])solid(x,y);
      }
    }else if(edge==='2529_19'){
      depths(Array.from({length:11},(_,n)=>2.11+2.99*n),
        [[1.74,2.77,3.58,4.42,.35,6],[5.4,6.53,3.58,4.42,.25,5],[9.05,10.19,7.32,8.3,.27,4]]);
      for(let n=0;n<11;n++){
        const u=2.11+2.99*n;
        for(const [y,d] of [[2.67,.35],[6.45,.25],[10.22,.27]]){
          glass(u+.27,y,d);
          threeLights(u,y,2.21,d);
          solid(u-1.33,y);
        }
        // The two bays behind trees have just a few returns. The
        // denser left side establishes the three-storey rhythm.
        const rear=wall.filter(([t,v,y])=>Math.abs(t-u)<1.07&&v<-.25&&v>-.7&&
          [2.51,6.19,9.91].some(h=>Math.abs(y-h)<.81));
        assert.ok(rear.length>=(n<6?20:n===7||n===8?2:6),edge+' '+n);
      }
    }else if(edge==='2529_2'){
      for(const u of [1.94,5.09,8.24,11.39,14.54]){
        glass(u+.25,2.52,.22);
        solid(u+1.41,2.52);
        assert.ok(wall.filter(([t,v,y])=>Math.abs(t-u)<1.07&&v<.2&&v>-.15&&y>1.8&&y<3.19).length>12);
      }
      check(19.72,1.56,'shopGlass',1.71);
      solid(19.72,3.83);
      assert.ok(wall.filter(([u,v,y])=>u>17.09&&u<21.95&&v< -1.53&&v> -1.86&&y>.78&&y<3).length>=32);
    }else if(id===2529&&(j===7||j===12)){
      const xs=j===7?[2.66,5.66,8.7,11.71,14.69]:[1.62,4.56,7.64],d=(j===7?2.27:2.37)/6;
      const [a,b,c]=j===7?[.33,.33,.30]:[.32,.28,.30];
      depths(xs,[[1.74,2.77,3.58,4.42,a,xs.length],[5.4,6.53,3.58,4.42,b,xs.length],
        [9.05,10.19,7.32,8.3,c,xs.length]]);
      for(const u of xs)for(const [y,v] of [[2.67,a],[6.45,b],[10.22,c]])threeLights(u,y,d*6,v);
    }else if(id===2529){
      const u=j===5?9.17:1.79;
      check(u+.31,1.39,'shopGlass',j===5?.92:.98);
      for(const mid of [2.98,3.72,4.46,5.2,5.94,6.68,7.42,8.16,8.9,9.64,10.38]){
        check(u,mid,'plasterClean',.035);
        glass(u,mid+.3,j===5?.77:.82);
      }
      const rear=wall.filter(([t,v,y])=>Math.abs(t-u)<1.17&&v<-.45&&v>-.93&&y>2.7&&y<11);
      const front=wall.filter(([t,v,y])=>Math.abs(t-u)<1.17&&v>-.15&&v<.35&&y>2.7&&y<11);
      assert.ok(rear.length>=60&&front.length>=60,[j,rear.length,front.length]);
    }else if(id===2528&&[2,7,12,15].includes(j)){
      const [xs,width]=({
        2:[[2.03,5.04,8.05],2.26],
        7:[[2.57,5.63,8.65,11.67,14.7],2.22],
        12:[[1.66,4.69,7.68],2.19],
        15:[[7.76,10.79,13.85,16.91,19.92,22.94,25.9,28.93,31.98,35.04,38.02],2.26]
      })[j];
      const d=width/6;
      for(const u of xs){
        for(const y of j===12&&u===4.69?[6.28]:[2.62,6.28]){
          for(const s of [-2*d,0,2*d])glass(u+s,y,.30);
          for(const s of [-d,d])check(u+s,y,'trimWhite',.268);
          solid(u-1.28,y);
        }
        if(j===2){
          // Even through foliage, three recesses have independent returns.
          const depth=(lo,hi)=>{
            const a=wall.filter(([x,v,y])=>Math.abs(x-u)<.99&&v>-.48&&v<.57&&y>lo&&y<hi)
              .map(p=>p[1]).sort((a,b)=>a-b);
            assert.ok(a.length>=4,[edge,u,lo,a.length]);
            return a[Math.floor(a.length/2)];
          };
          assert.ok(depth(.58,1.22)-depth(1.74,2.99)>.15,u);
        }
      }
      if(j===12){
        check(4.55,2.13,'plasterClean',2.45);
        check(4.55,3.22,'plasterClean',-1.15);
        const hood=cloud.filter(([u,v,y])=>{
          const s=(u-x)*dx+(v-z)*dz,d=(v-z)*dx-(u-x)*dz;
          return s>2.68&&s<6.31&&d>.82&&d<1.38&&y>3.05&&y<3.51;
        });
        assert.ok(hood.length>=20,hood.length);
      }
    }else if(id===2528){
      const u=j===5?9.08:1.92;
      check(u+.31,1.39,'shopGlass',.84);
      glass(u,4.22,j===5?.79:.78);
      for(const mid of [2.98,3.72,4.46,5.2,5.94,6.68])check(u,mid,'plasterClean',.08);
      for(const center of j===5?[1.94,3.21,4.49,5.77]:[5.25,6.52,7.79,9.06]){
        glass(center,2.69);
        glass(center,6.2);
        solid(center,1.72);
      }
      assert.ok(wall.filter(([t,v,y])=>Math.abs(t-u)<1.17&&v<-.39&&v>-.8&&y>.6&&y<4.8).length>45);
    }else if(edge==='3666_2'){
      for(const u of [5.07,7.41]){
        check(u+.21,2.51,'gateSteel1',.24);
        assert.ok(wall.filter(([t,v,y,r])=>Math.abs(t-u)<.76&&y>.69&&y<3.81&&r<90).length>45);
      }
      solid(6.23,2.51);
    }else if(edge==='3666_3'){
      glass(5.42,2.22,.51);glass(9.12,2.22,.51);
      solid(7.21,2.22);
    }else if(id===1613){
      for(const u of [15.49,17.96,20.62]){
        glass(u,2.67);
        solid(u,2.15);
        assert.ok(wall.filter(([t,v,y,r])=>Math.abs(t-u)<.6&&v<.01&&v>-.28&&y>2.42&&y<3&&r<92).length>=4);
      }
    }
    console.log(edge,wall.length,'returns');
  }
}
