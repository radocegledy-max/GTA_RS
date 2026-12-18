import earcut from 'earcut';
import records from '../data/house-roofs44.json' with {type:'json'};

// Called after the normal survey pipeline. Keep its absolute heights,
// model ID and outline, including the underside of the original eaves.
export function prepareHouseRoofs44(models) {
  for(const b of models) {
    const record=records[b.i];
    if(!record || b.c!=='house' || b.zbgis || b.square || b.sectionEave ||
       b.airborneRoof || b.amphitheatre || b.ho?.length ||
       !['hip','mansard'].includes(b.rf?.m))continue;
    if(record.finish) {
      // The texture represents the measured colour family only. Preserve
      // the original material reference for editor changes and export.
      b.r=record.finish.key;
      b.roofFinish44=record.finish;
    }
    if(record.mesh && b.rf.m==='mansard' && b.rf.e?.length===record.mesh.faces.length &&
        b.rf.e.length===b.p.length)b.roofMesh44=record.mesh;
  }
}

// A valley can have three different vertex heights. Use a single local
// UV frame for the whole face, with rows parallel to its source eave.
function pitch(builder,key,rgb,face){
  const [[x,y,z],[a,,c]]=face;
  const length=Math.hypot(a-x,c-z), tx=(a-x)/length,tz=(c-z)/length;
  const uv=face.map(([u,h,v])=>[
    ((u-x)*tx+(v-z)*tz)/3.2,
    Math.hypot((u-x)*tz-(v-z)*tx,h-y)/3.2,
  ]);
  const indices=earcut(face.flatMap(([u,,v])=>[u,v]));
  for(let n=0;n<indices.length;n+=3){
    const i=indices[n],j=indices[n+1],k=indices[n+2];
    builder.addTri(key,face[i],face[j],face[k],uv[i],uv[j],uv[k],[0,1,0],rgb,true);
  }
}

// Faces start on the reversed eave ring. Draw the plaster at the wall,
// not at the overhang. Fold the soffit back under the exposed verge.
function gable(builder,pts,vertices,face,wallRgb) {
  const j=pts.length-1-face[1], k=pts.length-1-face[0];
  const [x,z]=pts[j],[a,c]=pts[k];
  const l=vertices[face[1]],r=vertices[face[0]],apex=vertices[face[2]];
  const length=Math.hypot(a-x,c-z), width=Math.hypot(r[0]-l[0],r[2]-l[2]);
  const normal=[(z-c)/length,0,(a-x)/length];
  const rise=apex[1]-l[1], inset=Math.max(0,1-length/width)*rise;
  const p=[x,l[1]+inset,z], q=[a,l[1]+inset,c], t=[(x+a)/2,apex[1],(z+c)/2];
  if(inset>.0001)builder.addQuad('plasterClean',[x,l[1],z],[a,l[1],c],q,p,
    [0,0],[length/4.2,0],[length/4.2,inset/4.2],[0,inset/4.2],normal,wallRgb);
  builder.addTri('plasterClean',p,q,t,[0,inset/4.2],[length/4.2,inset/4.2],
    [length/8.4,rise/4.2],normal,wallRgb);
  const depth=(apex[0]-t[0])*normal[0]+(apex[2]-t[2])*normal[2];
  const low=([u,y,v])=>[u,y-.085,v];
  for(const [u,v,m,n] of [[l,apex,p,t],[apex,r,t,q]]){
    builder.addQuad('anthraciteMetal',low(u),low(v),v,u,[0,0],[width/4,0],
      [width/4,.085],[0,.085],normal);
    if(depth>.025)builder.addQuad('roofSoffit',low(u),low(v),low(n),low(m),
      [0,0],[width/4,0],[width/4,depth],[0,depth],[0,-1,0]);
  }
}

export function renderHouseRoof44(b,yTop,builder,key,rgb,wallRgb){
  const mesh=b.roofMesh45 ?? b.roofMesh44;
  if(!mesh || b.c!=='house' || b.rf?.m!=='mansard' ||
     b.rf.e?.length!==mesh.faces.length || b.p.length!==mesh.faces.length)return false;
  const rise=b.rise ?? Math.min(2.4,Math.max(1.05,(b.rf.d||1.2)*1.18));
  const vertices=b.rf.e.map(([x,z])=>[x,yTop,z]).reverse();
  for(const [x,z,fraction] of mesh.nodes)vertices.push([x,yTop+fraction*rise,z]);
  for(const [j,face] of mesh.faces.entries()){
    if(mesh.ends.includes(j))gable(builder,b.p,vertices,face,wallRgb);
    else pitch(builder,key,rgb,face.map(k=>vertices[k]));
  }
  return true;
}
