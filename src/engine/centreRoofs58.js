import {Color} from 'three';
import earcut from 'earcut';

// Roof sections and ridges in SRF1, hip and gable extents in the GKÚ/NLC
// orthomosaic. Heights above yg + .14. The rear pitches without continuous
// scan coverage interpolate from the ridge to the opposite eave.
const roofs={
  // B. Bartóka. GKÚ/NLC HRES shows a red roof with a stepped street
  // ridge and a perpendicular rear run. Registered returns along z=200
  // reach ~12.1 m. Keep the 13.10 m working estimate on the west wing,
  // where only isolated upper returns exist. The high cluster around
  // (-116,217) is over the courtyard tree, outside the long roof line.
  2561:{
    old:10.26,mode:'mansard',wall:10.26,crest:13.1,paint:'d6d2c9',
    ring:[[-118,191.8],[-123.9,191.5],[-124.1,191.9],[-125.9,191.8],[-127.2,204.9],[-125.4,205.1],[-127.6,222.5],[-117.2,223.8],[-116.8,220.9],[-116.6,220.9],
      [-116.5,220],[-115.2,220.2],[-115,218.4],[-117.3,218.1],[-116.7,213.6],[-113.6,213.9],[-112.9,213.9],[-112.2,213.7],[-111.9,213.3],[-111.5,211.1],[-110.5,210.5],
      [-110.6,210.2],[-108.6,208.5],[-108.1,207.6],[-107.8,206.5],[-107.5,206.7],[-107.3,205.5],[-103.3,205.6],[-102.8,192.6],
      [-102.9,192.4],[-108.9,192.2],[-108.9,192.1],[-118,191.6]],
    heights:Array(33).fill(10.30),
    extra:[[3,0.61,12.12,true],[-111.79,200.21,12.12],[27,0.54,11.63,true],[6,0.51,13.1,true],
      [-120.95,207.47,13.1],[-120.55,199.98,12.12],[-111.57,198.34,11.63]],
    planes:[[32,0,1,2,3,33,38,34,39,31],[31,39,35,28,29,30],[35,39,34,24,25,26,27],
      [33,4,5,37,38],[38,37,14,15,16,17,18,19,20,21,22,23,24,34],
      [5,6,36,37],[37,36,7,8,9,10,11,12,13,14]],
  },
  // Železničná 9. 2,662 returns on the long street pitch (-.696 m/m),
  // 503 on the hip (+.715 m/m). A small transverse gable interrupts it.
  4927:{
    old:9.38,mode:'flat',wall:6.42,crest:10.59,paint:'86ced0',
    ring:[[163.1,-227.2],[168.6,-227.5],[168.6,-227.1],[182.5,-227.4],[182.5,-227.7],
      [189.9,-227.8],[189.9,-230.3],[189.5,-242.9],[187.3,-242.9],[187.4,-239.8],
      [186.4,-239.7],[186.3,-240.7],[185,-240.8],[185,-239.6],[178.1,-239.5],
      [178.1,-240.8],[175.2,-240.8],[175.2,-239.4],[166.7,-239.1],[166.7,-240.1],
      [165.3,-240.2],[165.3,-239.2],[162.8,-239.1]],
    heights:[6.91,6.98,6.7,6.6,6.81,6.72,8.45,6.52,6.52,6.64,6.64,
      6.52,6.52,6.64,6.64,6.52,6.52,6.64,6.64,6.52,6.52,6.64,6.9],
    // Extra vertex on the roof or at fraction t along the footprint.
    extra:[[168.14119,-232.677,10.59],[6,.244,10.59,true],[2,.249,6.67,true],
      [2,.5,8.56,true],[2,.751,6.62,true],[175.46702,-230.08814,8.63]],
    planes:[[0,1,2,25,28,27,3,4,5,6,24,23],[23,24,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22],
      [22,0,23],[25,26,28],[26,27,28]],
  },
  // J. Fábryho 4. 1,213 returns on the main slope (+.755 m/m).
  // The triangular street projection is centred on the wider window.
  2435:{
    old:5.54,mode:'mansard',wall:5.54,crest:10.92,paint:'dea887',
    ring:[[55.1,-92],[64.2,-101],[61.3,-104.5],[61.5,-104.6],[57.6,-109.2],
      [57.5,-109.1],[54.9,-111.9],[46.2,-104.1],[54.8,-94.1],[53.9,-93.5]],
    heights:[6.05,6.3,6.29,6.12,6.12,6.25,6.39,6.34,6.34,6.05],
    extra:[[0,.534,10.88,true],[6,.5,10.92,true],[3,.5,8.22,true],[57.19579,-104.90636,8.45]],
    planes:[[10,1,2,3,13,4,5,6,11],[11,7,8,9,0,10],[3,12,13],[12,4,13]],
  },
};

function build({ring,heights,extra,planes,paint}){
  const vertices=ring.map(([x,z],k)=>[x,heights[k],z]);
  for(const [a,t,h,onEdge] of extra){
    if(!onEdge){vertices.push([a,h,t]);continue;}
    const [x,z]=ring[a],[u,v]=ring[(a+1)%ring.length];
    vertices.push([x+(u-x)*t,h,z+(v-z)*t]);
  }
  const boundary=new Map(),triangles=[];
  for(const indices of planes){
    const xy=indices.flatMap(k=>[vertices[k][0],vertices[k][2]]);
    const ix=earcut(xy);
    for(let i=0;i<ix.length;i+=3)triangles.push(ix.slice(i,i+3).map(j=>indices[j]));
    for(let j=0;j<indices.length;j++){
      const a=indices[j],b=indices[(j+1)%indices.length];
      if(!boundary.delete(b*vertices.length+a))boundary.set(a*vertices.length+b,[a,b]);
    }
  }
  return {vertices,triangles,edges:[...boundary.values()],color:new Color('#'+paint).toArray()};
}

for(const s of Object.values(roofs))s.mesh=build(s);

function matches(b,s){
  return s && b.c==='commercial' && !b.square && !b.west && !b.zbgis && !b.airborneRoof &&
    !b.sectionEave && !b.ho?.length && b.p?.length===s.ring.length &&
    b.p.every(([x,z],j)=>x===s.ring[j][0] && z===s.ring[j][1]);
}

export function prepareCentreRoofs58(models){
  for(const b of models){
    const s=roofs[b.i];
    if(!matches(b,s)||b.h!==s.old||b.rf?.m!==s.mode||b.centreRoof58)continue;
    b.h=s.wall;
    b.estimate={source:'scan',h:b.h};
    b.calibrated=false;
    b.rf={m:b.i===4927?'hip':'gable',e:b.p};
    b.surveyRidge=s.crest;
    b.rise=s.crest-b.h;
    b.r='roofTerra';
    b.centreRoof58=true;
  }
}

export function renderCentreRoof58(b,builder,base,pitch){
  const s=roofs[b.i];
  if(!b.centreRoof58 || !matches(b,s) || b.h!==s.wall || b.surveyRidge!==s.crest)return false;
  const {vertices,triangles,edges,color}=s.mesh;
  const points=vertices.map(([x,h,z])=>[x,base+h,z]);
  for(const [a,c,d] of triangles)pitch(points[a],points[c],points[d]);
  for(const [a,c] of edges){
    const [x,y,z]=points[a],[u,h,v]=points[c],L=Math.hypot(u-x,v-z);
    builder.addQuad('plasterClean',[x,base+b.h,z],[u,base+b.h,v],points[c],points[a],
      [0,0],[L/4,0],[L/4,(h-base-b.h)/4],[0,(y-base-b.h)/4],[(z-v)/L,0,(u-x)/L],color);
  }
  return true;
}
