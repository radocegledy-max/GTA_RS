import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {setApartmentTime} from './apartmentLights.js';
import './cityViews.css';

// Reproducible viewpoints in the same scene that is used for driving.
const places=[
  ['dom', 'Rohový dom',2972,[265.6,1.1,349.6],[257.7,1.4,331.1]],
  ['garaze','Garáže',640,[-801.68,.02,79.99],[-792.1,-1.04,67.69]],
  ['sidlisko','Sídlisko',602,[-786.16,8.4,-26.04],[-754.62,5.6,-22.56]],
  ['veziaky','Vežiaky',2310,[-496.66,11.45,315.88],[-501.21,9.79,284.49]],
  ['centrum','Námestie',2351,[-290,20,5],[-325,3,-70]]
];
const hours=[['den','Deň'],['podvecer','Podvečer'],['vecer','Večer']];
export function cityViews(scene,camera,renderer,env,mats,dem,params){
  const canvas=renderer.domElement;
  const nav=document.createElement('nav');
  nav.id='city-views';
  nav.setAttribute('aria-label','Prehliadka Rimavskej Soboty');
  nav.innerHTML='<a href="/">← Hra</a><select aria-label="Miesto"></select><button title="Zmeniť čas"></button><a id="open-model">Budova</a>';
  const list=nav.querySelector('select'), button=nav.querySelector('button');
  for(const [key,name] of places) list.add(new Option(name,key));
  const controls=new OrbitControls(camera,canvas);
  controls.enablePan=false;
  controls.minDistance=2;
  controls.maxDistance=140;
  let time=hours.findIndex(h=>h[0]===params.get('cas'));
  if(time<0) time=0;
  let request=0;
  const repaint=()=>{
    if(request)return;
    request=requestAnimationFrame(()=>{
      request=0;
      env.updateAnchor(controls.target,0);
      renderer.render(scene,camera);
    });
  };
  function lighting(){
    const mood=env.applyMood(time);
    setApartmentTime(mood);
    mats.streetLampBulb.emissiveIntensity=mood.isNight?3.2:.35;
    button.textContent=hours[time][1];
    updateAddress();
    repaint();
  }
  function updateAddress(){
    history.replaceState(null,'','?pohlad='+list.value+'&cas='+hours[time][0]);
  }
  function move(){
    const [,name,id,from,to]=places.find(p=>p[0]===list.value);
    controls.target.fromArray(to);
    camera.position.fromArray(from);
    controls.update();
    document.title=name+' · Rimavská Sobota';
    nav.querySelector('#open-model').href='/?budovy='+id;
    updateAddress();
    repaint();
  }
  const resize=()=>{
    renderer.setSize(innerWidth,innerHeight);
    camera.aspect=innerWidth/innerHeight;
    camera.fov=THREE.MathUtils.clamp(54/Math.min(1,camera.aspect),54,83);
    camera.updateProjectionMatrix();
    repaint();
  };
  controls.addEventListener('change',()=>{
    const p=camera.position;
    p.y=Math.max(p.y,dem.surfaceAt(p.x,p.z)+.68);
    repaint();
  });
  button.onclick=()=>{time=(time+1)%hours.length;lighting();};
  list.onchange=move;
  addEventListener('resize',resize);
  THREE.DefaultLoadingManager.onLoad=repaint;
  document.body.replaceChildren(canvas,nav);
  list.value=places.find(p=>p[0]===params.get('pohlad'))?.[0]||'dom';
  move();
  resize();
  lighting();
}
