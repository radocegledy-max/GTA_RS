import * as THREE from 'three';
import {world} from './worldBounds.js';
import levels from '../data/rimava-levels53.json' with {type:'json'};
import slopes from '../data/rimava-slopes53.json' with {type:'json'};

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

// Excavated River Rimava channel geometry (verified 1:1 on 2026 SRF1 LiDAR:
// riverbed sits ~2.55 m below bank top, water surface ~2.15 m below bank top,
// with smooth ~6.5 m wide grass/shingle embankments sloping up to meadow grade).
const RIVER_BED_DEPTH = -2.55;
const RIVER_WATER_DY = -2.15;
// v53: 9 m fits the mean of 154 scanned cross sections without bias (6.5 m left the banks 0.5 to 1 m too high 4 to 8 m from the water).
const RIVER_SLOPE_W = 9;
// v53: the water level of every 12.5 m section from the airborne scan,
// as a depth below the bank level of the model at the centre line. The
// weir at 4 040 m drops 2.5 m; below it the water lies 2.5 to 4.4 m deep.
const RIVER_BED_BELOW_WATER = RIVER_WATER_DY - RIVER_BED_DEPTH;
// v53: where the scanned crest lies nearer to the water than 9 m, the slope
// of that section and side is as narrow as the scan shows it (3 to 9 m).
export function rimavaSlopeWidth(s, right) {
  const d = right ? slopes.rightDm : slopes.leftDm, u = (s - slopes.s0) / slopes.step;
  if (u <= 0 || u >= d.length - 1) return RIVER_SLOPE_W;
  const i = Math.floor(u), t = u - i;
  return (d[i] * (1 - t) + d[i + 1] * t) / 10;
}
export function rimavaWaterDepth(s) {
  const {s0, step, depthCm: d} = levels, u = (s - s0) / step;
  if (u <= 0 || u >= d.length - 1) {
    // Blend into the general section outside the scan.
    const edge = (u <= 0 ? d[0] : d.at(-1)) / 100, far = Math.min(1, (u <= 0 ? -u : u - d.length + 1) * step / 150);
    return edge + (-RIVER_WATER_DY - edge) * far;
  }
  const i = Math.floor(u), t = u - i;
  return (d[i] * (1 - t) + d[i + 1] * t) / 100;
}

function sampleRimavaCrossSections(points) {
  const distances = [0];
  for (let i = 1; i < points.length; i++) {
    const [x, z] = points[i - 1], [a, b] = points[i];
    distances.push(distances[i - 1] + Math.hypot(x - a, z - b));
  }
  const total = distances.at(-1) || 0;
  function position(s) {
    const sc = Math.max(0, Math.min(total, s));
    let i = 1;
    while (i < points.length - 1 && distances[i] < sc) i++;
    const [x, z] = points[i - 1], [a, b] = points[i];
    const den = distances[i] - distances[i - 1] || 1;
    const t = (sc - distances[i - 1]) / den;
    return [x + t * (a - x), z + t * (b - z)];
  }
  const samples = [];
  let k = 1;
  for (let s = 0; s <= total; s += 5.0) {
    const [x, z] = position(s);
    if (z < world.north - 48 || z > world.south + 48) continue;
    const [a, b] = position(s - 10), [c, d] = position(s + 10);
    const len = Math.hypot(c - a, d - b) || 1;
    const nx = (b - d) / len, nz = (c - a) / len;
    while (k < banks.length - 1 && banks[k][0] < s) k++;
    const [from, l, r] = banks[k - 1], [to, ll, rr] = banks[k];
    const t = Math.max(0, Math.min(1, (s - from) / ((to - from) || 1)));
    const lo = l + (ll - l) * t;
    const hi = r + (rr - r) * t;
    samples.push({ x, z, nx, nz, lo, hi, s });
  }
  return samples;
}

export function createRimavaChannel(points) {
  if (!points?.length) {
    return { nearChannel: () => false, depthAt: () => 0 };
  }
  const samples = sampleRimavaCrossSections(points);
  const segs = [];
  const CELL = 32;
  const grid = new Map();
  for (let i = 0; i < samples.length - 1; i++) {
    const A = samples[i], B = samples[i + 1];
    if (Math.hypot(B.x - A.x, B.z - A.z) > 25) continue;
    const seg = { A, B };
    segs.push(seg);
    const pad = 34;
    const c0 = Math.floor((Math.min(A.x, B.x) - pad) / CELL);
    const c1 = Math.floor((Math.max(A.x, B.x) + pad) / CELL);
    const r0 = Math.floor((Math.min(A.z, B.z) - pad) / CELL);
    const r1 = Math.floor((Math.max(A.z, B.z) + pad) / CELL);
    for (let cx = c0; cx <= c1; cx++) {
      for (let cz = r0; cz <= r1; cz++) {
        const key = `${cx},${cz}`;
        let arr = grid.get(key);
        if (!arr) { arr = []; grid.set(key, arr); }
        arr.push(seg);
      }
    }
  }

  function closest(x, z) {
    const arr = grid.get(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`);
    if (!arr) return null;
    let bestD2 = Infinity, bestSeg = null, bestT = 0, bestPx = 0, bestPz = 0;
    for (const seg of arr) {
      const { A, B } = seg;
      const dx = B.x - A.x, dz = B.z - A.z;
      const l2 = dx * dx + dz * dz;
      const t = l2 > 0 ? Math.max(0, Math.min(1, ((x - A.x) * dx + (z - A.z) * dz) / l2)) : 0;
      const px = A.x + t * dx, pz = A.z + t * dz;
      const d2 = (x - px) * (x - px) + (z - pz) * (z - pz);
      if (d2 < bestD2) { bestD2 = d2; bestSeg = seg; bestT = t; bestPx = px; bestPz = pz; }
    }
    if (!bestSeg) return null;
    return { dist: Math.sqrt(bestD2), seg: bestSeg, t: bestT, px: bestPx, pz: bestPz };
  }

  function nearChannel(x, z, radius = 30) {
    const c = closest(x, z);
    return Boolean(c && c.dist <= radius);
  }

  function depthAt(x, z) {
    const c = closest(x, z);
    if (!c || c.dist > 22) return 0;
    const { A, B } = c.seg;
    const t = c.t;
    const nx = A.nx + (B.nx - A.nx) * t;
    const nz = A.nz + (B.nz - A.nz) * t;
    const nLen = Math.hypot(nx, nz) || 1;
    const lo = A.lo + (B.lo - A.lo) * t;
    const hi = A.hi + (B.hi - A.hi) * t;
    // Signed transverse offset u across river (negative = left/lo bank, positive = right/hi bank)
    const u = ((x - c.px) * nx + (z - c.pz) * nz) / nLen;
    const margin = u < lo ? lo - u : u > hi ? u - hi : 0;
    const along = A.s + (B.s - A.s) * t;
    const bed = -(rimavaWaterDepth(along) + RIVER_BED_BELOW_WATER);
    if (margin <= 0) return bed;
    const slopeW = rimavaSlopeWidth(along, u > hi);
    if (margin >= slopeW) return 0;
    const f = margin / slopeW;
    const s = f * f * (3 - 2 * f);
    return bed * (1 - s);
  }

  return { nearChannel, depthAt };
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
    // Animated flowing Rimava water surface at the scanned level of this section
    const waterDy=-rimavaWaterDepth(s);
    for(let i=0;i<=6;i++)row.push(at(lo+(hi-bar-lo)*i/6,waterDy));
    // Sloped cobble-to-grass embankment climbing smoothly from sunken water (-2.15 m) to meadow crest (+0.05 m)
    const banksAt=[-1,1].map(sign=>{
      const edge=sign<0?lo:hi,exposed=sign<0?0:bar,BANK_SCALE=rimavaSlopeWidth(s,sign>0)/6.5;
      return [
        [sign<0?row[0]:row[6],[0,-exposed]],
        [at(edge+sign*.65,waterDy+.22),[.65+exposed,.65]],
        [at(edge+sign*2.85*BANK_SCALE,waterDy*.5),[2.85+exposed,2.85]],
        [at(edge+sign*6.35*BANK_SCALE,.06),[6.35+exposed,6.35]]
      ];
    });
    if(previous){
      for(let i=0;i<6;i++)builder.addQuad('rimavaFlow',previous.row[i],previous.row[i+1],row[i+1],row[i],
        [i/6,s-2.5],[(i+1)/6,s-2.5],[(i+1)/6,s],[i/6,s],up);
      for(const side of [0,1]){
        const sign = side === 0 ? -1 : 1;
        // Outward embankment normal tilted up & toward river center for natural bank shading
        const bNorm = [-sign * nx * 0.34, 0.94, -sign * nz * 0.34];
        for(const i of [0,1,2]){
          const p=previous.banksAt[side],q=banksAt[side];
          const pts=[p[i],p[i+1],q[i+1],q[i]];
          builder.addQuad('rimavaBank',...pts.map(p=>p[0]),...pts.map(p=>p[1]),bNorm);
        }
      }
    }
    previous={row,banksAt};
  }
}
