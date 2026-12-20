import {Box3, Raycaster} from 'three';
import addresses from '../data/addresses.json' with {type:'json'};
import {OROL_ID} from './ciernyOrol.js';

// Regular buildings share meshes by material. Use the final, adjusted plans,
// including courtyard rings, instead of treating a whole batch as one object.
function inside(x,z,ring) {
  let yes=false;
  for(let i=0, j=ring.length-1;i<ring.length;j=i++) {
    const [a,b]=ring[j], [c,d]=ring[i];
    if ((b>z)!==(d>z) && x<a+(c-a)*(z-b)/(d-b)) yes=!yes;
  }
  return yes;
}

function envelope(b) {
  const box=new Box3();
  const bottom=Math.min(b.y0,b.yg);
  // A pitched roof is approximated by its measured ridge, when available.
  const rise=b.rise ?? (b.rf?.m==='mansard' ? Math.min(2.4,Math.max(1.05,(b.rf.d||1.2)*1.18)) :
    b.rf?.m==='hip' ? 1.45 : b.c==='garage' ? .08 : .42);
  box.min.y=bottom;
  box.max.y=b.yg+.14+Math.max(b.h+rise,b.i===610?b.h*16.39/11.35:0,b.surveyRidge??0,...(b.ringHeights||[]).map(h=>b.h+h));
  if(b.c==='canopy') {
    box.max.y=b.y0+b.h;
    // A non-flat canopy extends below the usual 42 cm fascia.
    box.min.y=box.max.y-(b.canopyDepth??.42);
  }
  for(const [x,z] of b.p) {
    box.min.x=Math.min(box.min.x,x); box.min.z=Math.min(box.min.z,z);
    box.max.x=Math.max(box.max.x,x); box.max.z=Math.max(box.max.z,z);
  }
  return {id:b.i,box,rings:[b.p,...(b.ho||[])]};
}

function shellDistance({origin:o,direction:d}, {box,rings}, near, far) {
  let best=far;
  // Include roof and canopy underside, but leave open courtyards empty.
  if(d.y!==0) {
    const t=((d.y<0?box.max.y:box.min.y)-o.y)/d.y;
    if(t>=near && t<best) {
      const x=o.x+t*d.x,z=o.z+t*d.z;
      if(inside(x,z,rings[0]) && !rings.some((ring,i)=>i>0 && inside(x,z,ring))) best=t;
    }
  }
  for(const ring of rings) {
    for(let i=0,j=ring.length-1;i<ring.length;j=i++) {
      const [x,z]=ring[j], [x1,z1]=ring[i];
      const dx=x1-x,dz=z1-z,det=d.x*dz-d.z*dx;
      if(Math.abs(det)<1e-10)continue;
      const t=((x-o.x)*dz-(z-o.z)*dx)/det;
      if(t<near || t>=best)continue;
      const u=((x-o.x)*d.z-(z-o.z)*d.x)/det;
      const y=o.y+t*d.y;
      if(u>=0 && u<=1 && y>=box.min.y && y<=box.max.y)best=t;
    }
  }
  return best;
}

// Unlike the batched buildings, the towers, spires and custom landmarks
// have individual scene nodes. Test their meshes to preserve open arches.
export function buildingQuery(models,landmarks,dem) {
  const sites=models.map(envelope);
  const named={Landmark_CatholicChurch:2165,Landmark_ReformedChurch:2099,CiernyOrol:OROL_ID};
  landmarks.traverse(node=>{
    const id=/^RS_\d+$/.test(node.name) ? Number(node.name.slice(3)) : named[node.name];
    if(Number.isInteger(id))sites.push({id,node,box:new Box3().setFromObject(node)});
  });
  return caster=>{
    let best=caster.far,found=null;
    for(const site of sites) {
      if(!caster.ray.intersectsBox(site.box))continue;
      const t=site.node ? caster.intersectObject(site.node,true)[0]?.distance :
        shellDistance(caster.ray,site,caster.near,best);
      if(t<best){best=t;found=site.id;}
    }
    // On sloping roads a ray aimed at the asphalt can continue underneath
    // a rise and emerge on the next street. Discard these hidden picks.
    if(found!=null && dem) {
      const {origin:o,direction:d}=caster.ray;
      for(let t=1;t<best;t+=1.5) {
        if(o.y+t*d.y < dem.heightAt(o.x+t*d.x,o.z+t*d.z)-.1)return null;
      }
    }
    return found;
  };
}

export function buildingLinks(id,origin) {
  const code='RS_'+String(id).padStart(4,'0');
  return {code,editor:new URL('/?budovy='+id,origin).href,portal:'https://www.spravcovia.sk/pasport?id='+code};
}

export function installBuildingPicker({canvas,camera,models,landmarks,raw,dem}) {
  const el=id=>document.getElementById(id);
  const trigger=el('tb-identify'),panel=el('building-picker'),title=el('picker-title');
  const label=el('picker-label'),actions=el('picker-actions'),copy=el('picker-copy');
  const manual=el('picker-url'),link=el('picker-editor');
  const caster=new Raycaster();
  let query,selection=null;
  function show(id,hint) {
    selection=id;
    manual.hidden=true;
    copy.textContent='Kopírovať odkaz';
    actions.hidden=id==null;
    title.hidden=id!=null;
    link.hidden=id==null;
    if(id==null) {
      link.removeAttribute('href');
      el('picker-portal').removeAttribute('href');
      title.textContent='ID budovy';
      label.textContent=hint;
      return;
    }
    const {code,editor,portal}=buildingLinks(id,location.origin);
    link.textContent=code;
    link.href=editor;
    el('picker-portal').href=portal;
    label.textContent=[raw[id]?.n,addresses[id]].filter(Boolean).join(' · ') || 'Adresa nie je k dispozícii';
  }
  function setActive(active) {
    panel.hidden=!active;
    trigger.classList.toggle('active-pill',active);
    trigger.setAttribute('aria-pressed',String(active));
    canvas.classList.toggle('identify',active);
    show(null,'Klikni na budovu. Ťahaním otočíš kameru.');
  }
  el('picker-close').onclick=()=>setActive(false);
  panel.addEventListener('keydown',e=>{
    if(['Tab',' ','Enter'].includes(e.key))e.stopPropagation();
    if(e.key==='Escape') {
      e.stopPropagation();
      setActive(false);
    }
  });
  copy.onclick=async()=>{
    const id=selection;
    if(id==null)return;
    const url=link.href;
    try {
      await navigator.clipboard.writeText(url);
      if(id===selection)copy.textContent='Skopírované';
    } catch {
      if(id!==selection)return;
      manual.value=url;
      manual.hidden=false;
      manual.select();
    }
  };
  return {
    active:()=>!panel.hidden,
    close:()=>{if(!panel.hidden)setActive(false);},
    toggle:()=>setActive(panel.hidden),
    pick(x,y) {
      if(panel.hidden)return;
      const rect=canvas.getBoundingClientRect();
      caster.near=camera.near;
      caster.far=camera.far;
      caster.setFromCamera({x:2*(x-rect.left)/rect.width-1,y:1-2*(y-rect.top)/rect.height},camera);
      query??=buildingQuery(models,landmarks,dem);
      show(query(caster),'Budova sa tu nenašla. Skús kliknúť na fasádu.');
    }
  };
}
