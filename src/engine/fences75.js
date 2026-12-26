// v75: street fences, gates, low walls and hedges as they stand on the
// owner's street views. Every item of fences75.json was read from one view
// (src) and lies on the parcel edge which that view shows under the fence.
//   l    [x0,z0,x1,z1]           f  infill      c  colour     h  its height
//   m    [height, colour] plinth or low wall    p  height of the closed foot
//   s    masonry posts {c, w, t cap, e spacing} b  sheet behind the bars
//   g    gate leaves             o  ball on the posts
//   i    segment of rs-fences90.json it replaces
// keep   what is left of a replaced segment, as parts of its length.
// Segments nobody photographed stay as rs-fences90.json has them.
import * as THREE from 'three';
import {BucketBuilder} from './city.js';
import data from '../data/fences75.json' with {type:'json'};

export const fenceItems75=data.items;
export const fenceKeep75=data.keep;

// Original segments without the parts that are drawn from the photographs.
export function fences75(fences){
  if(!Array.isArray(fences)||fences.length!==data.of)return fences;
  return fences.flatMap((f,i)=>{
    const k=data.keep[i];
    if(!k)return [f];
    const [x,z,a,c]=f;
    return k.map(([s,t])=>[x+(a-x)*s,z+(c-z)*s,x+(a-x)*t,z+(c-z)*t,...f.slice(4)]);
  });
}

function texture(size,draw){
  const cv=document.createElement('canvas');
  cv.width=cv.height=size;
  draw(cv.getContext('2d'),size);
  const tex=new THREE.CanvasTexture(cv);
  tex.colorSpace=THREE.SRGBColorSpace;
  tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
  tex.anisotropy=4;
  return tex;
}

// Grey patterns, the colour comes with the vertices.
function materials75(mats){
  if(mats.f75bar)return;
  const cut=(draw,metal=.2)=>new THREE.MeshStandardMaterial({map:texture(256,draw),alphaTest:.4,
    side:THREE.DoubleSide,roughness:.6,metalness:metal,vertexColors:true});
  const full=(draw,metal=0)=>new THREE.MeshStandardMaterial({map:texture(256,draw),
    roughness:metal?.55:.88,metalness:metal,vertexColors:true});
  const bars=(c,s,tips)=>{
    c.fillStyle='#e6e6e6';c.fillRect(0,s*.09,s,s*.035);c.fillRect(0,s*.88,s,s*.035);
    for(let i=0;i<8;i++){
      const x=(i+.5)*s/8;
      c.fillStyle='#f4f4f4';c.fillRect(x-4.5,tips?s*.05:s*.09,9,s*.95);
      c.fillStyle='#b4b4b4';c.fillRect(x+1.5,tips?s*.05:s*.09,3,s*.95);
      if(tips){c.fillStyle='#ececec';c.beginPath();c.moveTo(x-8,s*.055);c.lineTo(x,0);c.lineTo(x+8,s*.055);c.fill();}
    }
  };
  mats.f75bar=cut((c,s)=>bars(c,s,false));
  mats.f75orn=cut((c,s)=>{
    bars(c,s,true);
    c.strokeStyle='#e0e0e0';c.lineWidth=6;
    for(let i=0;i<4;i++){
      const x=(i*2+1)*s/8;
      c.beginPath();c.arc(x,s*.3,s*.075,0,Math.PI*2);c.stroke();
      c.beginPath();c.arc(x,s*.7,s*.075,0,Math.PI*2);c.stroke();
    }
    c.fillStyle='#e0e0e0';c.fillRect(0,s*.2,s,7);c.fillRect(0,s*.78,s,7);
  });
  mats.f75mesh=cut((c,s)=>{
    c.strokeStyle='#ececec';c.lineWidth=3.6;c.beginPath();
    for(let i=-8;i<=16;i++){c.moveTo(i*s/8,0);c.lineTo((i+8)*s/8,s);c.moveTo(i*s/8,s);c.lineTo((i+8)*s/8,0);}
    c.stroke();
  },.15);
  mats.f75lat=cut((c,s)=>{
    c.fillStyle='#8f8f8f';c.fillRect(0,s*.16,s,s*.06);c.fillRect(0,s*.78,s,s*.06);
    for(let i=0;i<8;i++){
      const g=['#f6f6f6','#e4e4e4','#fbfbfb','#d9d9d9'][i*3%4];
      c.fillStyle=g;c.fillRect(i*s/8+4,2+i%3,s/8-10,s);
      c.fillStyle='rgba(0,0,0,.18)';c.fillRect((i+1)*s/8-9,2+i%3,3,s);
    }
  },0);
  mats.f75hor=cut((c,s)=>{
    for(let i=0;i<4;i++){
      c.fillStyle='#ececec';c.fillRect(0,i*s/4+8,s,s/4-15);
      c.fillStyle='#a8a8a8';c.fillRect(0,(i+1)*s/4-11,s,4);
    }
  });
  mats.f75cut=cut((c,s)=>{
    c.fillStyle='#eeeeee';c.fillRect(0,0,s,s);
    c.globalCompositeOperation='destination-out';
    for(let a=0;a<2;a++)for(let b=0;b<2;b++)for(let k=0;k<8;k++){
      c.save();c.translate((a+.5)*s/2,(b+.5)*s/2);c.rotate(k*Math.PI/4);
      c.beginPath();c.ellipse(s*.13,0,s*.085,s*.032,0,0,Math.PI*2);c.fill();c.restore();
    }
    c.globalCompositeOperation='source-over';
  });
  mats.f75pierced=cut((c,s)=>{
    c.fillStyle='#e8e8e8';c.fillRect(0,0,s,s);
    c.strokeStyle='#a0a0a0';c.lineWidth=3;
    for(let a=0;a<4;a++)for(let b=0;b<4;b++)c.strokeRect(a*s/4,b*s/4,s/4,s/4);
    c.globalCompositeOperation='destination-out';
    for(let a=0;a<4;a++)for(let b=0;b<4;b++){c.beginPath();c.arc((a+.5)*s/4,(b+.5)*s/4,s*.07,0,Math.PI*2);c.fill();}
    c.globalCompositeOperation='source-over';
  },0);
  mats.f75plank=full((c,s)=>{
    for(let i=0;i<8;i++){
      c.fillStyle=['#f4f4f4','#dddddd','#ebebeb','#d2d2d2'][i*3%4];c.fillRect(i*s/8,0,s/8,s);
      c.fillStyle='#6f6f6f';c.fillRect(i*s/8,0,3,s);
      c.fillStyle='rgba(0,0,0,.08)';for(let k=0;k<3;k++)c.fillRect(i*s/8+7+k*8,0,2,s);
    }
  });
  mats.f75sheet=full((c,s)=>{
    c.fillStyle='#f2f2f2';c.fillRect(0,0,s,s);
    for(let i=0;i<8;i++){c.fillStyle='#c4c4c4';c.fillRect(i*s/8,0,4,s);c.fillStyle='#ffffff';c.fillRect(i*s/8+4,0,3,s);}
  },.2);
  mats.f75corr=full((c,s)=>{
    const g=c.createLinearGradient(0,0,s,0);
    for(let i=0;i<=16;i++)g.addColorStop(i/16,i%2?'#8d8d8d':'#ffffff');
    c.fillStyle=g;c.fillRect(0,0,s,s);
  },.3);
  mats.f75stone=full((c,s)=>{
    c.fillStyle='#8c8c8c';c.fillRect(0,0,s,s);
    let r=7;const rnd=()=>(r=r*16807%2147483647)/2147483647;
    for(let y=0;y<6;y++){
      let x=-rnd()*40;
      while(x<s){const w=34+rnd()*46,v=Math.round(190+rnd()*65);c.fillStyle=`rgb(${v},${v},${v})`;c.fillRect(x+2,y*s/6+2,w-4,s/6-4);x+=w;}
    }
  });
  mats.f75brick=full((c,s)=>{
    c.fillStyle='#ffffff';c.fillRect(0,0,s,s);
    for(let y=0;y<12;y++)for(let x=-1;x<4;x++){
      const v=200+(x*37+y*53&31);c.fillStyle=`rgb(${v},${v-14},${v-18})`;
      c.fillRect((x+(y%2)/2)*s/4+2,y*s/12+2,s/4-4,s/12-4);
    }
  });
}

const PAL=data.palette,tones=new Map();
const tone=(name,k=1)=>{
  const id=name+k;
  if(!tones.has(id))tones.set(id,new THREE.Color(PAL[name]).toArray().map(v=>Math.min(1,v*k)));
  return tones.get(id);
};
const stony=n=>/stone/.test(n)?'f75stone':n==='brick'?'f75brick':'plasterClean';
const step={hedge:4,wall:3,conc:2,frame:2.2,mesh:2.5,tarp:2.5,hor:2.2,sheet:2.4,plank:2.4,corr:2.4};
const screens={bar:['f75bar',1],orn:['f75orn',1],lat:['f75lat',1],cut:['f75cut',.8],pierced:['f75pierced',.8],hor:['f75hor',.5]};

export function buildFences75(dem,mats,items=data.items){
  materials75(mats);
  const B=new BucketBuilder(),posts=new Map();
  const ground=(x,z)=>dem.heightAt(x,z)+(dem.channelDepth?.(x,z)??0);
  // upright slab a-b, bottom and top given at both ends
  const slab=(key,a,b,a0,a1,b0,b1,r,rgb,su=1,sv=1,ends=true)=>{
    const dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz);
    if(L<.02||a1-a0<.005)return;
    const nx=-dz/L,nz=dx/L,u=L/su,v=(a1-a0+b1-b0)/2/sv;
    for(const s of [1,-1]){
      const p=[a[0]+nx*r*s,a[1]+nz*r*s],q=[b[0]+nx*r*s,b[1]+nz*r*s];
      B.addQuad(key,[p[0],a0,p[1]],[q[0],b0,q[1]],[q[0],b1,q[1]],[p[0],a1,p[1]],[0,0],[u,0],[u,v],[0,v],[nx*s,0,nz*s],rgb);
    }
    B.addQuad(key,[a[0]+nx*r,a1,a[1]+nz*r],[b[0]+nx*r,b1,b[1]+nz*r],[b[0]-nx*r,b1,b[1]-nz*r],[a[0]-nx*r,a1,a[1]-nz*r],
      [0,0],[u,0],[u,r*2/sv],[0,r*2/sv],[0,1,0],rgb);
    if(ends)for(const [p,h0,h1,s] of [[a,a0,a1,-1],[b,b0,b1,1]])
      B.addQuad(key,[p[0]+nx*r,h0,p[1]+nz*r],[p[0]-nx*r,h0,p[1]-nz*r],[p[0]-nx*r,h1,p[1]-nz*r],[p[0]+nx*r,h1,p[1]+nz*r],
        [0,0],[r*2/su,0],[r*2/su,(h1-h0)/sv],[0,(h1-h0)/sv],[dx/L*s,0,dz/L*s],rgb);
  };
  const screen=(key,a,b,a0,a1,b0,b1,rgb,su,sv)=>{
    const dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz);
    if(L<.05)return;
    const u=Math.max(1,Math.round(L/su*8))/8,v=sv?(a1-a0)/sv:1;
    B.addQuad(key,[a[0],a0,a[1]],[b[0],b0,b[1]],[b[0],b1,b[1]],[a[0],a1,a[1]],[0,0],[u,0],[u,v],[0,v],[-dz/L,0,dx/L],rgb);
  };
  // Neighbouring items meet in one post.
  const free=(x,z,r)=>{
    const i=Math.floor(x),j=Math.floor(z);
    for(let a=i-1;a<=i+1;a++)for(let b=j-1;b<=j+1;b++)
      for(const p of posts.get(a+','+b)??[])if(Math.hypot(p[0]-x,p[1]-z)<Math.max(.3,p[2]/2+r/2+.05))return false;
    const k=i+','+j;if(!posts.has(k))posts.set(k,[]);posts.get(k).push([x,z,r]);return true;
  };
  const masonry=(x,z,ux,uz,s,top,ball)=>{
    const w=(s.w??.35)/2,y=ground(x,z);
    if(!free(x,z,w*2))return;
    const box=(key,r,y0,y1,rgb)=>slab(key,[x-ux*r,z-uz*r],[x+ux*r,z+uz*r],y0,y1,y0,y1,r,rgb,1,1);
    const key=stony(s.c),cap=s.t??(key==='plasterClean'?s.c:'concrete');
    box(key,w,y-.25,y+top,tone(s.c));
    if(w<.11)return; // steel or thin concrete post, no cap
    box('plasterClean',w+.045,y+top,y+top+.07,tone(cap,s.t?1:1.08));
    box('plasterClean',w*.72,y+top+.07,y+top+.12,tone(cap,s.t?1:1.08));
    if(ball)for(const [r,h] of [[.07,.02],[.115,.07],[.13,.13],[.1,.1],[.05,.05]]){
      const y0=y+top+.12+[.02,.07,.13,.1,.05].slice(0,[.07,.115,.13,.1,.05].indexOf(r)).reduce((a,b)=>a+b,0)*.7;
      box('plasterClean',r,y0,y0+h*.7,tone(cap));
    }
  };
  for(const e of items){
    const [x0,z0,x1,z1]=e.l,L=Math.hypot(x1-x0,z1-z0),ux=(x1-x0)/L,uz=(z1-z0)/L;
    const at=d=>[x0+ux*d,z0+uz*d],m=e.g?0:e.m?.[0]??0,H=m+e.h;
    const col=tone(e.c),w=e.s?.w??.35,e0=e.s?Math.min(w/2,L/4):0;
    // bays between the masonry posts
    const bays=e.s?.e&&!e.g?Math.max(1,Math.round(L/e.s.e)):1;
    if(e.s)for(let k=0;k<=bays;k++){
      const d=k===0?e0:k===bays?L-e0:L*k/bays,p=at(d);
      masonry(p[0],p[1],ux,uz,e.s,H+(e.f==='wall'?.1:.08),e.o);
    }
    if(m){
      const key=stony(e.m[1]??'concrete'),n=Math.max(1,Math.ceil(L/3));
      for(let k=0;k<n;k++){
        const a=at(L*k/n),b=at(L*(k+1)/n),g=ground(...a),h=ground(...b);
        slab(key,a,b,g-.25,g+m,h-.25,h+m,.11,tone(e.m[1]??'concrete'),1,1,k===0||k===n-1);
      }
    }
    for(let k=0;k<bays;k++){
      const from=e.s?(k===0?e0:L*k/bays)+w/2:0,to=e.s?(k===bays-1?L-e0:L*(k+1)/bays)-w/2:L,D=to-from;
      if(D<.12)continue;
      const leaves=e.g?(D>2.3?2:1):Math.max(1,Math.ceil(D/(step[e.f]??2.5)));
      for(let q=0;q<leaves;q++){
        const gap=e.g?.025:0,a=at(from+D*q/leaves+gap),b=at(from+D*(q+1)/leaves-gap);
        let g=ground(...a),h=ground(...b);
        if(e.g){g=Math.max(g,(g+h)/2);h=Math.max(h,g-.06);g=Math.max(g,h-.06);}
        const lo=e.g?.06:m||-.04,p=e.p?lo+e.p:lo;
        const S=(key,su,sv,r,rgb=col)=>slab(key,a,b,g+lo,g+H,h+lo,h+H,r,rgb,su,sv,q===0||q===leaves-1||!!e.g);
        if(e.f==='hedge'){S('fenceHedge',1.5,1.5,.3,tone(e.c));continue;}
        if(e.f==='wall'){
          slab(stony(e.c),a,b,g-.25,g+H,h-.25,h+H,.12,col,1,1,q===0||q===leaves-1);
          slab('plasterClean',a,b,g+H,g+H+.05,h+H,h+H+.05,.155,tone(stony(e.c)==='plasterClean'?e.c:'concrete',.92),1,1);
          continue;
        }
        if(e.f==='conc'){
          slab(mats.concreteFence?'concreteFence':'plasterClean',a,b,g-.15,g+H,h-.15,h+H,.05,col,2,2.04,false);
        }else if(e.f==='plank')S('f75plank',1,1,.03);
        else if(e.f==='sheet')S('f75sheet',1.2,1,.022);
        else if(e.f==='tarp')S('plasterClean',1,1,.012);
        else if(e.f==='corr')S('f75corr',.6,1,.03);
        else{
          if(e.p)slab('f75sheet',a,b,g+lo,g+p,h+lo,h+p,.018,col,1.2,1);
          if(e.b)slab('plasterClean',a,b,g+p+.04,g+H-.1,h+p+.04,h+H-.1,.006,tone(e.b),1,1,false);
          if(screens[e.f]){
            const [key,su]=screens[e.f];
            screen(key,a,b,g+p,g+H,h+p,h+H,col,su,e.f==='hor'?.5:e.f==='cut'||e.f==='pierced'?.8:0);
          }else screen('f75mesh',a,b,g+p,g+H,h+p,h+H,col,.6,.6);
        }
        // frames of the leaves and of the panels
        if(e.g||e.f==='frame'){
          for(const [y0,y1] of [[lo,lo+.045],[H-.045,H]])slab('plasterClean',a,b,g+y0,g+y1,h+y0,h+y1,.024,tone(e.c,.9),1,1);
          for(const [c,y,s] of [[a,g,1],[b,h,-1]])
            slab('plasterClean',c,[c[0]+ux*s*.05,c[1]+uz*s*.05],y+lo,y+H,y+lo,y+H,.026,tone(e.c,.9),1,1);
        }
      }
      // steel, timber or concrete uprights where there is no masonry
      if(e.f!=='hedge'&&e.f!=='wall'&&!(e.g&&e.s)){
        const n=e.g?1:leaves,r=e.f==='conc'?.07:e.g?.05:.028;
        for(let q=0;q<=n;q++){
          if(e.s&&(q===0||q===n))continue;
          const c=at(from+D*q/n),y=ground(...c);
          if(!free(c[0],c[1],r*2))continue;
          slab('plasterClean',[c[0]-ux*r,c[1]-uz*r],[c[0]+ux*r,c[1]+uz*r],y-.2,y+H+.04,y-.2,y+H+.04,r,
            e.f==='conc'?tone('concrete'):tone(e.c,.88),1,1);
        }
      }
    }
  }
  const group=B.buildMeshes(mats,false,true);
  group.name='Fences75';
  return group;
}
