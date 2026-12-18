import * as THREE from 'three';

// The 2024 GKÚ/NLC orthophoto shows a continuous paved pedestrian street
// with transverse stone bands on Povstania. OSM way 328 is just its axis.
// Stations are measured along the chord from Hlavné námestie, offsets to
// either side from the plan corners of 2178/2399/2398/4507 (north) and
// 2222 through 2196 (south). A short apron joins the square at the west.
// Interpolate through the Svätoplukova mouth below the asphalt surface.
const north = [[-5,-8.57],[0,-8.57],[56,-5.16],[68.23,-6.56],[79.07,-6.66],
  [120.86,-6.96],[133.69,-6.91],[135.55,-8.74],[140.4,-8.74]];
const south = [[-5,3.05],[0,3.45],[4.71,3.58],[14.81,4.16],[25.06,4.74],
  [35.71,5.01],[47.68,5.89],[89.60,6.51],[99.69,6.81],[111.57,6.43],
  [121.05,6.21],[131.64,6.55],[140.4,6.28]];

function offset(profile,u){
  for(let i=1;i<profile.length;i++){
    const [a,x]=profile[i-1],[b,y]=profile[i];
    if(u<=b)return x+(y-x)*(u-a)/(b-a);
  }
  return profile.at(-1)[1];
}

// First four lamp pairs are visible in the LAZ at two distinct heights.
// Transverse heads span ~1.55 m at 3.7 m, with a second tier along the
// street at 2.6 m. Further sites use the same silhouette on the ortho.
// Shapes of the brackets, luminaires and hanging baskets are approximate.
const lights=[[13.43,-3.65],[25.7,-2.74],[38.15,-2.08],[50.45,-1.43],
  [63.45,-1.65],[76.1,-1.96],[88.25,-2.07],[100.7,-2.1],[113.35,-1.98],[125.7,-2.02]];

function lamps(root,grid,mats,dem,point,angle){
  const iron=[],glass=[],leaves=[];
  const base=new THREE.Object3D(), part=new THREE.Object3D();
  const add=(list,x,y,z,r,h,d=r,xRot=0,zRot=0)=>{
    part.position.set(x,y,z);
    part.scale.set(r,h,d);
    part.rotation.set(xRot,0,zRot);
    part.updateMatrix();
    list.push(base.matrix.clone().multiply(part.matrix));
  };
  for(const [u,v] of lights){
    const [x,z]=point(u,v);
    grid.addCircle(x,z,.14);
    base.position.set(x,dem.heightAt(x,z)+.155,z);
    base.rotation.y=angle;
    base.updateMatrix();
    add(iron,0,.24,0,.135,.55);
    add(iron,0,.55,0,.103,.08);
    add(iron,0,1.92,0,.061,2.77);
    add(iron,0,3.21,0,.038,1.52,.038,Math.PI/2);
    add(iron,0,2.29,0,.03,1.42,.03,0,Math.PI/2);
    for(const sign of [-1,1]){
      add(iron,0,3.02,sign*.34,.024,.8,.024,sign*1.04);
      add(iron,0,3.27,sign*.75,.098,.16);
      add(glass,0,3.407,sign*.75,.179,.198);
      add(iron,sign*.69,2.32,0,.23,.165);
      add(leaves,sign*.69,2.43,0,.35,.146,.315);
    }
  }
  for(const [transforms,shape,material] of [
    [iron,new THREE.CylinderGeometry(1,1,1,10),mats.streetPole],
    [glass,new THREE.SphereGeometry(1,12,8),mats.streetLampBulb],
    [leaves,new THREE.IcosahedronGeometry(1,1),new THREE.MeshStandardMaterial({color:0x435931,roughness:.89})]
  ]){
    const group=new THREE.InstancedMesh(shape,material,transforms.length);
    group.name='Povstania · osvetlenie';
    transforms.forEach((m,i)=>group.setMatrixAt(i,m));
    group.castShadow=transforms!==glass;
    group.receiveShadow=true;
    root.add(group);
  }
}

export function pavePovstania(builder,dem,road,root,grid,mats){
  if(road.t!=='pedestrian'||road.n!=='Povstania'||road.p[0][0]!==-238.7||road.p[0][1]!==-72.5)return false;
  const [x0,z0]=road.p[0],[x1,z1]=road.p.at(-1);
  const length=Math.hypot(x1-x0,z1-z0);
  const tx=(x1-x0)/length,tz=(z1-z0)/length;
  const point=(u,v)=>[x0+u*tx-v*tz,z0+u*tz+v*tx];
  if(root)lamps(root,grid,mats,dem,point,Math.atan2(-tz,tx));
  function section(u){
    const l=offset(north,u)-.10,r=offset(south,u)+.10;
    // Keep the entire walk flush, including the trim and the public
    // entrances. UVs follow metres, so the blocks never fan out at bends.
    const lane=offset(lights,Math.max(lights[0][0],u));
    return [l,l+.52,l+.68,lane-.66,lane+.66,(l+r)*.5,r-.68,r-.52,r].map(v=>{
      const [x,z]=point(u,v);
      return {p:[x,dem.heightAt(x,z)+.155,z],u,v};
    });
  }
  // The rhythm and widths of the paving bands are approximate.
  const stations=new Set([...north,...south].map(([u])=>u));
  for(let u=-4;u<140.4;u+=2)stations.add(u);
  const cross=new Set(lights.map(([u])=>u-.18));
  for(const u of cross){stations.add(u);stations.add(u+.36);}
  let prev;
  for(const u of [...stations].sort((a,b)=>a-b)){
    const row=section(u);
    if(prev)for(let k=0;k<row.length-1;k++){
      const band=k===1||k===6||k===3&&!cross.has(prev[k].u);
      const key=band?'hlavneRoadGranite':'hlavnePlazaGranite';
      const scale=band?6.75:8.1;
      const q=[prev[k],row[k],row[k+1],prev[k+1]];
      builder.addQuad(key,...q.map(t=>t.p),...q.map(t=>[t.v/scale,t.u/scale]),[0,1,0]);
    }
    prev=row;
  }
  return true;
}
