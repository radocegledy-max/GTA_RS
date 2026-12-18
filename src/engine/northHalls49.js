import {Color} from 'three';
import {localFacade47,inset} from './retail47.js';
import {drawSection} from './industrialRoofs.js';
import {perforatedWall} from './facadePlan.js';

// SRF1 colour profiles and the GKÚ/NLC orthophoto. Heights relative
// to the existing model street level, edge numbers from the city mesh.
const profiles={
  4052:['industrial',3.42,8.98,'roofFlatWhite'],
  4120:['commercial',7.81,12.79,'roofFlatWhite'],
  5123:['commercial',2.64,4.14,'roofBitumen']
};
export function prepareNorthHalls49(models){
  for(const b of models){
    const s=profiles[b.i];
    if(!s||s[0]!==b.c||b.zbgis||b.ho?.length||b.square)continue;
    b.h=s[1];b.surveyRidge=s[2];b.rise=+(s[2]-s[1]).toFixed(2);
    b.northHall49=true;b.calibrated=false;
    b.estimate={source:'scan',h:b.h};
    b.r=s[3];b.rf={m:'flat'};
  }
}

// When the taller part supplies the entire party wall, omit infill on
// the short side. Likewise for edge 11 where the openings start below
// the eave and continue above it.
function exclude(builder,segments){
  return {addTri(k,a,c,d,...args){
    if(k==='plasterClean'&&segments.some(([[x,z],[u,v]])=>{
      const dx=u-x,dz=v-z,L2=dx*dx+dz*dz;
      return [a,c,d].every(([X,,Z])=>{
        const dot=(X-x)*dx+(Z-z)*dz;
        return dot>-.0001&&dot<L2+.0001&&Math.abs((X-x)*dz-(Z-z)*dx)<1e-4;
      });
    }))return;
    builder.addTri(k,a,c,d,...args);
  }};
}

const mix=([x,z],[u,v],s)=>[x+(u-x)*s,z+(v-z)*s];
export function renderNorthRoof49(b,builder,yTop,key,rgb){
  if(!b.northHall49)return false;
  const p=b.p;
  const section=(ring,angle,points,edges=[])=>{
    const low=Math.min(...points.map(q=>q[1]));
    if(low>b.h)for(let i=0;i<ring.length;i++){
      const l=ring[i],r=ring[(i+1)%ring.length];
      if(edges.some(([a,c])=>a===l&&c===r||a===r&&c===l))continue;
      const f=localFacade47({p:ring},i,builder,yTop-b.h);
      f.face(0,f.L,b.h,low,0,tint('d1d1cb'));
    }
    return drawSection({p:ring},edges.length?exclude(builder,edges):builder,
      yTop+low-b.h,key,rgb,{angle,points});
  };
  if(b.i===4120){
    // Offset at vertex 1 coincides with the end of the 11.16 m wall
    // (edge 7). The adjacent part is only two storeys high on edge 1.
    const roof={angle:158.646,points:[[0,11.16],[13.97,11.16],[13.97,7.81],[28.3,7.81]],
      boxes:[[7.92,11.63,9.64,10.36,11.16,12.79]]};
    return drawSection(b,builder,yTop,key,rgb,roof);
  }
  if(b.i===5123){
    // The change of sheet colour matches a 1.4 metre height step at
    // 16.7 m along 5123_11. The long row on edge 0 is a separate shed.
    const a=mix(p[0],p[1],.213),g=mix(p[3],p[4],.744),c=mix(p[11],p[0],.338);
    section([p[0],a,p[3],g,c],-43.403,[[0,3.98],[33,4.14]],[[c,p[0]]]);
    section([a,p[1],p[2],p[3]],-43.403,[[0,3.54],[7.9,3.16]],[[a,p[3]]]);
    return section([g,...p.slice(4),c],-43.403,[[0,2.64],[16.7,2.64]]);
  }
  if(b.i===4052){
    // Four short, perpendicular roof ridges terminate at the body of
    // the hall. Preserve the shared 8 m face between the two middle bays.
    // The change from a white sheet to a blue sheet coincides with the
    // vertical step u=32.4. At v=2…17 m the top varies from 8.66 to 9.16.
    const q=mix(p[10],p[11],-1.82);
    section([...p.slice(0,8),q,p[10],p[11],p[14],p[15],p[18],p[19]],
      117.157,[[0,6.12],[32.4,6.12],[32.4,8.98],[46.4,8.98]]);
    section([p[18],p[15],p[16],p[17]],117.157,
      [[0,3.42],[2,5.08],[4,3.42]],[[p[18],p[15]]]);
    section([p[14],p[11],p[12],p[13]],117.157,
      [[0,3.42],[1.99,5.03],[4,3.42],[6.02,5.04],[8,3.42]],[[p[14],p[11]]]);
    return section([p[10],q,p[7],p[8],p[9]],117.157,
      [[0,3.42],[3.18,5.22],[6.57,3.42]],[[p[10],q],[q,p[7]]]);
  }
  return false;
}

const tint=h=>new Color('#'+h).toArray();
const run=(xs,w,b,t)=>xs.map(x=>[x-w*.5,x+w*.5,b,t]);
const plans={
  // 4110_1, camera frame. The upper windows are not continuous, and
  // the lower section is largely hidden by the parked delivery vehicles.
  '4110_1':['826e69',[
    ...run([1.37,3.15,5.27,7.05,13.07,14.95,16.79,18.65,20.56,22.37,24.53],1.28,3.48,4.91),
    [8.14,11.63,3.5,4.98],[17.31,19.84,null,2.86,'gate'],[20.23,22.81,null,3.05,'gate'],
    [31.59,35.04,3.58,4.89],[36.09,39.17,3.58,4.89],
    [39.78,42.84,3.58,4.89],[43.46,46.6,3.58,4.89]
  ]],
  '4110_2':['a29b95',[]],
  '4110_5':['aaa9aa',[[8.74,11.1,null,4.55,'gate']]],
  '4110_9':['929398',[[.23,3.74,null,4.43,'gate']]],
  // 4171_8, exposed pale return of the long workshop.
  '4171_8':['c5b8ab',[]],
  // 4209_4, six groups with narrow outer lights. The ground row is
  // blank, so this wall does not use a residential sill height.
  '4209_4':['bdaea5',run([6.17,10.22,14.14,18.15,21.69,25.24],2.17,2.4,3.51)],
  '4209_6':['c5bcb4',[]],
  // The repeated rectangular slots on 5123_0 are just below the eaves.
  '5123_0':['c0aaa1',[[12.69,13.73,1.14,2.37],
    ...run(Array.from({length:12},(_,i)=>16.8+3.6*i),2.13,2.1,2.59)]],
  '5123_11':['ded6ca',run([23.47,26.06,28.76,31.42,34.07,36.78,42.02,47.41],1.29,1.82,3.09)]
};

export function renderNorthFace49(b,i,builder,base,dem){
  if(b.f?.[i]&1)return false;
  const id=b.i+'_'+i,plan=plans[id];
  if(!plan)return false;
  const f=localFacade47(b,i,builder,base),{x,z,a,c,n,L}=f;
  const [col,row]=plan;
  const cells=row.map(([l,r,bottom,t,kind])=>({l,r,b:bottom??dem.surfaceAt(...f.at((l+r)*.5,0))-base-.04,t,kind}));
  if(id==='5123_11'){
    const left=L*.338;
    perforatedWall(builder,[x,z],[a,c],n,left,base,-3,b.h,[],tint(col));
    perforatedWall(builder,f.at(left,0),[a,c],n,L-left,base,-3,3.98,
      cells.map(s=>({...s,l:s.l-left,r:s.r-left})),tint(col));
    const edge=tint('716f71');
    builder.addTri('plasterClean',f.p(left,3.98,0),f.p(L,3.98,0),f.p(L,4.14,0),
      [0,0],[1,0],[1,1],n,edge);
  }else perforatedWall(builder,[x,z],[a,c],n,L,base,-3,b.h,cells,tint(col));
  for(const s of cells){
    if(id==='4209_4'){
      const trim=tint('e7e5df'),liner=tint('78787a');
      f.side(s.l,s.b,s.t,-.13,0,1,liner);f.side(s.r,s.b,s.t,-.13,0,-1,liner);
      f.slab(s.l,s.r,s.b,-.13,0,[0,1,0],trim);f.slab(s.l,s.r,s.t,-.13,0,[0,-1,0],liner);
      f.face(s.l,s.r,s.b,s.t,-.13,trim);
      f.face(s.l+.05,s.r-.05,s.b+.05,s.t-.05,-.105,undefined,'winGlassModern');
      for(const mid of [s.l+.51,s.r-.51])f.box(mid-.043,mid+.043,s.b,s.t,-.107,-.048,trim);
      continue;
    }
    inset(f,s,b.i);
    if(id==='4110_9'){
      f.face(s.l,s.r,s.b,s.t,-.093,tint('54678a'));
      const mid=(s.l+s.r)/2;
      f.box(mid-.016,mid+.016,s.b,s.t,-.093,-.055,tint('434c64'));
    }
  }
  if(id==='4110_2')f.face(.58,7.92,4.94,5.36,.018,tint('9d5345'));
  return true;
}
