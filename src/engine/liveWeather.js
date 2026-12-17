import {weatherState} from './weatherModel.js';
import './liveWeather.css';

const key='rs-weather-live-v1';
const fields='temperature_2m,weather_code,is_day,precipitation,rain,showers,snowfall,cloud_cover,visibility,wind_speed_10m,wind_direction_10m,relative_humidity_2m';
export const weatherURL='https://api.open-meteo.com/v1/forecast?'+new URLSearchParams({
  latitude:'48.383',longitude:'20.019',current:fields,wind_speed_unit:'ms',
  timeformat:'unixtime',timezone:'Europe/Bratislava',forecast_days:'1'
});
const minute=60000;
const time = new Intl.DateTimeFormat('sk-SK',{hour:'2-digit',minute:'2-digit',timeZone:'Europe/Bratislava'});
const fresh=(data,now)=>data && Number.isFinite(data.time) && now-data.time*1000<45*minute &&
  data.time*1000<=now+5*minute && Number.isFinite(data.weather_code);

// One feed for all controls in this document. Never request the player's location.
export function liveWeather(hosts, apply) {
  let on=false, current=null, pending=null, failed=false, next=0, timer=0, lastMinute=-1;
  const widgets=hosts.map(host=>{
    host.innerHTML='<button type="button" class="wx-toggle" role="switch" aria-label="Počasie podľa reality" aria-checked="false"><span class="wx-knob" aria-hidden="true"></span><span class="wx-label">Počasie podľa reality</span></button><span class="wx-info" aria-live="polite"></span><a class="wx-source" href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">Open-Meteo</a>';
    host.classList.add('rs-weather');
    const button=host.querySelector('button');
    button.onclick=()=>enable(!on);
    button.onkeydown=e=>{ if(e.key===' ' || e.key==='Enter')e.stopPropagation(); };
    return {host,button,info:host.querySelector('.wx-info')};
  });
  function render(now=Date.now()) {
    lastMinute=Math.floor(now/minute);
    const valid=on && fresh(current,now);
    // If offline we can still compute local sun position and twilight.
    const state=on ? weatherState(valid?current:{},now) : null;
    const label=!on?'':valid?
      [state.description,Number.isFinite(state.temperature)?Math.round(state.temperature)+' °C':'',state.clock,failed?'Posledné údaje':''].filter(Boolean).join(' · '):
      (failed?'Bez údajov o zrážkach':'Načítavam počasie')+' · '+state.clock;
    for(const {host,button,info} of widgets){
      host.classList.toggle('is-live',on);
      button.setAttribute('aria-checked',String(on));
      info.textContent=label;
      host.title='Rimavská Sobota'+(valid?' · Údaje z '+time.format(new Date(current.time*1000)):'');
    }
    // Avoid compiling a temporary sky just before the response, especially
    // while large meshes and textures are uploading at game startup.
    if(!on || valid || failed)apply(state);
  }
  async function refresh(){
    if(!on || pending || document.hidden)return;
    const request=new AbortController();
    pending=request;
    // A WebGL compile can block the main thread longer than the network
    // request. Allow its response to settle after showing the fallback.
    const fallback=setTimeout(()=>{
      if(pending===request){
        failed=true;
        render();
      }
    },12000);
    const timeout=setTimeout(()=>request.abort(),120000);
    try {
      const response=await fetch(weatherURL,{signal:request.signal,cache:'no-store',referrerPolicy:'no-referrer',credentials:'omit'});
      if(!response.ok)throw Error('Weather HTTP '+response.status);
      const data=(await response.json()).current;
      if(pending!==request)return;
      if(!fresh(data,Date.now()))throw Error('Weather unavailable');
      current=data;
      failed=false;
    } catch {
      if(pending!==request)return;
      failed=true;
    } finally {
      clearTimeout(fallback);
      clearTimeout(timeout);
    }
    if(!on || pending!==request)return;
    pending=null;
    next=Date.now()+(failed?3:10)*minute;
    render();
  }
  function tick(){
    if(!on || document.hidden)return;
    const now=Date.now();
    if(Math.floor(now/minute)!==lastMinute)render(now);
    if(now>=next)void refresh();
  }
  function enable(active,save=true){
    if(on===active)return;
    on=active;
    if(save)try{ localStorage.setItem(key,on?'1':'0'); }catch{}
    clearInterval(timer);
    pending?.abort();
    pending=null;
    failed=false;
    render();
    if(on){
      timer=setInterval(tick,15000);
      if(!fresh(current,Date.now()) || Date.now()>=next)void refresh();
    }
  }
  addEventListener('storage',e=>{if(e.key===key || e.key===null)enable(e.newValue==='1',false);});
  addEventListener('online',()=>{next=0;tick();});
  addEventListener('pageshow',tick);
  document.addEventListener('visibilitychange',tick);
  let saved=false;
  try {saved=localStorage.getItem(key)==='1';}catch{}
  if(saved)enable(true,false);
  return {isOn:()=>on, disable:()=>enable(false)};
}
