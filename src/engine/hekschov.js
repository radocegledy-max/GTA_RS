import {landmarkEnvelope,roofFaces} from './landmarkRoofs50.js';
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
const boundary=[[-.53,-1.7],[-3.26,-39.12],[6.62,-39.84],[9.78,-40.36],[9.8,-37.9],
  [10.71,-20.10],[11.5,0],[11.54,.30],[1.68,.37], [.08,.44],[-.65,-.43]];
export const hekschovCollider={type:'poly',pts:boundary.map(v=>plan(...v))};
const paletteCache=new WeakMap();

function palette(mats){
  if(paletteCache.has(mats))return paletteCache.get(mats);
  const p={};
  for(const [key,[color,roughness,metalness]] of Object.entries(finishes)){
    const plaster=['yellow','chalk','cream','ashlar','shopWall','shadow','base','baseAlt'].includes(key);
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
    const h=t-b,cy=(b+t)/2,offset=shop?.08:0;
    const frame=shop?p.iron:p.frame;
    const mat=[p.mirror,p.slate,p.glass,p.night,p.glass,p.slate][id%6];
    block(p.reveal,x,cy,-.245-offset,w+.06,h+.06,.084);
    block(mat,x,cy,-.178-offset,w-.055,h-.055,.035);
    for(const k of [-1,1]){
      block(p.shadow,x+k*(w/2+.033),cy,-.095-offset/2,.075,h,.26+offset);
      block(frame,x+k*(w/2-.066),cy,-.118-offset,.117,h,.105);
      block(frame,x,cy+k*(h/2-.063),-.119-offset,w,.12,.102);
      if(!shop){
        block(p.chalk,x+k*(w/2+.09),cy,.034,.165,h,.11);
        block(p.cream,x+k*(w/2+.16),cy,.08,.04,h,.115);
      }
    }
    const bar=t-h*(shop?.2:.302);
    block(frame,x,bar,-.11-offset,w,.11,.13);
    block(frame,x,(bar+b)/2,-.106-offset,.084,bar-b,.118);
    if(shop)block(frame,x,(bar+t)/2,-.11-offset,.064,t-bar,.07);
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

  function upperDecor(x,w,b,t,rich,arched=true){
    // The shallow segmental pediments sit above, not on the glazing.
    if(arched){
      bow(p.shadow,x,t+.304,.104,w+.50,.34,.075);
      bow(p.chalk,x,t+.356,.149,w+.57,.367,.081);
    }else{
      block(p.shadow,x,t+.406,.077,w+.61,.144,.226);
      block(p.cream,x,t+.49,.122,w+.66,.108,.269);
    }
    if(!rich)return;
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
    const r=w*.5, spring=2.98;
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
  // The two street entrances differ in both the glazing and the transom.
  // Distances from the turret are measured along the wall, not along X.
  function streetDoor(u,b,w,t,wide){
    const l=u-w/2;
    const frame=wide?p.bronze:p.oak;
    block(p.reveal,u,(b+t)/2,-.25,w,t-b,.115);
    block(p.slate,u,(b+t)/2,-.177,w-.09,t-b-.05,.035);
    for(const k of [-1,1]){
      const x=u+k*(w/2-.046);
      block(frame,x,(b+t)/2,-.102,.092,t-b,.15);
      block(p.cream,x+k*.143,(b+t)/2,.048,.17,t-b+.08,.19);
    }
    if(wide){
      // Tall dark timber door under the pale pair of upper lights.
      for(const h of [b+.11,1.56,2.52,3.98,t-.06])
        block(frame,u,h,-.104,w-.10,.12,.143);
      block(frame,u,(b+2.52)/2,-.102,.086,2.52-b,.154);
      for(const k of [-1,1]){
        block(p.glass,u+k*w*.25,.5*(b+1.57),-.14,w*.5-.18,1.27-b,.041);
        block(frame,u+k*w*.25,2.04,-.11,w*.5-.095,.87,.11);
      }
      block(p.mirror,u,3.25,-.138,w-.22,1.32,.052);
      block(p.gold,u-.125,1.14,-.014,.042,.38,.058);
    }else{
      // The short entrance has a glazed top panel over a solid spandrel.
      block(p.oak,u,(b+2.51)/2,-.121,w-.16,2.51-b,.08);
      block(p.slate,u-.06,(b+2.48)/2,-.069,w-.37,2.29-b,.051);
      block(p.bronze,u+w*.29,1.18,-.034,.039,.35,.052);
      block(p.base,u,2.96,-.092,w-.14,.91,.089);
      block(p.mirror,u,3.96,-.117,w-.14,.86,.066);
      for(const h of [2.49,3.46,t-.06])block(frame,u,h,-.041,w-.12,.091,.143);
      for(let j=1;j<4;j++)block(p.frame,l+j*w*.25,3.95,-.061,.049,.89,.071);
    }
    block(p.cream,u,t+.083,.059,w+.29,.16,.196);
  }
  // Stone courses stop at the reveal of every opening. A dark inner skin
  // closes the interior at 32 cm depth, behind the glass and transoms.
  function frontage(a,b,axes,eave,tint,kind){
    const x=(a+b)/2,w=b-a,classic=kind==='palace',shop=kind==='shop';
    const rich=classic||shop;
    const floor=shop?5.03:5.19, sill=shop?6.14:6.33, lintel=shop?8.53:8.84;
    const upperWidth=shop?1.35:classic?1.46:1.32;
    const plain=kind==='plain';
    const y0=-1.24;
    block(tint,x,(eave+y0)/2,-.55,w,eave-y0,.46);
    const openings=axes.map(([u,style,id])=>{
      const door=style==='gate'||style==='door'||style==='timber';
      const bottom=shop?1.08:door?ground(u,shop)+.02:2.16;
      const width=style==='gate'?2.8:shop?(id===7?1.65:1.96):door?1.38:classic?1.46:1.32;
      return {u,style,id,width,bottom,top:style==='gate'?4.38:shop?3.2:4.43};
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
        const mat=basal?p.base:hi<=floor&&shop?p.shopWall:tint;
        const cut=hi<=floor-.84+.01&&!shop&&!plain&&!basal;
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
      for(const {u,bottom,width,top,style} of openings){
        const upstairs=lo>=sill && hi<=lintel;
        if(!upstairs && (style==='blank'||lo>=top-.001||hi<=bottom))continue;
        const r=upstairs?upperWidth/2:width/2;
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
      else if(style==='door'||style==='timber')streetDoor(u,bottom,width,top,style==='timber');
      else if(style!=='blank'){
        sash(u,bottom,top,width,id,shop);
        if(shop){
          block(p.base,u,.88,.036,width+.09,.398,.083);
          block(p.bronze,u,1.049,.058,width+.115,.062,.197);
          block(p.rose,u,2.994,-.135,width-.175,.286,.043);
          block(p.cream,u,3.349,.118,width+.21,.16,.31);
        }else{
          block(p.cream,u,top+.21,.10,.41,.38,.204);
          block(p.chalk,u,top+.02,.13,.31,.16,.244);
          block(p.shadow,u,.936,.015,.94,.376,.19);
          block(p.iron,u,.93,.114,.83,.31,.05);
          for(let i=-4;i<=4;i++)block(p.bronze,u+i*.087,.93,.149,.022,.31,.054);
        }
      }
      sash(u,sill,lintel,upperWidth,id+3);
      const arched=shop||(classic?id>0&&id<4:plain||Math.abs(u+D(12.95))<.01);
      upperDecor(u,upperWidth,sill,lintel,rich,arched);
    }
    const pilasters=[a+.39,...axes.slice(1).map(([v],i)=>(axes[i][0]+v)/2),b-.39];
    for(const [i,u] of pilasters.entries()){
      if(rich)column(u,floor+.17,shop?eave-.78:10.73,classic && (i===2||i===3));
      if(!shop&&!plain){
        const half=i===0||i===pilasters.length-1;
        for(let j=0;j<8;j++){
          const y=.68+(j+.5)*rowHeight;
          const len=half?.56:classic?.91:.49;
          block(tint,u,y,.124,len,rowHeight-.026,.103);
          block(tint,u,y,.191,len-.086,rowHeight-.119,.049);
        }
      }
    }
    if(shop){
      trim(p.cream,x,w,10.06,[[-.17,.094,.115],[0,.21,.157],[.2,.15,.19],[.48,.46,.115]]);
      cornice(x,w,eave,p.chalk);
    }
    else{
      // The forward cornice stays below the set-back roof lip. Only the
      // five palace bays have a tall frieze above the upper columns.
      if(classic){
        trim(p.cream,x,w,10.05,[[-.17,.105,.17],[0,.24,.235],[.21,.135,.27],[.48,.46,.148]]);
        trim(p.shadow,x,w,10.72,[[0,.079,.208]]);
      }
      cornice(x,w,11.35,p.cream);
      trim(p.cream,x,w,11.26,[[-.11,.12,.43],[.016,.134,.56]]);
      block(p.bronze,x,11.367,.243,w,.048,.645);
    }
  }
  elevation(-.4,0,sideAngle);
  const bays=(...values)=>values.map(([d,style],id)=>[-D(d),style,id]);
  // Source runs 52 and 54 resolve eleven upper bays. Their separate
  // pavement and corner ties agree on a solid lower bay by the turret,
  // both street doors and five windows above the ashlar wing.
  frontage(-D(39.15),-D(19.05),bays([37.05],[33.05],[29.14,'gate'],[25.19],[21.39]),12.50,p.ashlar,'palace');
  frontage(-D(19.05),-D(11.62),bays([18.04],[16.04,'timber'],[12.95]),11.60,p.ashlar,'wing');
  frontage(-D(11.62),-D(6.05),bays([9.64,'door'],[7.64]),11.60,p.yellow,'wing');
  frontage(-D(6.05),-D(1.59),bays([3.74,'blank']),11.60,p.yellow,'plain');
  // Single flush nameplate beside the portal, independent of ad campaigns.
  block(p.bronze,-D(26.99),2.04,.23,1.08,.385,.055);
  place(p.plaque,new THREE.PlaneGeometry(1.038,.344),-D(26.99),2.04,.26);
  for(const [d,h] of [[11.62,11.44],[19.1,12.39],[38.91,12.36]]){
    const u=-D(d);
    place(p.bronze,new THREE.CylinderGeometry(.076,.085,h+.56,12),u,h/2-.28,.298);
    for(let j=0;j<6;j++)block(p.iron,u,1.1+j*1.98,.253,.189,.064,.272);
  }

  elevation(0,.37,.006);
  // Square front, pass 54. The display panes stop on a common raised
  // sill. The only entrance on this corner is in the separate turret.
  frontage(1.56,11.50,[[4.12,null,7],[7.01,null,8],[9.79,null,9]],11.6,p.shopWall,'shop');
  block(p.bronze,6.60,4.122,.053,9.46,.75,.111);
  block(p.rose,6.60,4.122,.124,9.36,.664,.186);
  block(p.frame,6.60,4.271,.232,.40,.083,.05);
  block(p.frame,6.60,4.047,.232,.111,.469,.05);
  for(const k of [-2,-1,1,2])block(p.frame,6.60+k*.224,4.115,.232,.081,.081,.05);
  // Courtyard masonry stops behind the reveals, including at the diagonal
  // cut through the turret. The northeast perimeter abuts 3124 and 2183.
  wall=house;
  function volume(points,y,h){
    const outline=new THREE.Shape(points.map(([x,z])=>new THREE.Vector2(x,-z)));
    const shape=new THREE.ExtrudeGeometry(outline,{depth:h,bevelEnabled:false});
    shape.rotateX(-Math.PI*.5);
    place(p.ashlar,shape,0,y,0);
  }
  // Keep the courtyard cores below the low saddle between the transverse
  // wings. A single taller volume used to poke through the inner pitches.
  volume([[.24,-1.45],[-2.65,-39.15],[6.62,-39.84],[9.78,-40.36],[9.8,-37.9],
    [10.71,-20.10],[11.5,0],[1.35,-.18]],-1.2,10.81);
  const ring=[[1.54,.55],[11.64,.55],[10.78,-20.1],[9.86,-37.9],[9.84,-40.41],
    [6.61,-39.88],[-3.59,-39.37],[-2.11,-19.05],[-.83,-1.59],[.38,-1.23]];
  // Two changes of pitch on each cross wing. The long ridge parallel to
  // I. Hatvaniho is lower than those two crests. Return the roof into the
  // turret drum, keeping the tower and the measured street façades intact.
  const west=[1.775,-.1233,11.4456];
  const front=[[-.0152,-.2232,13.7971],[-.0147,.228,16.7336],
    [-.0084,.7569,22.4342],[.1584,-.0302,13.5991],[0,-2.14,9.89]];
  const rear=[west,[-.0307,.2576,23.1167],[-.069,-.2272,8.7367],
    [-.1054,-.7491,-4.5402],[.0119,.7536,39.9023],[.1584,-.0302,13.5991]];
  // The small dark recess at the back is also visible in the orthophoto.
  const wings=[
    [[.637,-.0387,11.8268],[-.7258,.0666,16.5659]],
    [...front,[.637,-.0387,11.8268]],
    [...front,[0,20,126.6],west],
    [[0,0,12.32],[0,2,18.3]],
    [...rear,[-30,0,204]],
    [...rear,[0,30,887]],
    [...rear,[0,-30,-938]],
    [...rear,[-.3589,.0758,17.7057]],
    [[0,0,11.69],[-1.2,.0876,16.1]],
    [[0,0,12.56],[-2,.146,13.1],[0,-35,-654.15]],
    [[0,0,11.7],[0,2.4,15.4]]
  ];
  const tiles=roofFaces(),walls=roofFaces();
  landmarkEnvelope(ring,9.65,wings,(pts,uv,slope)=>{
    (slope>5?walls:tiles).face(pts,uv);
  },(i,a,b)=>{
    const [x,z]=ring[i],[u,v]=ring[(i+1)%ring.length];
    const y=i===0||i===7?11.55:i===6?12.42:9.55;
    walls.edge(a,b,y,[z-v,0,u-x]);
  });
  place(p.ashlar,walls.finish(),0,0,0);
  place(p.roof,tiles.finish(),0,0,0);
  // Cap the measured upper creases and seat both stacks on the front
  // intersection. The tower heights are independent of this profile.
  function ridge(a,b){
    const start=new THREE.Vector3(...a),end=new THREE.Vector3(...b);
    const mid=start.clone().lerp(end,.5),dif=end.clone().sub(start);
    const cap=place(p.terracotta,new THREE.CylinderGeometry(.104,.104,dif.length(),10),...mid.toArray());
    cap.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),dif.normalize());
  }
  ridge([8,15.11,-6.51],[11.24,15.06,-6.51]);
  ridge([4.3,15.21,-29.95],[6.28,15.10,-30.11]);
  for(const [x,z,width,top] of [[3.98,-8.37,1.04,15.72],[10.38,-8.76,.64,15.64]]){
    block(p.ashlar,x,top-.9,z,width,1.65,.62);
    block(p.bronze,x,top-.065,z,width+.18,.13,.8);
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
