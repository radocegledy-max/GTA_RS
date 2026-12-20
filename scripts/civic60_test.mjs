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
const ids=[4501,610,1280,1281,1282,1286,2596,2577],plans=new Map(ids.map(i=>[i,structuredClone(models.find(b=>b.i===i).p)]));
useMeasuredHeights(models,bu,survey.facades,read('rs-height-estimates'));

const close=(a,b,tol=.001)=>assert.ok(Math.abs(a-b)<tol,a+' vs '+b);
const median=list=>list.sort((a,b)=>a-b)[Math.floor(list.length/2)];
const V=THREE.Vector3;
for(const i of ids){
  const b=models.find(q=>q.i===i),p=plans.get(i),base=b.yg+.14;
  assert.deepEqual(b.p,p);
  const bucket=new BucketBuilder(),grid=new SpatialCollisionGrid(),before=structuredClone(b);
  buildLoD3Buildings([b],dem,mats,bucket,grid,survey);
  assert.deepEqual(b,before);
  const triangles=[];
  for(const [key,q] of bucket.buckets){
    assert.ok(q.pos.every(Number.isFinite),i);
    for(let k=0;k<q.idx.length;k+=3)
      triangles.push([key,...[0,1,2].map(j=>new V().fromArray(q.pos,3*q.idx[k+j]))]);
  }
  function wall(edge,end=(edge+1)%p.length,cage=false){
    const [x,z]=p[edge],[a,c]=p[end],L=Math.hypot(a-x,c-z);
    const dx=(a-x)/L,dz=(c-z)/L;
    // Inspect the first surface from outside, not merely the existence
    // of a glass quad that an opaque roof skirt could still be hiding.
    const hit=(u,y,material,d)=>{
      const offset=cage?1.52:i===2577?3.8:i===2596?1.26:.6;
      const ray=new THREE.Ray(new V(x+u*dx-dz*offset,base+y,z+u*dz+dx*offset),new V(dz,0,-dx));
      let best=Infinity,kind;
      const target=new V();
      for(const [k,P,Q,R] of triangles){
        if(!ray.intersectTriangle(P,Q,R,false,target))continue;
        const t=target.distanceTo(ray.origin);
        if(t<best){best=t;kind=k;}
      }
      assert.equal(kind,material,[i,edge,u,y,kind].join('/'));
      close(best-offset,d,.003);
    };
    const points=[],tiles=new Set();
    // Športová court wall in pass 8 lies 1.28 m outside the parcel
    // plane. Read that distinct strip for the new six-light check.
    const outer=cage?1.52:i===610&&edge===18?1.77:i===2577?3.1:i===2596?1.25:.78;
    for(let j=0;j<=L+1;j++)for(const d of [0,-2.1])
      tiles.add(Math.floor((x+j*dx-dz*d+bx)/80)+'_'+Math.floor((z+j*dz+dx*d+bz)/80));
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
        const sx=X(k)-bx-x,sz=Z(k)-bz-z,y=Y(k)-base;
        const u=sx*dx+sz*dz,v=sz*dx-sx*dz;
        if(u>0&&u<L&&v> -2.45&&v<outer)points.push([u,v,y]);
      }
    }
    const depth=(l,r,s,t,min=8,limit=-.76)=>{
      const rows=points.filter(([u,v,y])=>u>=l&&u<=r&&y>=s&&y<=t&&v>limit);
      assert.ok(rows.length>=min,[i,edge,l,r,s,t,rows.length].join('/'));
      return median(rows.map(p=>p[1]));
    };
    return {hit,depth,points};
  }

  if(i===1281){
    const {hit,depth}=wall(9);
    const panel=depth(5.85,7.77,4.5,10.5),side=depth(5.85,7.77,1.4,3.8);
    assert.ok(panel-side>.032&&panel-side<.12,[panel,side]);
    hit(5.27,6.11,'plasterClean',0);
    hit(6.88,6.11,'plasterClean',-.045);
    hit(8.27,6.11,'plasterClean',0);
    hit(1.04,6.11,'plasterClean',-.013);
  }
  if(i===1280||i===1282){
    for(const [j,u,d,top,raised] of i===1280?
      [[0,5.50,.45,12.60,3.1],[13,5.14,.98,12.28,5.63],[21,5.01,.61,12.44,null]]:
      [[3,5.06,.76,12.97,5.58]]){
      const {hit,points}=wall(j);
      const above=points.filter(([x,v,y])=>Math.abs(x-u)<.14&&Math.abs(v+d)<.14&&y>11.26&&y<top+.12);
      assert.ok(above.length>=(j===13?2:6),[i,j,above.length]);
      const tip=top+(i===1280?.20:-.23);
      hit(u,tip-.10,'anthraciteMetal',d-.035);
      hit(1.04,6.52,'plasterClean',-.013);
      hit(1.52,6.52,'plasterClean',0);
      if(raised!==null)hit(raised+1.32,9.23,'plasterClean',-.065);
      else hit(6.84,9.23,'plasterClean',0);
    }
  }

  if(i===2577){
    const {hit,points}=wall(21,24);
    const step=(mid,y)=>points.filter(([u,v,h])=>u>.32&&u<3.86&&Math.abs(v-mid)<.23&&Math.abs(h-y)<.12).length;
    // The survey has six rises in front of the recessed entrance.
    for(const [mid,y] of [[2.52,-.2],[1.84,.12],[1.18,.44],[.88,.6]])assert.ok(step(mid,y)>=8,[mid,step(mid,y)]);
    hit(1.37,.28,'plasterClean',-2.23);
    hit(1.37,.8,'plasterClean',-1.21);
    hit(1.37,1.71,'shopGlass',.49);
    hit(1.37,3.10,'plasterClean',-1.535);
    hit(1.37,4.76,'winGlassModern',.69);
    hit(1.37,7.53,'winGlassModern',.69);
    hit(1.37,9.76,'plasterClean',0);
    // A downward ray must reach the canopy instead of a tall roof.
    const [x,z]=p[21],[a,c]=p[24],l=Math.hypot(a-x,c-z);
    const roofRay=new THREE.Ray(new V((x+a)/2-.5*(c-z)/l,base+20,(z+c)/2+.5*(a-x)/l),new V(0,-1,0));
    let high=-Infinity;
    for(const [,P,Q,R] of triangles){
      const point=roofRay.intersectTriangle(P,Q,R,false,new V());
      if(point)high=Math.max(high,point.y-base);
    }
    close(high,3.24,.003);
    for(const [edge,axis] of [[18,2.32],[20,5.75],[24,2.28],[26,8.48]]){
      const {hit,depth}=wall(edge);
      const face=depth(axis-.98,axis+.98,5.36,6.53,7);
      const inside=depth(axis-.98,axis+.98,3.3,4.66,7);
      assert.ok(face-inside>.14,[edge,face,inside]);
      for(const y of [3.62,7.61]){
        hit(axis,y,'trimWhite',.258);
        for(const d of [-1.02,-.34,.34,1.02])hit(axis+d,y,'winGlassModern',.29);
      }
      if(edge!==24)hit(axis+.33,.81,'winGlassModern',.20);
    }
  }else if(i===2596){
    const {hit,depth,points}=wall(21);
    // Compare the two entrance recesses and the sill beyond the portal
    // with the plaster immediately above/below each, cancelling datum bias.
    const side=depth(.55,1.97,.36,2.34);
    assert.ok(depth(.55,1.97,2.88,3.44)-side>.22);
    assert.ok(depth(21.7,25.39,.24,.63)-depth(21.7,25.39,1.16,2.32)>.07);
    for(const mid of [19.55,21.21]){
      const post=points.filter(([u,v,y])=>Math.abs(u-mid)<.16&&v>.44&&y>.46&&y<2.32);
      assert.ok(post.length>6,post.length);
      hit(mid,1.69,'plasterClean',-1.04);
    }
    hit(20.19,2.71,'plasterClean',-1.08);
    hit(20.08,1.2,'shopGlass',.13);
    hit(.9,.65,'shopGlass',.31);
    hit(.9,2.94,'plasterClean',0);
    for(const mid of [22.06,23.48,24.9]){
      hit(mid,1.91,'winGlassModern',.15);
      hit(mid,.53,'plasterClean',0);
    }
  }else if(i===4501){
    for(const j of [26,42]){
      const {hit,depth}=wall(j);
      const low=depth(2.5,7.15,1.66,2.77,14,-2.4);
      const high=depth(2.5,7.15,5,6.21,12,-2.4);
      close(low,-2.04,.24);
      close(high,-2.04,.27);
      close(depth(2.5,7.15,3.2,3.63),0,.23);
      for(const y of [2.28,5.51])hit(4.65,y,'winGlassModern',2.04);
      hit(4.65,4.14,'plasterClean',.41);
    }
    for(const [j,x] of [[3,5.14],[38,3.16]]){
      const {hit,depth}=wall(j);
      const front=depth(x-1.6,x+1.6,3.15,4.15);
      for(const y of [2.2,5.44]){
        close(front-depth(x-1.6,x+1.6,y-.57,y+.55),.43,.16);
        hit(x,y,'winGlassModern',.43);
      }
    }
  }else if(i===1286){
    for(const j of [0,16]){
      const {hit,points}=wall(j);
      const posts=j===0?[1,2,3,5,7,8,10,13,14,15,16,17]:[8,11,13,14];
      for(const post of posts){
        const mid=post+.29;
        const returns=points.filter(([u,v,y])=>Math.abs(u-mid)<.21&&v>-.48&&v<.05&&y>1.17&&y<3.21);
        assert.ok(returns.length>=2,[j,post,returns.length]);
        hit(mid,2.42,'trimWhite',.118);
        for(const x of [mid-.42,mid+.42])hit(x,2.84,'winGlassModern',.15);
      }
      const sill=points.filter(([,v,y])=>v>-.48&&v<.05&&y>.69&&y<1.10);
      assert.ok(sill.length>30);
      assert.ok(points.some(([u,v,y])=>u>12&&u<15.9&&v>-.48&&v<.05&&y>3.18&&y<3.29));
      hit(13.71,.89,'plasterClean',-.012);
      hit(12.29,1.88,'plasterClean',0);
    }
  }else if(i===610){
    const {hit,depth}=wall(27);
    for(const [l,r] of [[.85,2.2],[4.18,6.13],[8.65,9.54],[11.9,13.3]]){
      close(depth(l,r,2.53,3.43)-depth(l,r,1.57,2.08),.35,.15);
    }
    hit(5.2,.83,'anthraciteMetal',.35);
    hit(5.2,2.8,'anthraciteMetal',.35);
    hit(1.37,1.93,'plasterClean',0);
    hit(1.37,2.57,'winGlassModern',.35);
    hit(9.43,1.73,'winGlassModern',.35);
    const stair=wall(33);
    for(const [k,h] of [6.82,10.15,13.42,16.75,20.05].entries()){
      // Pass 24 is high by about 4.8 m. Compare only local depths.
      const surface=y=>stair.depth(2.4,4.85,y-.25,y+.25,15,.30);
      assert.ok(surface(h-.75)-surface(h)>.075,h);
      const y=1.81+3.30*k;
      for(const x of [3.15,4.12,5.09])stair.hit(x,y,'winGlassModern',.22);
      for(const x of [3.627,4.613])stair.hit(x,y,'trimWhite',.191);
      stair.hit(4.12,y-.61,'plasterClean',0);
    }
    const street=wall(36);
    for(const [k,[a,b]] of [[5.4,7.23],[8.64,10.48],[11.95,13.65],[15.27,17.09]].entries()){
      const y=1.94+3.31*k;
      const rows=street.points.filter(([u,v,h])=>u<38&&v>-1.09&&v<.35&&h>a&&h<b);
      // Correct for the slight yaw of the observed wall to distinguish
      // recesses from masonry across the 38 m unoccluded portion.
      const deep=points=>points.filter(([u,v])=>v-.01093*u<-.62).length;
      const lights=rows.filter(([u])=>{const s=u%3.6;return s>.22&&s<1.10||s>2.19&&s<3.12;});
      const piers=rows.filter(([u])=>{const s=u%3.6;return s>1.24&&s<2||s>3.15&&s<3.58;});
      assert.ok(lights.length>315&&piers.length>315);
      assert.ok(deep(lights)/lights.length>.30&&deep(piers)/piers.length<.035);
      for(let j=0;j<16;j++){
        const c=1.68+3.6*j;
        for(const x of [c-.975,c+.975])street.hit(x,y,'winGlassModern',.29);
        street.hit(c,y,'plasterClean',0);
      }
    }
    const court=wall(18);
    for(const [lo,hi] of [[5,5.83],[7.52,9.12],[10.7,12.41]]){
      const count=x=>court.points.filter(([u,v,h])=>v>.61&&h>lo&&h<hi&&Math.abs(u-x)<.22).length;
      for(const l of [43.02,50.2]){
        const posts=Array.from({length:7},(_,j)=>count(l+1.09*j));
        const glass=Array.from({length:6},(_,j)=>count(l+1.09*(j+.5)));
        const sum=arr=>arr.reduce((s,n)=>s+n,0);
        assert.ok(sum(posts)>40&&sum(posts)>6*sum(glass),[lo,l,posts,glass]);
      }
    }
    for(const y of [2.2,5.51,8.82,12.13])for(let j=0;j<8;j++){
      const u=.226+7.2*j;
      for(let n=0;n<6;n++)court.hit(u+1.09*(n+.5),y,'winGlassModern',.26);
      for(let n=1;n<6;n++)court.hit(u+1.09*n,y,'trimWhite',.231);
    }
  }else{
    // At P. Dobšinského the short upper lights start later than
    // the classroom bands. Sample wall depth either side of the sill.
    const edges=i===1280?[5,14,22]:i===1281?[0,4]:[0,5];
    for(const j of edges){
      const {hit,depth,points}=wall(j);
      const sill=i===1280?7.94:i===1281?(j===4?8.43:8.02):8.51;
      const local=sill+(i===1280?0:i===1281?.32:.23);
      const [l,r]=i===1282?[.5,8.35]:i===1281&&j===4?[.4,7]:[1,16];
      const front=depth(l,r,local-.57,local-.19);
      const inside=depth(l,r,local+.2,local+.7);
      assert.ok(front-inside>.09,[i,j,front,inside]);
      const u=i===1280?(j===5?1.03:2.44):i===1281?1.14:1.04;
      hit(u,sill-.19,'plasterClean',0);
      hit(u,sill+.23,'winGlassModern',.15);
      // The deep returns between classrooms must coincide with the
      // solid piers. Check each of the visible rows at the same U.
      const levels=i===1280||i===1281?[2.36,5.86,9.05]:[6.1,9.48];
      const piers=i===1280?({5:[6.93,14.20,21.35],14:[15,22.15,29.4,36.62],22:[7.98,15.18]})[j]:
        i===1281?(j===0?[7.73,14.88,22.18]:[1.98,5.58,14.53]):j===0?[2.08,5.62]:[4.8,6.48];
      for(const mid of piers){
        const samples=points.filter(([u,v,y])=>Math.abs(u-mid)<.16&&v<-.68&&levels.some(t=>Math.abs(y-t)<.53));
        assert.ok(samples.length>=3,[i,j,mid,samples.length]);
        for(const y of levels)hit(mid,y,'plasterClean',0);
      }
      const posts=i===1280?({5:[1.70,2.60,3.50,4.40,5.30],14:[9.75,10.65,11.55,12.45,13.35],
        22:[2.78,3.68,4.58,5.48,6.38]})[j]:i===1281?(j===0?[2.4,3.3,4.2,5.1,6]:[3.12,4.32]):
        j===0?[3.20,4.33]:[1.93,3.12,7.7,8.83];
      for(const mid of posts){
        const samples=points.filter(([u,v,y])=>Math.abs(u-mid)<.16&&v>-.67&&v<.12&&levels.some(t=>Math.abs(y-t)<.53));
        assert.ok(samples.length>=4,[i,j,mid,samples.length]);
        for(const y of levels){
          hit(mid,y,'trimWhite',.118);
          for(const d of [-.32,.32])hit(mid+d,y,'winGlassModern',.15);
        }
      }
    }
  }
  if(i===1281){
    const stair=wall(4);
    // Inspect the narrow projection independently of the adjacent
    // window plane. It stops far above grade and remains open.
    const cage=wall(4,5,true);
    const rails=cage.points.filter(([u,v,y])=>u>7.05&&u<7.95&&v>.25&&v<1.52&&y>4&&y<12.6);
    assert.ok(rails.length>190,rails.length);
    for(const y of [4.79,6.31,7.99,9.59,11.1,11.99]){
      const hoop=rails.filter(([,v,h])=>Math.abs(h-y)<.12);
      assert.ok(hoop.length>=5&&hoop.some(([,v])=>v>1.18),[y,hoop.length]);
      cage.hit(7.62,y-.32,'plasterClean',-1.348);
    }
    for(const y of [4.68,6.76,9.72,11.46]){
      cage.hit(7.50,y,'plasterClean',-1.3975);
      cage.hit(7.16,y,'plasterClean',-1.0175);
    }
    cage.hit(7.62,3.28,'plasterClean',0);
    cage.hit(7.62,6.11,'plasterClean',-.4475);
    cage.hit(7.62,6.23,'plasterClean',0);
    assert.ok(stair.depth(8.1,10.6,1.2,1.64)-stair.depth(8.1,10.6,4.24,4.68)>.09);
    stair.hit(9.73,1.73,'plasterClean',0);
    for(const y of [2.78,4.22,5.61])stair.hit(9.73,y,'winGlassModern',.15);
    for(const [j,end,piers,post,levels] of [
      [3,4,[4.68,6.33],3.1,[6.06,9.5]],
      [5,8,[1.27,4.84,8.43],2.93,[2.51,5.73,9.05]],
      [8,9,[9.28],5.54,[2.51,5.73,9.05]]]){
      const {hit,points}=wall(j,end);
      for(const mid of piers){
        const samples=points.filter(([u,v,y])=>Math.abs(u-mid)<.18&&v<-.53&&levels.some(t=>Math.abs(y-t)<.53));
        assert.ok(samples.length>=3,[i,j,mid,samples.length]);
        for(const y of levels)hit(mid,y,'plasterClean',0);
      }
      for(const y of levels){
        hit(post,y,'trimWhite',.118);
        for(const d of [-.32,.32])hit(post+d,y,'winGlassModern',.15);
      }
    }
  }
  if(i===1280){
    // The upper strips cross vertex 2. Verify the last two lights
    // and both deep jambs against the raw tile on chord 1–5.
    {
      const {hit,depth,points}=wall(1,5);
      const plaster=depth(5.65,7.37,6.84,7.42);
      for(const [lo,hi,y] of [[4.98,6.26,5.86],[8.49,9.52,9.05]]){
        close(plaster-depth(5.65,7.37,lo,hi),.20,.08);
        const jamb=points.filter(([u,v,h])=>u>7.47&&u<7.85&&v<-.65&&h>lo&&h<hi);
        assert.ok(jamb.length>=8,jamb.length);
        for(const m of [2.45,3.35,4.25,5.15,6.05]){
          hit(m,y,'trimWhite',.168);
          for(const d of [-.32,.32])hit(m+d,y,'winGlassModern',.20);
        }
        hit(7.10,y,'winGlassModern',.20);
        for(const u of [.82,7.76])hit(u,y,'plasterClean',0);
      }
      for(const y of [4.17,7.13,10.03])hit(6.39,y,'plasterClean',0);
      for(const u of [1.73,3.70,4.42,5.11])hit(u,2.44,'winGlassModern',.20);
      hit(4.04,2.44,'plasterClean',0);
    }
    // Use differences from the local spandrel. The supporting planes
    // are offset from the parcel edge by 42 to 65 cm in this run.
    for(const [j,mid] of [[15,3.54],[19,3.64],[23,3.54],[27,3.64]]){
      const {hit,depth,points}=wall(j);
      const plaster=depth(.2,7.23,3.37,4.27,8,-.98);
      const inner=depth(.2,7.23,5.21,6.24,8,-1.05);
      close(plaster-inner,.20,.085);
      for(const y of [2.4,5.83]){
        for(const m of [-2,-1,0,1,2]){
          const u=mid+.9*m;
          hit(u,y,'trimWhite',.168);
          hit(u-.32,y,'winGlassModern',.20);
          hit(u+.32,y,'winGlassModern',.20);
          if((j===15||j===27)&&y===5.83){
            const posts=points.filter(([x,v,h])=>Math.abs(x-u)<.18&&Math.abs(v-inner)<.22&&h>5.33&&h<6.12);
            assert.ok(posts.length>=2,[j,u,posts.length]);
          }
        }
        hit(.18,y,'plasterClean',0);
        hit(7.08,y,'plasterClean',0);
      }
      for(const y of [.94,3.77,4.36,6.52])hit(mid,y,'plasterClean',0);
    }
  }
  // The reverse classroom elevations have different offsets. Test the
  // measured RC partitions, thin mullions and glass in every storey.
  for(const [j,piers,post] of i===1280?
    [[12,[21.38,28.57],24.96],[20,[20.73,27.93],24.25],[28,[13.83,28.27],10.09]]:
    i===1282?[[2,[14.28,21.48,28.68],17.82],[4,[7.68,14.83],11.31]]:[]){
    const {hit,points}=wall(j),levels=i===1280?[2.36,5.86,9.05]:[2.59,6.1,9.31];
    const count=(mid,ok)=>points.filter(([u,v,y])=>Math.abs(u-mid)<.17&&ok(v)&&
      levels.some(t=>Math.abs(y-t)<.53)).length;
    for(const mid of piers){
      const samples=count(mid,v=>v<-.6);
      assert.ok(samples>=3,[i,j,mid,samples]);
      for(const y of levels)hit(mid,y,'plasterClean',0);
    }
    for(const m of [-2,-1,0,1,2]){
      const mid=post+m*.9,samples=count(mid,v=>v>-.56&&v<.35);
      assert.ok(samples>=4,[i,j,mid,samples]);
      for(const y of levels){
        hit(mid,y,'trimWhite',.178);
        for(const d of [-.32,.32])hit(mid+d,y,'winGlassModern',.21);
      }
    }
  }
  console.log(i,'SRF1 and facade visibility OK');
}
