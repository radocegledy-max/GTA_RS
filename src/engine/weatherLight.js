import * as THREE from 'three';
import {createPrecipitation} from './precipitation.js';

const clamp=x=>Math.max(0,Math.min(x,1));
const mix=(from,to,t)=>new THREE.Color(from).lerp(new THREE.Color(to),clamp(t)).getHex();
const hex=color=>'#'+color.toString(16).padStart(6,'0');

// Geographic azimuth is clockwise from north (-Z), unlike Three's polar angle.
export function weatherLight(state){
  const {sunElevation:e,sunAzimuth,cloud,fog,night:n,rain,snow,clock,thunder}=state;
  const overcast=Math.max(cloud,Math.min(1,fog*1.35),(rain>0||snow>0) ? .78 : 0);
  const direct=Math.pow(1-overcast,1.8);
  const warmth=clamp(1-Math.abs(e-1)/15)*(1-overcast);
  const altitude=clamp(e/42);
  const day=1-n;
  const haze=clamp(.65*overcast+.35*fog);
  const horizon=mix(mix(mix(0xb9dbef,0xffac69,warmth),0xafb9c3,haze),0x21395e,n);
  const wet=Math.max(rain,snow);
  return {
    name:n>.55?'Noc v Rimavskej Sobote':warmth>.45?'Zlatá hodinka':'Deň v Rimavskej Sobote',
    isNight:n>.41,night:n,clock,live:true,
    azimuth:180-sunAzimuth, elevation:Math.max(1.5,e),sunU:(630-sunAzimuth)%360/360,
    sunColor:mix(mix(0xffefd8,0xffa05a,warmth),0x91b4f0,n),
    sunIntensity:(.08+3.45*Math.sqrt(altitude)*direct+.38*direct)*day+(thunder?0:.09)*n,
    hemiSky:mix(mix(0xb3dbff,0xd7e2eb,haze),0x84a4d5,n),
    hemiGround:mix(0x9c9886,0x354968,n),
    hemiIntensity:(.66+.93*haze)*day+.79*n,
    fogColor:horizon, fogDensity:.00034+n*.00056+overcast*.00032+fog*.0045+wet*.0024,
    exposure:1.04-.08*altitude-.12*n-(thunder ? .13 : 0),envIntensity:.74*day+.39*n,
    skyZenith:hex(mix(mix(0x17559d,0x737f92,overcast),0x030919,n)),
    skyMid:hex(mix(mix(0x589cd8,0x99a6b0,overcast),0x0d1d39,n)),
    skyHorizon:hex(horizon),
    groundHorizon:hex(mix(0x827d64,0x101827,n)),groundBottom:hex(mix(0x383731,0x080c14,n)),
    sunGlowCore:'rgba(255,244,218,'+direct*day+')',sunGlowMid:'rgba(255,196,126,'+direct*day*.45+')',
    cloudCount:Math.round(overcast*68),cloudTop:'rgba(238,241,245,'+(.82-.54*overcast)*day+')',
    cloudMid:'rgba(164,177,190,'+(.36-.2*overcast)*day+')'
  };
}

// Restore the actual original PBR parameters on switch-off or during dry weather.
export function streetWeather(scene,camera,mats){
  const drops=createPrecipitation(scene,camera);
  const surfaces=['parkingLot','roadPlain','roadMarked','hlavnePlazaGranite','hlavneRoadGranite','sidewalk','cobble']
    .map(key=>mats[key]).filter(m=>m?.isMeshStandardMaterial).map(m=>[m,m.color.clone(),m.roughness]);
  return {
    set(state){
      drops.setWeather(state||{});
      const wet=state?.rain ? .52+state.rain*.48 : 0;
      for(const [m,color,roughness] of surfaces){
        m.color.copy(color).multiplyScalar(1-.32*wet);
        m.roughness=roughness*(1-wet)+.24*wet;
      }
    },
    update:dt=>drops.update(dt)
  };
}
