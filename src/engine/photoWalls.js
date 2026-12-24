import * as THREE from 'three';

// Elevations rectified from the town survey photographs
// (scripts/photo_facades.py). A picture belongs to one wall by building and
// first corner in decimetres, so a moved wall falls back to its drawn face.
export const wallId=(idx,x,z)=>idx+'_'+Math.floor(x*10+.5)+'_'+Math.floor(z*10+.5);

// Parts of one house (aerialBuildings.js) share the number of its plan.
const house=idx=>idx>=1e6?Math.floor((idx-1e6)/100):idx;
// Mean of the plaster texture, so that its product is the measured paint.
const PLASTER=[.882,.855,.795];

const NEAR=130,KEEP=190;

export function createPhotoWalls(data,mats,load=url=>new THREE.TextureLoader().loadAsync(url),
  limit=globalThis.matchMedia?.('(pointer: coarse)').matches?5:12){
  const {size,pages,walls,v,looks={}}=data;
  const url=name=>`/textures/photo-walls/${name}.webp?v=${v}`;
  const prepare=t=>{t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t;};
  const state=pages.map((box,i)=>{
    const mat=mats['photoWall_'+i]=new THREE.MeshStandardMaterial({color:'#b9b3a8',roughness:.88});
    return {box,mat,far:null,near:null,busy:false};
  });
  // The small pictures of all pages share a sheet and stay in memory.
  const show=(p,map)=>{p.mat.map=map;p.mat.color.set('#ffffff');p.mat.needsUpdate=true;};
  for(let n=0;n<pages.length;n+=64)load(url('far'+n/64)).then(sheet=>{
    prepare(sheet);
    for(let i=n;i<Math.min(n+64,pages.length);i++){
      const t=sheet.clone(),k=i-n;
      t.repeat.set(.125,.125);t.offset.set(k%8/8,1-(Math.floor(k/8)+1)/8);
      state[i].far=t;
      if(!state[i].near)show(state[i],t);
    }
  }).catch(()=>{});

  const distance=([x0,z0,x1,z1],x,z)=>Math.hypot(Math.max(x0-x,0,x-x1),Math.max(z0-z,0,z-z1));
  let lx=Infinity,lz=Infinity;
  function update(x,z){
    if(Math.hypot(x-lx,z-lz)<8)return;
    lx=x;lz=z;
    const order=state.map(p=>({p,d:distance(p.box,x,z)})).sort((a,b)=>a.d-b.d);
    order.forEach(({p,d},rank)=>{
      p.wanted=rank<limit&&d<(p.near?KEEP:NEAR);
      if(p.near&&!p.wanted){
        const old=p.near;p.near=null;
        if(p.far)show(p,p.far);
        old.dispose();
      }else if(p.wanted&&!p.near&&!p.busy){
        p.busy=true;
        load(url('p'+state.indexOf(p))).then(t=>{
          // Left while loading: look again, the camera may be back.
          if(!p.wanted){lx=Infinity;return t.dispose();}
          p.near=prepare(t);show(p,t);
        }).catch(()=>{}).finally(()=>{p.busy=false;});
      }
    });
  }

  const byHouse=new Map();
  for(const [idx,list] of Object.entries(looks)){
    const id=house(+idx);
    byHouse.set(id,[...(byHouse.get(id)||[]),...list.map(q=>{
      const c=new THREE.Color(q.c);
      return {...q,tint:[c.r,c.g,c.b].map((x,i)=>Math.min(1.6,x/PLASTER[i]))};
    })]);
  }

  return {
    update,
    // A side nobody photographed takes the paint and the windows of the
    // photographed one it is parallel to, on the same house only.
    look(idx,nx,nz){
      const list=byHouse.get(house(idx));
      if(!list)return null;
      const rank=q=>[Math.round(Math.abs(q.n[0]*nx+q.n[1]*nz)*2),q.a];
      const best=list.reduce((a,b)=>{const p=rank(a),r=rank(b);return r[0]>p[0]||r[0]===p[0]&&r[1]>p[1]?b:a;});
      return {tint:best.tint,parallel:rank(best)[0]===2,windows:best.w.length?best.w:list.flatMap(q=>q.w)};
    },
    // Real window for a drawn one of about the same size.
    pane(look,w,h,seed){
      const fit=look.windows.map(q=>({q,e:Math.abs(Math.log(w/q[5]))+Math.abs(Math.log(h/q[6]))}))
        .filter(o=>o.e<.9).sort((a,b)=>a.e-b.e);
      const near=fit.filter(o=>o.e<fit[0].e+.12);
      if(!near.length)return null;
      const [page,x0,y0,x1,y1,width,height]=near[seed%near.length].q;
      return {mat:'photoWall_'+page,uv:[x0/size,1-y1/size,x1/size,1-y0/size],w:Math.max(width,w+.05),h:Math.max(height,h+.05)};
    },
    find(idx,x0,z0,seg,h){
      const w=walls[wallId(idx,x0,z0)];
      // The proportions tell whether the wall is still the measured one.
      if(!w||Math.abs((w[3]-w[1])/(w[4]-w[2])/(seg/h)-1)>.06)return null;
      return ['photoWall_'+w[0],w[1]/size,1-w[4]/size,w[3]/size,1-w[2]/size];
    },
    // Follows whichever camera renders the town.
    stream(){
      const group=new THREE.Group();group.name='PhotoWalls';
      const probe=new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(new Float32Array(9),3)),
        new THREE.MeshBasicMaterial({colorWrite:false,depthWrite:false,depthTest:false}));
      probe.frustumCulled=false;
      const at=new THREE.Vector3();
      probe.onBeforeRender=(_r,_s,camera)=>{at.setFromMatrixPosition(camera.matrixWorld);queueMicrotask(()=>update(at.x,at.z));};
      group.add(probe);group.userData.update=update;
      return group;
    },
  };
}
