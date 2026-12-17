import * as THREE from 'three';

// Čierny orol / Fekete Sas. Coordinates are relative to the original korzo
// anchor. SRF1 returns put the square frontage at X ≈ 18.3, the corner at
// Z ≈ -22 and the carriage arch at Z ≈ -2.1. The rear wing is visible from
// the post office. Its tiled pitch rises from 12.7 to 19.9 metres. The
// INSPIRE building 7A9F6BCA-5E11-4F0F-8AC1-AA63FAF914DE is 20 m high.
const EAST = 18.35, WEST = -41.56, NORTH = -22.22;
const anchorX=-409.5, anchorZ=-67.8, yaw=.6909;
export const OROL_ID = 6057;
export const OROL_EAVE = 12.74;
const eave=OROL_EAVE;
const colonnade=14.72;
const boundary = x => 9.55 + .0177 * (x+2.08); // leave the SE party wall to #2191
const corners = [
  [EAST,boundary(EAST)], [EAST,NORTH], [WEST,NORTH], [WEST,boundary(WEST)]
];
// There is no OSM feature in the source list for this building. Append
// this local outline in the editor and export, leaving existing IDs intact.
export const orolRaw = {
  n:'Čierny orol / Fekete Sas', t:'historic', h:OROL_EAVE,
  p:corners.map(([u,v])=>[
    anchorX+u*Math.cos(yaw)+v*Math.sin(yaw),
    anchorZ-u*Math.sin(yaw)+v*Math.cos(yaw),
  ]),
};
const cream = 0xf6f2ec, grey = 0xd1d0d5, base = 0xb9b8c2;
const ash = 0xc3c1c4, shadow = 0x908d94, brown = 0x542e24, walnut = 0x371e18;
const face = [0,0,1], back = [0,0,-1], up = [0,1,0], down = [0,-1,0];
const dist = (a,b) => Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
const colours = new Map();
function rgb(hex) {
  if (!colours.has(hex)) colours.set(hex,new THREE.Color(hex).toArray());
  return colours.get(hex);
}

// Meshes are combined by finish. Each quad has its own normals at sharp
// moulding edges, so a recessed sash doesn't smooth into the plaster.
function batch(root, materials) {
  const buffers = {};
  // The Blender bridge reads named materials, whereas the web renderer
  // batches all paint swatches into a single mesh with linear vertex colours.
  const exporting=typeof document==='undefined';
  let origin=[0,0], tx=1, tz=0;
  function align(o, t) {
    origin=o;
    [tx,tz]=t;
  }
  function poly(mat, colour, points, direction, uv) {
    const key=exporting && mat!=='roof' ? 'CO_'+mat+'_'+colour.toString(16).padStart(6,'0') : mat;
    const pool=buffers[key] ??= {mat,pos:[],uv:[],col:[],idx:[]};
    const [a,b,c]=points;
    const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2];
    const vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2];
    const flip=(uy*vz-uz*vy)*direction[0]+(uz*vx-ux*vz)*direction[1]+(ux*vy-uy*vx)*direction[2]<0;
    const k=pool.pos.length/3;
    const tint=rgb(colour);
    const w=dist(a,b)/3.2, h=dist(a,points.at(-1))/3.2;
    const coords=uv || [[0,0],[w,0],[w,h],[0,h]];
    for (let i=0;i<points.length;i++) {
      const [x,y,z]=points[i];
      pool.pos.push(origin[0]+x*tx-z*tz,y,origin[1]+x*tz+z*tx);
      pool.col.push(...tint);
      pool.uv.push(...coords[i]);
    }
    for (let i=1;i<points.length-1;i++) {
      if (flip) pool.idx.push(k,k+i+1,k+i);
      else pool.idx.push(k,k+i,k+i+1);
    }
  }
  function finish() {
    for (const [key,data] of Object.entries(buffers)) {
      const g=new THREE.BufferGeometry();
      g.setAttribute('position',new THREE.Float32BufferAttribute(data.pos,3));
      g.setAttribute('uv',new THREE.Float32BufferAttribute(data.uv,2));
      g.setAttribute('color',new THREE.Float32BufferAttribute(data.col,3));
      g.setIndex(data.idx);
      g.computeVertexNormals();
      const material=exporting ? materials[data.mat].clone() : materials[data.mat];
      if(exporting)material.name=key==='roof' ? 'roofChurchTerra' : key;
      const mesh=new THREE.Mesh(g,material);
      mesh.name='CiernyOrol_'+key;
      mesh.castShadow=key!=='letters';
      mesh.receiveShadow=true;
      root.add(mesh);
    }
  }
  return {align,poly,finish};
}

// Only the painted lettering uses a canvas. Its background is transparent.
function lettering() {
  const cv=document.createElement('canvas');
  cv.width=1024;
  cv.height=128;
  const ctx=cv.getContext('2d');
  ctx.fillStyle='#302728';
  ctx.textAlign='center';
  ctx.font='bold 54px Georgia, serif';
  ctx.fillText('ČIERNY OROL',229,90,443);
  ctx.fillText('FEKETE SAS',795,90,420);
  const tex=new THREE.CanvasTexture(cv);
  tex.colorSpace=THREE.SRGBColorSpace;
  tex.anisotropy=4;
  return new THREE.MeshStandardMaterial({map:tex,alphaTest:.35,roughness:.72});
}

export function createOrolModel(dem,mats,height=OROL_EAVE) {
  return createCiernyOrol(dem,mats,height).root;
}

export function createCiernyOrol(dem,mats,height=OROL_EAVE) {
  const root=new THREE.Group();
  root.name='CiernyOrol';
  root.userData.rsId=OROL_ID;
  const x=anchorX,z=anchorZ,angle=yaw;
  root.position.set(x,dem.heightAt(x,z),z);
  root.rotation.y=angle;
  root.scale.y=height/OROL_EAVE;
  const painted=(mat,roughness)=> {
    const copy=mat?.clone?.() || new THREE.MeshStandardMaterial();
    copy.vertexColors=true;
    copy.roughness=roughness;
    return copy;
  };
  const materials={
    plaster:painted(mats.plasterClean,.83),
    roof:painted(mats.roofChurchTerra,.72),
    wood:new THREE.MeshStandardMaterial({vertexColors:true,roughness:.47}),
    metal:new THREE.MeshStandardMaterial({vertexColors:true,roughness:.37,metalness:.48}),
    glass:new THREE.MeshPhysicalMaterial({
      vertexColors:true,roughness:.14,metalness:.23,clearcoat:.9,
      clearcoatRoughness:.085,envMapIntensity:1.28,
    }),
  };
  if (typeof document!=='undefined') materials.letters=lettering();
  const {align,poly,finish}=batch(root,materials);

  function rect(l,r,b,t,d,colour,mat='plaster') {
    if(r-l<.0001||t-b<.0001)return;
    poly(mat,colour,[[l,b,d],[r,b,d],[r,t,d],[l,t,d]],face);
  }
  function box(mid,b,t,width,d,f,colour,mat='plaster',closed=false) {
    const l=mid-width/2,r=mid+width/2;
    rect(l,r,b,t,f,colour,mat);
    if(closed) poly(mat,colour,[[l,b,d],[r,b,d],[r,t,d],[l,t,d]],back);
    for(const u of [l,r]) {
      poly(mat,colour,[[u,b,d],[u,b,f],[u,t,f],[u,t,d]],u===l?[-1,0,0]:[1,0,0]);
    }
    for(const y of [b,t]) {
      poly(mat,colour,[[l,y,d],[r,y,d],[r,y,f],[l,y,f]],y===t?up:down);
    }
  }
  function round(mid,depth,y0,y1,r0,r1,colour,mat='plaster',sides=12,flutes=0) {
    const point=(i,r,y)=>{
      const radius=r-flutes*(1-Math.cos(16*i));
      return [mid+Math.cos(i)*radius,y,depth+Math.sin(i)*radius];
    };
    for(let i=0;i<sides;i++) {
      const a=i*Math.PI*2/sides,b=(i+1)*Math.PI*2/sides;
      poly(mat,colour,[point(a,r0,y0),point(b,r0,y0),point(b,r1,y1),point(a,r1,y1)],
        [Math.cos((a+b)/2),0,Math.sin((a+b)/2)]);
    }
  }

  // This is a true hole in the elevation. The fanlight and both casements
  // sit behind the arch soffit, with returns to the street plane.
  function bay(l,r,mid,upper,kind,index,ornate) {
    const portal=kind==='portal', door=portal||kind==='door';
    const radius=portal ? 1.21:upper ? .643:.625;
    const seat=upper ? 6.46:door ? .30:1.08;
    const spring=upper ? 8.96:portal ? 3.20:3.04;
    const bottom=upper ? 5.23:.25, top=upper ? eave:5.23;
    const left=mid-radius,right=mid+radius;
    const paint=upper ? grey:base;
    const d=portal ? -.85:upper ? -.204:-.26;
    const opening=portal ? .155:.075;
    const surround=portal ? .215:.136;
    const glass=[0x3e4655,0x354052,0x4c4a4b,0x464d5a][index%4];
    rect(l,left,bottom,top,0,paint);
    rect(right,r,bottom,top,0,paint);
    rect(left,right,bottom,seat,0,paint);
    poly('plaster',ash,[[left,seat,d],[right,seat,d],[right,seat,0],[left,seat,0]],up);
    for(const u of [left,right]) {
      const sign=u===left?-1:1;
      poly('plaster',portal?shadow:ash,[[u,seat,d],[u,seat,0],[u,spring,0],[u,spring,d]],[-sign,0,0]);
      box(u+sign*surround/2,seat,spring,surround,0,opening,cream);
      box(u-sign*.039,seat,spring,.078,d,d+.061,brown,'wood');
    }

    const count=portal ? 24 : ornate ? 14 : 12;
    const arc=(a,rho,z)=>[mid+rho*Math.cos(a),spring+rho*Math.sin(a),z];
    for(let i=0;i<count;i++) {
      const a=Math.PI*i/count, b=Math.PI*(i+1)/count;
      const A=arc(a,radius,0),B=arc(b,radius,0);
      const radial=[Math.cos((a+b)/2),Math.sin((a+b)/2),0];
      const inward=radial.map(v=>-v);
      poly('plaster',paint,[A,B,[B[0],top,0],[A[0],top,0]],face);
      poly('plaster',portal?shadow:ash,[arc(a,radius,d),arc(b,radius,d),A,B],inward);
      // Cove moulding, raised outer lip and timber frame.
      function ring(inner,outer,start,end,colour,mat) {
        poly(mat,colour,[arc(a,inner,end),arc(b,inner,end),arc(b,outer,end),arc(a,outer,end)],face);
        poly(mat,colour,[arc(a,inner,start),arc(b,inner,start),arc(b,inner,end),arc(a,inner,end)],inward);
        poly(mat,colour,[arc(a,outer,start),arc(b,outer,start),arc(b,outer,end),arc(a,outer,end)],radial);
      }
      ring(radius,radius+surround,0,opening,cream,'plaster');
      if(ornate)ring(radius+surround-.04,radius+surround+.017,opening-.004,opening+.041,cream,'plaster');
      ring(radius-.078,radius,d,d+.06,brown,'wood');
      poly('glass',glass,[[mid,spring,d],arc(a,radius,d),arc(b,radius,d)],face);
    }
    if(!upper || ornate) {
      box(mid,spring+radius-.025,spring+radius+surround+.078,portal?.245:.145,.012,opening+.051,cream);
    }
    const w=radius*2;
    rect(left,right,seat,spring,d,door?walnut:glass,door?'wood':'glass');
    box(mid,seat,spring+radius-.063,.074,d,d+.079,brown,'wood');
    box(mid,spring-.053,spring+.043,w,d,d+.091,brown,'wood');
    if(door) {
      for(const sign of [-1,1]) {
        const c=mid+sign*radius*.50;
        for(const y of [seat+.18,seat+(spring-seat)*.46]) {
          const height=y<seat+.25 ? .82:(spring-y-.125);
          box(c,y,y+height,radius-.16,d,d+.054,brown,'wood');
          rect(c-radius*.5+.14,c+radius*.5-.14,y+.065,y+height-.065,d+.055,
            y<seat+.25?walnut:glass,y<seat+.25?'wood':'glass');
        }
        box(mid+.119*sign,1.31,1.66,.038,d,d+.143,0xb38a51,'metal');
      }
      box(mid,seat-.10,seat,w+.22,d,.26,ash);
    } else {
      for(const fraction of [.36,.71]) {
        const y=seat+fraction*(spring-seat);
        box(mid,y-.034,y+.034,w,d,d+.069,brown,'wood');
      }
      box(mid,seat-.087,seat,w+.44,d,.189,cream);
      box(mid,seat-.115,seat-.086,w+.34,0,.117,shadow);
    }

    if(upper && ornate) {
      // Scroll-ended pediments above each upper window.
      box(mid,10.07,10.18,1.99,0,.153,cream);
      box(mid,10.18,10.25,2.13,0,.205,cream);
      for(const sign of [-1,1]) {
        const x=mid+.55*sign;
        poly('plaster',cream,[[mid,10.25,.12],[x,10.25,.12],[mid,10.5,.12]],face);
        for(let i=0;i<4;i++) {
          const h=.14-.018*i;
          box(mid+sign*(.39+i*.151),10.25,10.25+h,.085,0,.09,cream);
        }
      }
    }
    if(!upper) {
      // Continuous impost moulding between openings. The jamb on the
      // carriageway is wider than half of its bay.
      for (const [a,b] of [[l,left],[right,r]]) {
        if (b-a>.04) box((a+b)/2,2.964,3.068,b-a,0,.112,cream);
      }
      if(portal) {
        for(const sign of [-1,1]) {
          box(mid+sign*(radius+.104),.21,.69,.316,0,.198,ash);
          box(mid+sign*(radius+.104),3.119,3.226,.317,0,.223,cream);
        }
      }
      // The joints in the rusticated plaster stop at each surround.
      for(let y=.74;y<5.13;y+=.39) {
        const half=y>spring+radius+surround ? 0:radius+surround;
        rect(l,mid-half,y,y+.016,.004,shadow);
        rect(mid+half,r,y,y+.016,.004,shadow);
        const offset=Math.round((y-.74)/.39)%2 ? .27 : .61;
        if (!portal && ornate) {
          for(const u of [l+offset,r-offset]) {
            if(Math.abs(u-mid)>half+.015) rect(u,u+.014,y-.37,y,.004,shadow);
          }
        }
      }
    }
  }

  function pilaster(mid) {
    box(mid,5.32,5.66,.934,0,.235,cream);
    box(mid,5.66,5.75,.802,0,.194,ash);
    box(mid,5.75,11.34,.688,0,.164,cream);
    box(mid,11.34,11.45,.775,0,.229,cream);
    box(mid,11.45,11.82,.722,0,.204,cream);
    for(let i=-2;i<=2;i++) {
      const px=mid+i*.144;
      round(px,.198,11.44,11.75,.038,.091,cream,'plaster',6);
      box(px,11.74,11.82,.139,.17,.308,cream);
    }
    box(mid,11.82,11.94,1.015,0,.296,cream);
  }

  function pediment(mid,half,height,d) {
    const bottom=eave-.21;
    const top=bottom+height;
    const p=[mid,top,d];
    const l=[mid-half,bottom,d],r=[mid+half,bottom,d];
    const behind=([u,y])=>[u,y,-.04];
    poly('plaster',grey,[l,r,p],face);
    poly('plaster',grey,[behind(l),behind(r),behind(p)],back);
    for(const a of [l,r]) {
      poly('plaster',ash,[a,p,behind(p),behind(a)],up);
      const shifted=(v,h,front)=>[v[0],v[1]+h,front];
      for(const [y0,y1,f] of [[-.19,.065,d+.116],[.065,.16,d+.23]]) {
        const c=shifted(a,y0,f),q=shifted(p,y0,f),t=shifted(p,y1,f),e=shifted(a,y1,f);
        poly('plaster',cream,[c,q,t,e],face);
        poly('plaster',cream,[t,e,shifted(a,y1,-.04),shifted(p,y1,-.04)],up);
        poly('plaster',ash,[c,q,shifted(p,y0,d),shifted(a,y0,d)],down);
      }
    }
    box(mid,bottom-.19,bottom+.025,2*half+.44,-.02,d+.18,cream);
    box(mid,bottom-.35,bottom-.19,2*half+.13,-.02,d+.051,cream);
  }

  // A small dark double-winged relief in the tympanum, repeated at the
  // inscription. Kept in geometry so it casts a shadow at oblique angles.
  function eagle(mid,y,d,scale) {
    const pt=(u,v)=>[mid+u*scale,y+v*scale,d];
    for(const sign of [-1,1]) {
      for(const [height,width] of [[.28,.81],[.108,.65],[-.045,.52]]) {
        poly('metal',0x342f30,[pt(0,.05),pt(sign*width,height),pt(sign*width*.67,height-.139),pt(0,-.17)],face);
      }
    }
    poly('metal',0x342f30,[pt(-.12,.28),pt(.12,.28),pt(.084,-.285),pt(-.084,-.285)],face);
    poly('metal',0x342f30,[pt(0,.218),pt(.30,.325),pt(0,.39)],face);
  }

  function portico(mid) {
    const d=1.19;
    box(mid,4.76,5.10,16.79,0,d+.67,cream);
    box(mid,5.10,5.19,17.04,0,d+.74,ash);
    box(mid,11.72,12.34,16.69,0,d+.58,cream);
    for(let i=-2.5;i<3;i++) {
      const u=mid+i*3.018;
      box(u,-1,.49,1.083,d-.54,d+.54,ash,'plaster',true);
      box(u,.49,4.57,.875,d-.445,d+.445,grey,'plaster',true);
      for(let j=1;j<=9;j++) {
        const y=.49+j*.414;
        box(u,y,y+.036,.91,d-.464,d+.464,cream,'plaster',true);
      }
      box(u,4.57,4.76,1.085,d-.54,d+.54,cream,'plaster',true);
      box(u,5.19,5.41,.94,d-.47,d+.47,cream,'plaster',true);
      round(u,d,5.41,5.54,.463,.38,cream);
      round(u,d,5.54,11.24,.367,.304,cream,'plaster',48,.012);
      round(u,d,11.24,11.57,.307,.501,cream);
      box(u,11.57,11.72,1.044,d-.522,d+.522,cream,'plaster',true);
      if(i<2.5) {
        box(u+1.509,5.19,5.93,2.38,d+.02,d+.20,grey,'plaster',true);
        box(u+1.509,5.93,6.03,2.42,d-.04,d+.27,cream,'plaster',true);
        for(let j=0;j<6;j++) {
          box(u+.584+j*.37,5.19,5.93,.105,d+.20,d+.261,cream);
        }
      }
    }
    pediment(mid,8.48,2.28,d+.54);
  }

  function frontage() {
    const centre=6.57;
    // The wider decorative archivolt on the right mirrors the carriageway.
    const mid=11.08, spring=3.12;
    for(const sign of [-1,1]) {
      box(mid+sign*1.235,.20,spring,.196,0,.216,cream);
      box(mid+sign*1.235,spring-.08,spring+.062,.269,0,.27,cream);
    }
    for(let i=0;i<24;i++) {
      const a=i*Math.PI/24,b=(i+1)*Math.PI/24;
      const point=(angle,r,d)=>[mid+Math.cos(angle)*r,spring+Math.sin(angle)*r,d];
      poly('plaster',cream,[point(a,1.135,.216),point(a,1.333,.216),point(b,1.333,.216),point(b,1.135,.216)],face);
      for(const r of [1.135,1.333]) {
        poly('plaster',cream,[point(a,r,0),point(b,r,0),point(b,r,.216),point(a,r,.216)],r>1.2?up:down);
      }
    }
    box(mid,4.32,4.53,.245,.01,.256,cream);
    for(const u of [-9.49,-1.68,.78,3.67,6.61,9.55,12.55,15.48,21.32]) pilaster(u);
    pediment(centre,8.20,2.75,.53);
    eagle(centre,eave+.96,.552,1.28);
    if(materials.letters) {
      poly('letters',0xffffff,[[4.53,4.194,.024],[8.65,4.194,.024],[8.65,4.712,.024],[4.53,4.712,.024]],face,
        [[0,0],[1,0],[1,1],[0,1]]);
    }
    eagle(centre,4.45,.036,.24);
    for(const u of [.52,3.762]) {
      box(u,2.9,3.44,.102,.016,.19,0x35312d,'metal');
      box(u,3.341,3.408,.063,.17,.625,0x35312d,'metal',true);
      round(u,.57,2.894,3.226,.112,.166,0xd7cbac,'glass',6);
      round(u,.57,3.226,3.349,.212,.04,0x35312d,'metal',6);
      round(u,.57,2.83,2.895,.023,.129,0x35312d,'metal',6);
      for(const sign of [-1,1])box(u+sign*.115,2.887,3.235,.017,.552,.594,0x35312d,'metal',true);
    }
  }

  // X on each elevation points right when viewed from the street.
  const fronts = [
    {o:[EAST,0],t:[0,-1],l:-boundary(EAST),r:-NORTH,
      centres:[-8.38,-5.68,-3.02,-.40,2.14,5.20,8.02,11.08,14.03,16.98,19.93]},
    {o:[0,NORTH],t:[-1,0],l:-EAST,r:-WEST,
      centres:[-15.48,-12.36,-9.48,-6.4,-3.48,-.42,2.86,5.68,8.68,11.70,14.72,17.74,
        20.76,23.91,26.88,29.88,33.18,36.16,39.36]},
    {o:[WEST,0],t:[0,1],l:NORTH,r:boundary(WEST),
      centres:[-20.12,-17.29,-14.09,-11.15,-8.25,-5.27,-2.36,.63,3.54,6.42]},
  ];
  for (const [j,{o,t,l,r,centres}] of fronts.entries()) {
    align(o,t);
    const mid=(l+r)/2,w=r-l;
    rect(l,r,-2,.25,0,shadow);
    box(mid,.25,.47,w,0,.065,ash);
    for(let i=0;i<centres.length;i++) {
      const u=centres[i];
      const a=i===0 ? l:(u+centres[i-1])/2;
      const b=i===centres.length-1 ? r:(u+centres[i+1])/2;
      const entry=(j===0 && i===4)||(j===2 && i===6) ? 'portal' :
        (j===0 && i===5)||(j===1 && i===10)||(j===2 && i===3) ? 'door':'window';
      bay(a,b,u,false,entry,i,j!==2);
      bay(a,b,u,true,'window',i+1,j!==2);
    }
    for(const [bottom,top,d,colour] of [
      [4.94,5.03,.154,ash],[5.03,5.23,.233,cream],[5.23,5.305,.281,cream],
      [5.305,5.35,.098,shadow],[6.104,6.162,.082,cream],
      [11.75,11.86,.199,cream],[11.86,11.95,.268,ash],[11.95,12.31,.181,grey],
      [12.31,12.47,.325,cream],[12.47,12.57,.441,cream],[12.57,eave,.341,ash],
    ]) box(mid,bottom,top,w+2*d,-.01,d,colour);
    for(let u=l+.16;u<r;u+=.321) box(u,12.11,12.31,.138,.18,.263,cream);
    for(const u of (j===0?[16.056]:[l+.22,r-.24])) {
      round(u,.326,.18,eave,.078,.078,0x423e3e,'metal',8);
      for(let y=.62;y<11;y+=2.03) {
        round(u,.326,y,y+.055,.094,.094,0x282728,'metal',8);
        box(u,y,y+.055,.052,0,.265,0x3e3735,'metal');
      }
    }
    if(j===0) frontage();
    if(j===1) portico(colonnade);
    if(j===2) {
      // Ten bays facing the parking area, with the wider passage in bay 7.
      for(let i=1;i<centres.length;i++) {
        const c=(centres[i-1]+centres[i])/2;
        box(c,5.31,11.84,.30,0,.119,ash);
        box(c,5.31,5.55,.47,0,.18,cream);
        box(c,11.48,11.83,.47,0,.18,cream);
      }
    }
  }

  align([0,0],[1,0]);
  // One uninterrupted return follows the measured shared edge. No windows
  // or trim overlap the building on the far side of the party wall.
  const at=(p,y)=>[p[0],y,p[1]];
  poly('plaster',grey,[at(corners[3],-2),at(corners[0],-2),at(corners[0],eave),at(corners[3],eave)],face);

  // The two street-facing pitches run all the way to the southern gables.
  // The ridge at X = -32.2 m is visible across most of the west wing.
  // Inside the courtyard the pitch and the low linking roof are inferred.
  const south=u=>boundary(u)+.012; // the party wall is only 22 mm away
  const rim=[[EAST+.41,south(EAST+.41)],[EAST+.41,NORTH-.41],
    [WEST-.48,NORTH-.41],[WEST-.48,south(WEST-.48)]];
  const ridge=[[10.65,19.09,south(10.65)],[10.65,19.09,-14.36],
    [-32.2,19.86,-14.36],[-32.2,19.86,south(-32.2)]];
  const court=[[2.98,south(2.98)],[2.98,-6.85],[-23.05,-6.85],[-23.05,south(-23.05)]];
  function slope(a,b,c,d) {
    const length=dist(a,b),dx=(b[0]-a[0])/length,dz=(b[2]-a[2])/length;
    const project=p=>[
      ((p[0]-a[0])*dx+(p[2]-a[2])*dz)/3.2,
      Math.hypot((p[0]-a[0])*dz-(p[2]-a[2])*dx,p[1]-a[1])/3.2,
    ];
    poly('roof',0xffffff,[a,b,c,d],up,[a,b,c,d].map(project));
  }
  for(let i=0;i<4;i++) {
    const j=(i+1)%4;
    const normal=[[1,0,0],back,[-1,0,0],face][i];
    if(i<3) {
      slope(at(rim[i],eave),at(rim[j],eave),ridge[j],ridge[i]);
      slope(at(court[j],eave),at(court[i],eave),ridge[i],ridge[j]);
      poly('plaster',0xe8c98e,[at(court[i],9.35),at(court[j],9.35),at(court[j],eave),at(court[i],eave)],normal.map(v=>-v));
    }
    poly('plaster',ash,[at(rim[i],eave-.195),at(rim[j],eave-.195),at(rim[j],eave),at(rim[i],eave)],normal);
    poly('plaster',cream,[at(corners[i],eave-.195),at(corners[j],eave-.195),at(rim[j],eave-.195),at(rim[i],eave-.195)],down);
  }
  for(const i of [0,3]) {
    const points=[at(rim[i],eave),at(court[i],eave),ridge[i]];
    poly('plaster',0xdacdb9,points,face,[[0,0],[4.8,0],[2.4,2.2]]);
  }
  poly('plaster',0xe8c98e,[at(court[0],9.35),at(court[3],9.35),at(court[3],eave),at(court[0],eave)],back);
  poly('plaster',0x777171,court.map(p=>at(p,9.35)),up);

  const colliders=[];
  function obstacle(u,v,hw,hd) {
    colliders.push({type:'obox',cx:x+u*Math.cos(angle)+v*Math.sin(angle),
      cz:z-u*Math.sin(angle)+v*Math.cos(angle),hw,hd,rotY:angle});
  }
  obstacle((EAST+WEST)/2,(NORTH+9.57)/2,(EAST-WEST)/2,(9.57-NORTH)/2);
  for(let i=-2.5;i<3;i++)obstacle(-(colonnade+i*3.018),NORTH-1.19,.55,.55);
  finish();
  return {root,colliders};
}
