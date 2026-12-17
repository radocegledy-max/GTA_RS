import {liveWeather} from './liveWeather.js';
import * as THREE from 'three';
import earcut from 'earcut';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import './cadastral3d.css';

const number = n => n.toLocaleString('sk-SK');
const east = 111320 * Math.cos(48.3827*Math.PI/180);
const project = ([lon,lat]) => [(lon-20.0222)*east,(48.3827-lat)*111320];
const use = {
  individualResidence:'Rodinné bývanie', ancillary:'Vedľajšia stavba',
  industrial:'Priemysel', publicServices:'Verejné služby', residential:'Bývanie',
  commerceAndServices:'Obchod a služby', trade:'Obchod', office:'Kancelárie',
  agriculture:'Poľnohospodárstvo', residenceForCommunities:'Spoločné bývanie',
};

function geometry(positions) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  return geo;
}
function lines(positions,color) {
  return new THREE.LineSegments(geometry(positions),new THREE.LineBasicMaterial({color}));
}
function boundaries(rings,target,y) {
  for (const ring of rings) {
    for(let i=1;i<ring.length;i++) {
      const [x,z]=ring[i-1], [xx,zz]=ring[i];
      target.push(x,y,z,xx,y,zz);
    }
  }
}

// Batch triangles and keep their feature index for picking. Point records
// have no footprint and are represented only by a pin at the reported height.
function buildings(features,scene) {
  const xyz=[],rgb=[],owners=[],pins=[],stems=[],pinOwners=[],ranges=[];
  const base = new THREE.Color('#147f79'), flat = new THREE.Color('#8a989e');
  const top = new THREE.Color('#5ab6a7');
  let measured=0;
  for (const [i,f] of features.entries()) {
    const {properties:p,geometry:g} = f;
    const h = p.heightAboveGround;
    if(g.type==='Point') {
      const [x,z] = project(g.coordinates);
      pins.push(x,h,z);
      stems.push(x,0,z,x,h,z);
      pinOwners.push(i);
      continue;
    }
    const start=xyz.length/3, ringPoints=[],holes=[];
    if(h!=null) measured++;
    for(const ring of g.coordinates) {
      if(ringPoints.length) holes.push(ringPoints.length/2);
      const points=ring.map(project);
      for(let j=1;j<points.length;j++) {
        const [x,z]=points[j-1], [xx,zz]=points[j];
        ringPoints.push(x,z);
        if(h==null) continue;
        const length=Math.hypot(xx-x,zz-z)||1;
        const bright=.55+.47*Math.abs((xx-x)*.91+(zz-z)*.41)/length;
        xyz.push(x,0,z,xx,0,zz,xx,h,zz, x,0,z,xx,h,zz,x,h,z);
        for(let v=0;v<6;v++) {
          const k=bright*(v===0 || v===1 || v===3 ? .65 : 1);
          rgb.push(base.r*k,base.g*k,base.b*k);
        }
      }
    }
    const color=h!=null?top:flat;
    for(const index of earcut(ringPoints,holes)) {
      xyz.push(ringPoints[2*index],h??0,ringPoints[2*index+1]);
      rgb.push(color.r,color.g,color.b);
    }
    ranges[i]=[start,xyz.length/3-start];
    while(owners.length<xyz.length/9) owners.push(i);
  }
  // Thin ambient shadow on the reference plane, derived from the same
  // geometry. A single opaque silhouette avoids overlapping darker strips.
  const projected=new Float32Array(xyz.length);
  for(let i=0;i<xyz.length;i+=3) {
    projected[i]=xyz[i]+xyz[i+1]*.32;
    projected[i+1]=-.10;
    projected[i+2]=xyz[i+2]+xyz[i+1]*.23;
  }
  scene.add(new THREE.Mesh(geometry(projected),new THREE.MeshBasicMaterial({color:0xcddad6,side:THREE.DoubleSide})));
  const geo = geometry(xyz);
  geo.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
  const mesh = new THREE.Mesh(geo,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide}));
  const dots = new THREE.Points(geometry(pins),new THREE.PointsMaterial({color:0x214682,size:6,sizeAttenuation:false}));
  scene.add(mesh,dots,lines(stems,0x214682));
  let highlight;
  function select(index) {
    if(highlight) {
      scene.remove(highlight); highlight.geometry.dispose(); highlight.material.dispose();
      highlight=null;
    }
    if(index==null) return;
    if(ranges[index]) {
      const [start,count] = ranges[index];
      const active=geometry(geo.attributes.position.array.slice(start*3,(start+count)*3));
      const colors=new Float32Array(count*3);
      const orange=new THREE.Color(0xef8625);
      for(let j=0;j<count;j++) {
        const k=geo.attributes.color.getY(start+j) > .35 ? 1 : .6;
        colors[3*j]=orange.r*k;
        colors[3*j+1]=orange.g*k;
        colors[3*j+2]=orange.b*k;
      }
      active.setAttribute('color',new THREE.BufferAttribute(colors,3));
      highlight = new THREE.Mesh(active,new THREE.MeshBasicMaterial({
        side:THREE.DoubleSide,vertexColors:true,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2
      }));
    } else {
      const pos=pinOwners.indexOf(index)*3;
      highlight = new THREE.Points(geometry(pins.slice(pos,pos+3)),new THREE.PointsMaterial({color:0xef8625,size:10}));
    }
    highlight.renderOrder=3;
    scene.add(highlight);
  }
  return {measured,points:pinOwners.length,select,pick(ray) {
    const [hit]=ray.intersectObjects([mesh,dots]);
    if(hit) return hit.object===mesh ? owners[hit.faceIndex] : pinOwners[hit.index];
  }};
}

export async function openMunicipality() {
  const [data,parcels]=await Promise.all(['rs-stavby.geojson','rs-parcels.json'].map(async name=>{
    const r=await fetch('/data/'+name);
    if(!r.ok) throw new Error('Nedostupné údaje '+name);
    return r.json();
  }));
  const id=new URLSearchParams(location.search).get('id');
  const parcel = parcels.find(p=>p.id===id);
  const scene=new THREE.Scene();
  scene.background=new THREE.Color('#edf1ee');
  const camera=new THREE.OrthographicCamera(-1,1,1,-1,.1,100000);
  const renderer=new THREE.WebGLRenderer({antialias:true});
  renderer.setPixelRatio(Math.min(2,window.devicePixelRatio));
  const records=buildings(data.features,scene);
  const edges=[],focus=[],bounds=new THREE.Box2(),chosen=new THREE.Box2();
  const linked=new Map();
  for(const p of parcels) {
    if(p.id.endsWith('.C')) boundaries(p.rings,edges,-.03);
    for(const ring of p.rings) for(const [x,z] of ring) {
      bounds.expandByPoint({x,y:z});
      if(p===parcel) chosen.expandByPoint({x,y:z});
    }
    for(const s of p.stavby) {
      if(!linked.has(s.ref)) linked.set(s.ref,[]);
      linked.get(s.ref).push(p);
    }
  }
  const border=lines(edges,0x597379);
  border.material.transparent=true;
  scene.add(border);
  if(parcel) {
    boundaries(parcel.rings,focus,.1);
    const outline=lines(focus,0xbd4800);
    outline.material.depthTest=false;
    outline.renderOrder=5;
    scene.add(outline);
  }
  document.title='Rimavská Sobota · 3D prehľad stavieb';
  document.body.className='rs-municipality';
  document.body.innerHTML=`
    <aside><nav><a href="/">← Do mesta</a><a id="back">Mapa parciel</a></nav>
    <p class="eyebrow">RIMAVSKÁ SOBOTA</p><h1>Stavby v 3D</h1>
    <div id="obec-weather"></div>
    <section id="views"><button id="center">Centrum</button><button id="all">Celá obec</button></section>
    <button id="parcel" hidden></button><p id="notice"></p>
    <div class="legend">
      <div><i></i>Meraná výška <b>${number(records.measured)}</b></div>
      <div><i></i>Pôdorys bez výšky <b>${number(data.features.length-records.measured-records.points)}</b></div>
      <div><i></i>Bod s výškou <b>${number(records.points)}</b></div>
    </div>
    <label><input id="edges" type="checkbox" checked> Hranice parciel registra C</label>
    <div id="info" aria-live="polite"></div>
    <p>Rovný podklad a jednoduché objemy bez modelovania striech. Oranžový obrys označuje vybranú parcelu.</p>
    <footer>ZBGIS · Geodetický a kartografický ústav Bratislava, ÚGKK SR · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a><br>Úpravy pre 3D zobrazenie.</footer>
    </aside>
    <main>
      <button id="north" title="Otočiť na sever" aria-label="Otočiť na sever">S<br>▲</button>
      <div class="zoom"><button id="in" aria-label="Priblížiť">+</button><button id="out" aria-label="Oddialiť">−</button></div>
      <span class="hint">Ťahaním otáčaj · pravým tlačidlom posúvaj · kolieskom približuj</span>
      <span id="scale"></span>
    </main>`;
  const el=id=>document.getElementById(id);
  const stage=document.querySelector('main');
  const canvas=renderer.domElement;
  stage.append(canvas);
  el('back').href=parcel?'/parcely.html?id='+encodeURIComponent(id):'/parcely.html';
  const controls=new OrbitControls(camera,canvas);
  controls.screenSpacePanning=false;
  controls.zoomToCursor=true;
  controls.minPolarAngle=.03;
  controls.maxPolarAngle=1.38;
  controls.maxZoom=65;
  controls.minZoom=.008;
  controls.touches.ONE=THREE.TOUCH.PAN;
  controls.touches.TWO=THREE.TOUCH.DOLLY_ROTATE;
  function draw(){
    const units=1/camera.zoom;
    el('north').style.transform='rotate('+controls.getAzimuthalAngle()+'rad)';
    const scale=[1,2,5,10,20,50,100,200,500,1000,2000,5000,10000].filter(n=>n<units*100).pop()||1;
    el('scale').textContent=number(scale)+' m';
    el('scale').style.width=scale/units+'px';
    border.material.opacity=Math.min(.39,Math.max(.09,camera.zoom*.27));
    renderer.render(scene,camera);
  }
  function resize(){
    const w=stage.clientWidth,h=stage.clientHeight;
    renderer.setSize(w,h);
    Object.assign(camera,{left:-w/2,right:w/2,top:h/2,bottom:-h/2});
    camera.updateProjectionMatrix(); draw();
  }
  function view(x,z,w,h,near=false){
    controls.target.set(x,0,z);
    camera.position.set(x,34000,z+(near?28000:14500));
    camera.zoom=.84*Math.min(stage.clientWidth/w,stage.clientHeight/h);
    camera.updateProjectionMatrix();
    controls.update(); draw();
  }
  function frame(box,near) {
    const c=box.getCenter(new THREE.Vector2()), size=box.getSize(new THREE.Vector2());
    view(c.x,c.y,Math.max(90,size.x),Math.max(90,size.y),near);
  }
  function details(index) {
    records.select(index);
    const info=el('info');
    info.textContent='Klikni na stavbu a zobraz jej údaje.';
    if(index==null) return;
    const p=data.features[index].properties;
    const h=p.heightAboveGround;
    info.innerHTML='<strong></strong><div></div><div></div><small></small>';
    info.children[0].textContent=use[p.currentUse?.split('/').pop()]||'Stavba';
    info.children[1].textContent=h==null?'Výška nie je uvedená':'Meraná výška '+number(h)+' m';
    info.children[2].textContent=p.horizontalGeometryEstimatedAccuracy==null
      ? 'Polohová presnosť neuvedená'
      : 'Odhad polohovej presnosti '+number(p.horizontalGeometryEstimatedAccuracy)+' m';
    info.children[3].textContent=p.localId;
    for(const match of linked.get(p.localId)||[]) {
      const a=document.createElement('a');
      a.textContent=match.ku+' · '+match.id.split('_')[1]+'';
      a.href='/parcely.html?id='+encodeURIComponent(match.id);
      info.append(a);
    }
  }
  el('center').onclick=()=>view(-330,-65,770,670,true);
  el('all').onclick=()=>frame(bounds,false);
  el('north').onclick=()=>{
    const offset=camera.position.clone().sub(controls.target);
    camera.position.copy(controls.target).add(new THREE.Vector3(0,offset.y,Math.hypot(offset.x,offset.z)));
    controls.update();
  };
  el('edges').onchange=()=>{border.visible=el('edges').checked;draw();};
  for(const [id,factor] of [['in',1.6],['out',1/1.6]]) el(id).onclick=()=>{
    camera.zoom=THREE.MathUtils.clamp(camera.zoom*factor,controls.minZoom,controls.maxZoom);
    camera.updateProjectionMatrix();draw();
  };
  let origin;
  canvas.addEventListener('pointerdown',e=>{origin=e;});
  canvas.addEventListener('pointerup',e=>{
    if(!origin||e.button!==0||Math.hypot(e.clientX-origin.clientX,e.clientY-origin.clientY)>5)return;
    const r=canvas.getBoundingClientRect();
    const ray=new THREE.Raycaster();
    ray.params.Points.threshold=5/camera.zoom;
    ray.setFromCamera({x:(e.clientX-r.left)*2/r.width-1,y:1-(e.clientY-r.top)*2/r.height},camera);
    details(records.pick(ray));draw();
  });
  resize();
  controls.addEventListener('change',draw);
  new ResizeObserver(resize).observe(stage);
  details();
  if(parcel) {
    el('parcel').hidden=false;
    el('parcel').textContent=parcel.ku+' · '+parcel.id.split('_')[1];
    el('parcel').onclick=()=>{
      const key=parcel.stavby.length===1
        ? data.features.findIndex(f=>f.properties.localId===parcel.stavby[0].ref) : -1;
      details(key>=0 ? key : undefined);
      frame(chosen,true);
    };
    el('parcel').click();
  } else {
    if(id) el('notice').textContent='Parcelu sa nepodarilo nájsť.';
    el('center').click();
  }
  // Keep the cadastral measurements and colour key legible at all times.
  liveWeather([el('obec-weather')],state=>{
    scene.background.setHex(0xedf1ee).lerp(new THREE.Color(0x192e46),state?.night??0);
    draw();
  });
}
