import * as THREE from 'three';
import {world} from './worldBounds.js';

// Distance downstream from OSM's first Rimava point (-3026.4,-3930.8),
// then signed offsets to the two visible banks, in metres. Cross sections
// from Ortofotomozaika SR 2024 © GKÚ Bratislava, NLC and the existing
// western/southern basemaps. Interpolate through shadows and bridge decks.
// These are open-water estimates at capture time, not cadastral boundaries.
const banks=[
  [2180,-5,5],[2400,-4,6],[2550,-2,7],[2600,-2,5],[2700,-5,7],
  [2800,-3,6],[2900,-2,7],[2980,-5,9],[3100,-6,5],[3200,-5,6],
  [3300,-4,9],[3400,-6,10],[3500,-6,6],[3600,-8,3],[3650,-10,5],
  [3700,-11,11],[3750,-3,6],[3800,-5,5],[3900,-5,3],[3950,-5,4],
  [4000,-10,8],[4050,-10,9],[4100,-8,7],[4200,-10,10],[4350,-10,10],
  [4450,-10,9],[4550,-9,9],[4700,-9,10],[4800,-10,10],[4900,-10,9],
  [5050,-10,10],[5150,-11,8],[5250,-9,9],[5350,-7,9],[5400,-7,9],
  [5500,-9,6],[5600,-6,10],[5650,-6,10],[5750,-11,6],[5800,-12,8],
  [5900,-10,7],[6000,-6,8],[6100,-6,9],[6200,-5,11],[6300,-5,13],
  [6400,-7,10],[6450,-5,7],[6500,-5,4],[6600,-3,7],[6700,-6,4],
  [6780,-8,2],[6850,-5,6],[6900,-2,7],[7000,-3,7],[7150,-5,5],
  [7350,-5,5],[7450,-3,5],[7550,-4,5],[7700,-5,5],[7900,-6,4],
  [8100,-6,5],[8300,-4,6],[8510,-5,5]
];

// A small seamless noise texture shared by water and banks. Two independent
// noise fields (RG), pebble relief (B), and grain colour (A). Mipmaps filter
// the small features at a distance, including in aerial views.
function texture(){
  const size=256,n=32,bytes=new Uint8Array(size*size*4);
  let seed=34107;
  function random(){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  }
  const lattice=Array.from({length:n*n},()=>[random(),random(),random(),random(),random()]);
  const at=(x,y)=>lattice[((y+n)%n)*n+(x+n)%n];
  const smooth=x=>x*x*(3-2*x);
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const u=i*n/size,v=j*n/size,x=Math.floor(u),y=Math.floor(v),k=4*(j*size+i);
    const a=smooth(u-x),b=smooth(v-y);
    for(let c=0;c<2;c++)bytes[k+c]=255*((1-b)*((1-a)*at(x,y)[c]+a*at(x+1,y)[c])
      +b*((1-a)*at(x,y+1)[c]+a*at(x+1,y+1)[c]));
    let near=Infinity,next=Infinity,tone=0;
    for(let ix=x-1;ix<=x+1;ix++)for(let iz=y-1;iz<=y+1;iz++){
      const point=at(ix,iz),d=(ix+point[2]-u)**2+(iz+point[3]-v)**2;
      if(d<near){next=near;near=d;tone=point[4];}
      else if(d<next)next=d;
    }
    bytes[k+2]=255*Math.min(1,4*(next-near))/(1+near);
    bytes[k+3]=255*tone;
  }
  const t=new THREE.DataTexture(bytes,size,size);
  t.wrapS=t.wrapT=THREE.RepeatWrapping;
  t.generateMipmaps=true;
  t.magFilter=THREE.LinearFilter;
  t.minFilter=THREE.LinearMipmapLinearFilter;
  t.needsUpdate=true;
  return t;
}

function water(noise){
  const m=new THREE.MeshStandardMaterial({color:0x21443f,roughness:.20,metalness:.1,envMapIntensity:1.35});
  m.userData.time={value:0};
  m.customProgramCacheKey=()=> 'rimava-flow-2';
  m.onBeforeCompile=shader=>{
    shader.uniforms.riverTime=m.userData.time;
    shader.uniforms.flowNoise={value:noise};
    shader.vertexShader='varying vec2 riverCoord;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\n riverCoord=uv;');
    shader.fragmentShader='varying vec2 riverCoord; uniform float riverTime; uniform sampler2D flowNoise;\n'+shader.fragmentShader
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        float s=riverCoord.y;
        float bank=abs(2.*riverCoord.x-1.);
        float u=riverCoord.x*14.;
        vec2 p=vec2(u,s);
        vec2 current=texture2D(flowNoise,p*vec2(.018,.021)-vec2(.0,.006)*riverTime).rg-.5;
        vec2 v=p-vec2(0.,riverTime*.55)+current*.38;
        vec2 wave=texture2D(flowNoise,v*vec2(.064,.132)).rg-.5;
        vec2 chop=vec2(.93*v.x+.36*v.y,.93*v.y-.36*v.x);
        vec2 smallWave=texture2D(flowNoise,chop*vec2(.104,.254)-vec2(.03,.07)*riverTime).rg-.5;
        vec2 detail=texture2D(flowNoise,p*vec2(.22,.38)-vec2(.012,.11)*riverTime).rg-.5;
        float brisk=1.-smoothstep(1.,4.,min(abs(s-4043.),abs(s-4061.)));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.091,.109,.062),smoothstep(.59,.99,bank+current.x*.14));
        diffuseColor.rgb*=1.+current.y*.34+wave.x*.12;
        diffuseColor.rgb+=vec3(.16,.18,.17)*brisk*(.5+smallWave.y);
      `).replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        vec2 drift=.063*current+.128*wave+(.12+.09*brisk)*smallWave+.084*detail;
        normal=normalize(normal+mat3(viewMatrix)*vec3(drift.x,0.,drift.y));
      `);
  };
  return m;
}

function margin(noise,grass){
  const m=new THREE.MeshStandardMaterial({roughness:.92,side:THREE.DoubleSide,
    transparent:true,depthWrite:false,forceSinglePass:true});
  m.customProgramCacheKey=()=> 'rimava-margin-1';
  m.onBeforeCompile=shader=>{
    shader.uniforms.bankNoise={value:noise};
    shader.uniforms.bankGrass={value:grass||noise};
    shader.vertexShader='varying vec4 riverEdge;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\n riverEdge=vec4(position.xz,uv);');
    shader.fragmentShader='varying vec4 riverEdge; uniform sampler2D bankNoise,bankGrass;\n'+shader.fragmentShader
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        vec2 groundXZ=riverEdge.xy;
        vec2 grassUV=(.5+groundXZ*vec2(1.,-1.)/4032.)*540.;
        vec3 meadow=texture2D(bankGrass,grassUV).rgb;
        vec2 patchiness=texture2D(bankNoise,groundXZ/53.).rg-.5;
        vec4 cobble=texture2D(bankNoise,groundXZ/4.15);
        vec4 grains=texture2D(bankNoise,groundXZ/1.53);
        float dist=riverEdge.z;
        float shore=riverEdge.w+patchiness.x*.86+grains.g*.13;
        float wet=smoothstep(.03,.55,dist+patchiness.y*.43);
        vec3 stone=mix(vec3(.061,.053,.041),vec3(.259,.211,.155),wet);
        stone*=.23+.6*cobble.a+.54*cobble.b+.31*grains.b+.42*patchiness.y;
        vec3 grassyBank=meadow*vec3(1.38,1.31,1.14);
        diffuseColor.rgb=mix(stone,grassyBank,smoothstep(.10,1.1,shore));
        diffuseColor.a=1.-smoothstep(.89,4.6,shore+1.6*patchiness.y);
      `);
  };
  return m;
}

// Match the terrain's NW–SE diagonal. The coarser bilinear road DEM can
// differ from the actual terrain triangles by more than the water offset.
function terrain(dem,x,z){
  const step=dem.span/(dem.res-1)/2;
  const a=Math.floor(x/step)*step,b=Math.floor(z/step)*step;
  const u=(x-a)/step,v=(z-b)/step;
  return dem.heightAt(a,b)*(1-Math.max(u,v))+dem.heightAt(a+step,b+step)*Math.min(u,v)
    +Math.abs(u-v)*(u>v?dem.heightAt(a+step,b):dem.heightAt(a,b+step));
}

export function buildRimava(points,dem,mats,builder){
  const noise=texture();
  mats.rimavaFlow=water(noise);
  mats.rimavaBank=margin(noise,mats.grass?.map);
  const distances=[0];
  for(let i=1;i<points.length;i++){
    const [x,z]=points[i-1],[a,b]=points[i];
    distances.push(distances[i-1]+Math.hypot(x-a,z-b));
  }
  function position(s){
    let i=1;
    while(i<points.length-1&&distances[i]<s)i++;
    const [x,z]=points[i-1],[a,b]=points[i];
    const t=(s-distances[i-1])/(distances[i]-distances[i-1]);
    return [x+t*(a-x),z+t*(b-z)];
  }
  let previous=null,k=1;
  const up=[0,1,0];
  for(let s=0;s<distances.at(-1);s+=2.5){
    const [x,z]=position(s);
    if(z<world.north-12||z>world.south+12){previous=null;continue;}
    const [a,b]=position(s-10),[c,d]=position(s+10);
    const length=Math.hypot(c-a,d-b),nx=(b-d)/length,nz=(c-a)/length;
    while(k<banks.length-1&&banks[k][0]<s)k++;
    const [from,l,r]=banks[k-1],[to,ll,rr]=banks[k];
    const t=Math.max(0,Math.min(1,(s-from)/(to-from)));
    const lo=l+(ll-l)*t,hi=r+(rr-r)*t;
    // Two shallow gravel bars on the inner bank interrupt the wetted edge.
    const bar=4.8*Math.max(0,1-((s-5243)/21)**2)+4.2*Math.max(0,1-((s-5835)/20)**2);
    const at=(u,dy)=>{
      const px=x+nx*u,pz=z+nz*u;
      return [px,terrain(dem,px,pz)+dy,pz];
    };
    const row=[];
    for(let i=0;i<=6;i++)row.push(at(lo+(hi-bar-lo)*i/6,.081));
    // Distances from the wetted edge and from the upper edge of the
    // exposed shingle respectively. A bar widens gravel, not the meadow.
    const banksAt=[-1,1].map(sign=>{
      const edge=sign<0?lo:hi,exposed=sign<0?0:bar;
      return [
        [sign<0?row[0]:row[6],[0,-exposed]],
        [at(edge+sign*.44,.119),[.44+exposed,.44]],
        [at(edge+sign*2.35,.094),[2.35+exposed,2.35]],
        [at(edge+sign*5.9,.05),[5.9+exposed,5.9]]
      ];
    });
    if(previous){
      for(let i=0;i<6;i++)builder.addQuad('rimavaFlow',previous.row[i],previous.row[i+1],row[i+1],row[i],
        [i/6,s-2.5],[(i+1)/6,s-2.5],[(i+1)/6,s],[i/6,s],up);
      for(const side of [0,1])for(const i of [0,1,2]){
        const p=previous.banksAt[side],q=banksAt[side];
        const pts=[p[i],p[i+1],q[i+1],q[i]];
        builder.addQuad('rimavaBank',...pts.map(p=>p[0]),...pts.map(p=>p[1]),up);
      }
    }
    previous={row,banksAt};
  }
}
