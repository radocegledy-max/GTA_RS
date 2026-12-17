// Historic corner house RS_2182. Distances on the Hatvaniho elevation
// increase away from the square. Vertical datum is the survey DEM at O.
// See scripts/hekschov_test.mjs for the checks against registered SRF1 returns.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {createHekschovTower} from './hekschovTower.js';
import {sashGlass} from './sashGlass.js';
import finishes from '../data/hatvaniho-finishes.json' with {type:'json'};

export const HEKSCHOV_EAVE=11.6;
const O=[-404.6,-106.7], yaw=.619, C=Math.cos(yaw),S=Math.sin(yaw);
const plan=(x,z)=>[O[0]+x*C+z*S,O[1]-x*S+z*C];
const sideAngle=Math.atan(.073)-Math.PI/2;
const sideX=d=>-.4-.073*d;
const D=d=>d*Math.hypot(1,.073);
const ridgePoint=(u,d,y)=>[u-.073*d,y,-d];
const boundary=[[-.53,-1.7],[-3.26,-39.12],[6.62,-39.84],[9.78,-40.36],[9.8,-37.9],
  [10.71,-20.10],[11.5,0],[11.54,.30],[1.68,.37], [.08,.44],[-.65,-.43]];
export const hekschovCollider={type:'poly',pts:boundary.map(v=>plan(...v))};
const paletteCache=new WeakMap();

function palette(mats){
  if(paletteCache.has(mats))return paletteCache.get(mats);
  const p={};
  for(const [key,[color,roughness,metalness]] of Object.entries(finishes)){
    const plaster=['yellow','chalk','cream','ashlar','shadow','base','baseAlt'].includes(key);
    const mat=new THREE.MeshStandardMaterial({color:parseInt(color,16),roughness,metalness,map:plaster?mats.plasterClean?.map??null:null,
      name:'HK_'+key,normalMap:plaster?mats.plasterClean?.normalMap??null:null});
    if(plaster)mat.normalScale.set(.26,.26);
    p[key]=mat;
  }
  for(const key of ['night','mirror','glass','slate'])sashGlass(p[key],key==='night'?'on':'off');
  p.plaque=p.iron;
  if(typeof document!=='undefined'){
    const canvas=document.createElement('canvas');
    canvas.width=768;canvas.height=256;
    const c=canvas.getContext('2d');
    c.fillStyle='#24272a';c.fillRect(0,0,768,256);
    c.textAlign='center';c.textBaseline='middle';
    c.font='600 74px sans-serif';c.fillStyle='#c9e6e5';
    c.fillText('microDENT   ·   iSkin',384,91,702);
    c.font='46px sans-serif';c.fillStyle='#dccead';c.fillText('I. Hatvaniho 2',384,188);
    const map=new THREE.CanvasTexture(canvas);
    map.colorSpace=THREE.SRGBColorSpace;
    map.anisotropy=4;
    p.plaque=new THREE.MeshStandardMaterial({map,roughness:.46});
  }
  p.roof=mats.roofChurchTerra;
  paletteCache.set(mats,p);
  return p;
}

// One mesh per finish. All mouldings are shared by the game and Blender.
function batch(model){
  model.updateMatrixWorld(true);
  const sets=new Map();
  model.traverse(o=>{
    if(!o.isMesh)return;
    const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();
    g.applyMatrix4(o.matrixWorld);
    if(!sets.has(o.material))sets.set(o.material,[]);
    sets.get(o.material).push(g);
  });
  const result=new THREE.Group();
  for(const [material,parts] of sets){
    const geometry=mergeGeometries(parts);
    const mesh=new THREE.Mesh(geometry,material);
    mesh.castShadow=mesh.receiveShadow=true;
    result.add(mesh);
    parts.forEach(p=>p.dispose());
  }
  return result;
}

function houseGeometry(p,ground){
  const house=new THREE.Group();
  const unit=new THREE.BoxGeometry();
  let wall=house;
  function place(material,geo,x,y,z){
    const mesh=new THREE.Mesh(geo,material);
    mesh.position.set(x,y,z);
    wall.add(mesh);
    return mesh;
  }
  function block(mat,x,y,z,w,h,d){
    const mesh=place(mat,unit,x,y,z);
    mesh.scale.set(w,h,d);
    return mesh;
  }
  function stick(mat,x0,y0,x1,y1,z,size){
    const piece=block(mat,(x0+x1)/2,(y0+y1)/2,z,Math.hypot(x1-x0,y1-y0),size,size);
    piece.rotation.z=Math.atan2(y1-y0,x1-x0);
  }
  function turned(mat,x,y,z,profile,steps=12){
    return place(mat,new THREE.LatheGeometry(profile.map(([r,h])=>new THREE.Vector2(r,h)),steps),x,y,z);
  }
  function elevation(x,z,rot){
    wall=new THREE.Group();
    wall.position.set(x,0,z);
    wall.rotation.y=rot;
    house.add(wall);
  }
  function trim(mat,x,w,y,profile){
    for(const [dy,h,d] of profile)block(mat,x,y+dy,d*.5-.035,w,h,d+.07);
  }
  function cornice(x,w,y,mat){
    trim(p.shadow,x,w,y,[[-.39,.075,.06],[-.12,.12,.19],[-.68,.052,.11]]);
    trim(mat,x,w,y,[[-.6,.105,.15],[-.48,.145,.095],[-.30,.1,.19],[-.21,.105,.22],[-.04,.135,.36]]);
    const n=Math.floor(w/.32);
    for(let i=0;i<n;i++)block(mat,x+w*((i+.5)/n-.5),y-.163,.207,.135,.126,.14);
    block(p.bronze,x,y+.048,.19,w,.033,.46);
  }
  function bow(mat,x,y,z,w,rise,section){
    const arc=new THREE.EllipseCurve(x,y,w/2,rise,0,Math.PI);
    const path=new THREE.CatmullRomCurve3(arc.getPoints(20).map(q=>new THREE.Vector3(q.x,q.y,z)));
    return place(mat,new THREE.TubeGeometry(path,24,section,6,false),0,0,0);
  }
  // Real recessed sash planes, transoms, exterior sill and layered surround.
  function sash(x,b,t,w,id,shop=false){
    const h=t-b,cy=(b+t)/2;
    const frame=shop?p.bronze:p.frame;
    const mat=[p.mirror,p.slate,p.glass,p.night,p.glass,p.slate][id%6];
    block(p.reveal,x,cy,-.245,w+.06,h+.06,.084);
    block(mat,x,cy,-.178,w-.055,h-.055,.035);
    for(const k of [-1,1]){
      block(p.shadow,x+k*(w/2+.033),cy,-.095,.075,h,.26);
      block(frame,x+k*(w/2-.066),cy,-.118,.117,h,.105);
      block(frame,x,cy+k*(h/2-.063),-.119,w,.12,.102);
      if(!shop){
        block(p.chalk,x+k*(w/2+.09),cy,.034,.165,h,.11);
        block(p.cream,x+k*(w/2+.16),cy,.08,.04,h,.115);
      }
    }
    const bar=t-h*(shop?.2:.302);
    block(frame,x,bar,-.11,w,.11,.13);
    block(frame,x,(bar+b)/2,-.106,.084,bar-b,.118);
    if(shop)block(frame,x,(bar+t)/2,-.11,.064,t-bar,.07);
    if(id%4!==2 && !shop){
      const qty=2+(id*3%12);
      for(let j=0;j<qty;j++)block(p.cream,x,t-.16-j*.051,-.152,w-.21,.042,.022);
    }
    if(!shop){
      block(p.shadow,x,b-.15,.016,w+.47,.125,.23);
      block(p.chalk,x,b-.06,.078,w+.57,.105,.324);
      block(p.cream,x,t+.12,.035,w+.44,.24,.186);
      block(p.shadow,x,t+.232,.07,w+.62,.052,.225);
      block(p.chalk,x,t+.293,.105,w+.67,.082,.29);
    }
  }

  function upperDecor(x,w,b,t,rich){
    if(!rich)return;
    // The shallow segmental pediments sit above, not on the glazing.
    bow(p.shadow,x,t+.304,.104,w+.50,.34,.075);
    bow(p.chalk,x,t+.356,.149,w+.57,.367,.081);
    for(const k of [-1,1]){
      const u=x+k*(w/2+.147);
      block(p.cream,u,t-.04,.126,.20,.38,.20);
      block(p.chalk,u,t+.11,.15,.25,.115,.245);
      const scroll=place(p.chalk,new THREE.CylinderGeometry(.085,.085,.20,10),u,t-.16,.165);
      scroll.rotation.z=Math.PI/2;
    }
    // Turned balusters across the inset panel below each upstairs window.
    const bottom=b-.73;
    block(p.reveal,x,b-.407,.045,w+.14,.49,.11);
    block(p.chalk,x,bottom,.089,w+.28,.125,.242);
    for(let i=0;i<7;i++)turned(p.chalk,x+w*(i-3)/7,bottom+.04,.164,
      [[.066,0],[.066,.09],[.033,.14],[.071,.23],[.079,.32],[.052,.39],[.04,.48],[.077,.5],[.077,.54]],8);
  }
  function column(x,b,t,double=false){
    for(const dx of double?[-.274,.274]:[0]){
      const u=x+dx;
      const r=double?.199:.235;
      block(p.cream,u,b+.262,.09,.58,.52,.39);
      block(p.chalk,u,b+.586,.12,.612,.14,.459);
      const h=t-b-.68;
      turned(p.cream,u,b+.65,.082,[[r+.06,0],[r+.06,.09],[r+.03,.17],[r,.24],[r*.89,h-.56],
        [r+.03,h-.49],[r+.03,h-.4],[r+.065,h-.24],[r+.08,h-.16]],20);
      for(let i=-3;i<=3;i++){
        const a=i*.391;
        block(p.chalk,u+Math.sin(a)*r,h+b+.275,.09+Math.cos(a)*r,.044,.23,.070).rotation.z=-a*.3;
      }
      block(p.chalk,u,t-.093,.088,.61,.181,.512);
    }
  }
  function portal(x,b,w){
    const r=w*.5, spring=2.86;
    const h=spring-b,cy=(b+spring)*.5;
    block(p.reveal,x,cy,-.249,w,h,.14);
    for(const k of [-1,1]){
      const u=x+k*r*.5;
      block(p.cream,u,cy,-.126,r-.016,h,.116);
      block(p.glass,u,b+h*.739,-.054,r-.278,h*.36,.046);
      block(p.shadow,u,b+h*.277,-.051,r-.286,h*.385,.03);
      block(p.cream,u,b+h*.277,-.023,r-.373,h*.35,.044);
      block(p.chalk,x+k*(r-.05),cy,.028,.186,h,.4);
      block(p.gold,x+k*.088,1.08,-.016,.031,.31,.06);
    }
    const fan=new THREE.CircleGeometry(r,32,0,Math.PI);
    place(p.slate,fan,x,spring,-.115);
    for(let j=1;j<12;j++){
      const a=j*Math.PI/12;
      stick(p.frame,x,spring,x+r*Math.cos(a),spring+r*Math.sin(a),-.068,.038);
    }
    bow(p.chalk,x,spring,.06,w+.05,r+.035,.149);
    bow(p.cream,x,spring,.08,w+.44,r+.227,.085);
    block(p.chalk,x,spring,.035,w+.64,.18,.40);
    block(p.chalk,x,spring+r+.173,.138,.26,.43,.268);
  }
  // Stone courses stop at the reveal of every opening. A dark inner skin
  // closes the interior at 32 cm depth, behind the glass and transoms.
  function frontage(a,b,axes,eave,tint,kind){
    const x=(a+b)/2,w=b-a,high=eave>12,classic=kind==='palace',shop=kind==='shop';
    const rich=classic||shop;
    const floor=high?5.19:4.83, sill=floor+1.00, lintel=eave-2.32;
    const y0=-1.24;
    block(tint,x,(eave+y0)/2,-.55,w,eave-y0,.46);
    const openings=axes.map(([u,style,id])=>{
      const door=style==='gate'||style==='door';
      const bottom=style==='gate'||door||shop?ground(u,shop)+.02:high?1.39:1.55;
      const width=style==='gate'?2.54:shop?2.16:door?1.44:1.46;
      return {u,style,id,width,bottom,top:style==='gate'?4.28:shop?3.6:floor-.84};
    });
    function course(left,right,bottom,top,face,d=.0){
      if(right-left<.005 || top-bottom<.005)return;
      block(face,(left+right)/2,(bottom+top)/2,(d-.36)/2,right-left,top-bottom,d+.36);
    }
    const rows=[y0,.085,.68];
    const rowHeight=(floor-.84-.68)/8;
    for(let i=1;i<=8;i++)rows.push(.68+i*rowHeight);
    rows.push(floor-.24,floor,sill,lintel,eave);
    for(let j=0;j+1<rows.length;j++){
      const lo=rows[j],hi=rows[j+1];
      const stroke=(l,r,bm,tp)=>{
        const basal=hi<=.68;
        const mat=basal?p.base:hi<=floor&&shop?p.cream:tint;
        const cut=hi<=floor-.84+.01&&!shop&&!basal;
        course(l,r,bm,tp,cut?p.shadow:mat,basal?.045:cut?-.024:0);
        const len=r-l;
        if(len<=.065)return;
        if(cut && tp-bm>.10){
          block(mat,(l+r)/2,(bm+tp)/2,.019,len-.009,tp-bm-.023,.095);
          if(!classic || j%2===0)block(mat,(l+r)/2,(bm+tp)/2,.074,len-.078,tp-bm-.082,.043);
        }else if(basal && tp-bm>.05){
          const n=Math.max(1,Math.round(len/.896));
          for(let k=0;k<n;k++)block((k+j)%4?p.base:p.baseAlt,l+(k+.5)*len/n,(bm+tp)/2,.072,
            len/n-.012,tp-bm-.012,.066);
        }
      };
      let start=a;
      for(const {u,bottom,width,top} of openings){
        const upstairs=lo>=sill && hi<=lintel;
        if(!upstairs && (lo>=top-.001 || hi<=bottom))continue;
        const r=upstairs?.768:width/2;
        stroke(start,u-r,lo,hi);
        if(!upstairs && lo<bottom)stroke(u-r,u+r,lo,bottom);
        if(!upstairs && hi>top+.001)stroke(u-r,u+r,top,hi);
        start=u+r;
      }
      stroke(start,b,lo,hi);
    }
    trim(p.cream,x,w,floor,[[-.36,.196,.185],[-.182,.21,.132],[-.028,.105,.254],[.072,.075,.17]]);
    block(p.shadow,x,floor-.122,.161,w,.046,.138);
    block(p.chalk,x,floor+.12,.083,w,.055,.246);
    for(const {u,style,id,width,bottom,top} of openings){
      if(style==='gate')portal(u,bottom,width);
      else if(style==='door'){
        block(p.oak,u,(bottom+top)/2,-.058,width,top-bottom,.18);
        for(const y of [1.50,3.10]){
          block(p.shadow,u,y,.035,width-.156,1.42,.05);
          block(p.slate,u,y,.063,width-.208,1.36,.03);
        }
        block(p.bronze,u-.49,1.25,.126,.055,.59,.099);
      }else{
        sash(u,bottom,top,width,id,shop);
        if(!shop){
          block(p.cream,u,top+.21,.10,.41,.38,.204);
          block(p.chalk,u,top+.02,.13,.31,.16,.244);
          block(p.shadow,u,.936,.015,.94,.376,.19);
          block(p.iron,u,.93,.114,.83,.31,.05);
          for(let i=-4;i<=4;i++)block(p.bronze,u+i*.087,.93,.149,.022,.31,.054);
        }
      }
      sash(u,sill,lintel,1.536,id+3);
      upperDecor(u,1.536,sill,lintel,rich);
    }
    const pilasters=[a+.39,...axes.slice(1).map(([v],i)=>(axes[i][0]+v)/2),b-.39];
    for(const [i,u] of pilasters.entries()){
      if(rich)column(u,floor+.17,eave-.78,classic && (i===2||i===3));
      else {
        for(let j=0;j<12;j++)block(p.cream,u,floor+.372+j*.466,.034,.48,.444,.12);
      }
      if(!shop){
        const half=i===0||i===pilasters.length-1;
        for(let j=0;j<8;j++){
          const y=.68+(j+.5)*rowHeight;
          const len=half?.60:classic?.91:.675;
          block(tint,u,y,.124,len,rowHeight-.026,.103);
          block(tint,u,y,.191,len-.086,rowHeight-.119,.049);
        }
      }
    }
    cornice(x,w,eave,rich?p.chalk:p.cream);
  }
  elevation(-.4,0,sideAngle);
  const bays=(...values)=>values.map(([d,style],id)=>[-D(d),style,id]);
  frontage(-D(39.15),-D(19.05),bays([37.06],[33.05],[29.0,'gate'],[24.98],[21.03]),12.50,p.ashlar,'palace');
  frontage(-D(19.05),-D(11.62),bays([16.42],[13.31]),11.60,p.ashlar,'palace');
  frontage(-D(11.62),-D(1.59),bays([9.91],[6.55,'door'],[3.71]),11.60,p.yellow,'wing');
  // Single flush nameplate beside the portal, independent of ad campaigns.
  block(p.bronze,-D(26.99),2.04,.23,1.08,.385,.055);
  place(p.plaque,new THREE.PlaneGeometry(1.038,.344),-D(26.99),2.04,.26);
  for(const [d,h] of [[11.62,11.44],[19.1,12.39],[38.91,12.36]]){
    const u=-D(d);
    place(p.bronze,new THREE.CylinderGeometry(.076,.085,h+.56,12),u,h/2-.28,.298);
    for(let j=0;j<6;j++)block(p.iron,u,1.1+j*1.98,.253,.189,.064,.272);
  }

  elevation(0,.37,.006);
  frontage(1.56,11.50,[[4.06,null,7],[6.85,null,8],[9.54,null,9]],11.6,p.yellow,'shop');
  block(p.rose,6.53,4.059,.124,9.936,.712,.186);
  block(p.frame,6.35,4.227,.232,.40,.083,.05);
  block(p.frame,6.35,4.003,.232,.111,.469,.05);
  for(const k of [-2,-1,1,2])block(p.frame,6.35+k*.224,4.071,.232,.081,.081,.05);
  // Courtyard masonry stops behind the reveals, including at the diagonal
  // cut through the turret. The northeast perimeter abuts 3124 and 2183.
  wall=house;
  function volume(points,y,h){
    const outline=new THREE.Shape(points.map(([x,z])=>new THREE.Vector2(x,-z)));
    const shape=new THREE.ExtrudeGeometry(outline,{depth:h,bevelEnabled:false});
    shape.rotateX(-Math.PI*.5);
    place(p.ashlar,shape,0,y,0);
  }
  volume([[.24,-1.45],[-2.65,-39.15],[6.62,-39.84],[9.78,-40.36],[9.8,-37.9],
    [10.71,-20.10],[11.5,0],[1.35,-.18]],-1.2,12.855);
  volume([[-1.16,-19.05],[-2.65,-39.15],[6.62,-39.84],[9.78,-40.36],[9.8,-37.9],
    [10.71,-20.10],[10.75,-19.05]],11.65,.85);
  for(const [x,z,r,w,h] of [[11.5,0,Math.atan2(20.1,-.79),20.12,11.63],
    [10.71,-20.1,Math.atan2(17.8,-.91),17.81,12.48],[9.8,-37.9,Math.PI/2,2.46,12.48],
    [9.78,-40.36,-Math.PI+.095,13.07,12.48]]){
    elevation(x,z,r);
    cornice(w/2,w,h,p.cream);
  }
  wall=house;
  // Survey sections: front cross wing, lower connecting ridge, raised
  // cross wing over the coach entry. Use metric UVs on each roof plane.
  function plane(...corners){
    const g=new THREE.BufferGeometry(),pts=[],uv=[];
    const vs=corners.map(v=>new THREE.Vector3(...v));
    const a=vs[0],along=vs[1].clone().sub(a).normalize();
    const normal=along.clone().cross(vs[2].clone().sub(a)).normalize();
    const across=normal.clone().cross(along);
    for(const point of vs){
      const offset=point.clone().sub(a);
      uv.push(offset.dot(along)/3.7,offset.dot(across)/3.7);
      pts.push(...point.toArray());
    }
    const ids=[];
    for(let i=1;i<vs.length-1;i++)ids.push(0,...(normal.y<0?[i+1,i]:[i,i+1]));
    g.setIndex(ids);
    g.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    g.computeVertexNormals();
    place(p.roof,g,0,0,0);
  }
  function ridge(a,b){
    const start=new THREE.Vector3(...a),end=new THREE.Vector3(...b);
    const mid=start.clone().lerp(end,.5),dif=end.clone().sub(start);
    const cap=place(p.terracotta,new THREE.CylinderGeometry(.124,.124,dif.length(),10),...mid.toArray());
    cap.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),dif.normalize());
  }
  const f=ridgePoint;
  const B=[11.64,11.69,.55],R=f(3.5,7.1,15.4),T=f(12,7.1,15.4);
  const K=f(-.72,15.2,11.69),L=f(11.9,15.2,11.69);
  const W=f(-.72,19.05,11.69),E=f(12,19.05,11.69);
  const P=f(3.5,12.4,14),Q=f(3.5,19.05,14);
  // The roof terminates at the circular drum. A full rectangular eave
  // would poke through the masonry, below the round window.
  const inside=[.38,12.58,-1.23];
  plane([1.54,11.69,.55],B,T,R,inside);
  plane(B,T,L);
  plane(f(-.72,1.58,11.69),K,P,R,inside);
  plane(K,L,T,R,P);
  plane(K,W,Q,P);plane(L,E,Q,P);
  ridge(R,T);ridge(f(.75,2.1,13.01),R);ridge(R,P);ridge(P,Q);ridge(K,P);
  const U=f(-.72,19,12.59),V=f(12.1,19,12.59);
  const F=f(-.72,39.46,12.59),G=f(12.91,40.56,12.59);
  const J=f(2.84,29.8,15.6),N=f(12.51,29.8,15.6);
  plane(U,V,N,J);plane(F,G,N,J);plane(U,F,J);plane(V,G,N);
  ridge(U,J);ridge(F,J);ridge(J,N);
  for(const [u,d,h] of [[4.5,22,16.7],[8.95,6.17,16.15]]){
    const [x,,z]=f(u,d,0);
    block(p.ashlar,x,(h+12)*.5,z,.76,h-12,.68);
    block(p.bronze,x,h,z,.94,.13,.86);
  }
  const turret=createHekschovTower(p);
  turret.position.set(.9,0,-.88);
  house.add(turret);
  return batch(house);
}

export function createHekschov(dem,mats,height=HEKSCHOV_EAVE){
  const origin=dem.heightAt(...O);
  const ground=(u,shop)=>{
    const coords=shop?plan(u,.37):plan(sideX(-u),u);
    return dem.heightAt(...coords)-origin+.278;
  };
  const group=houseGeometry(palette(mats),ground);
  group.name='RS_2182';
  group.rotation.y=yaw;
  group.position.set(O[0],origin,O[1]);
  group.scale.y=height/HEKSCHOV_EAVE;
  return group;
}
