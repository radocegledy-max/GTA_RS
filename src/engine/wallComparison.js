import * as THREE from 'three';

// An atlas was baked against the original plan. Editing the height of the
// model must not move the camera or change the extent of the reference.
export function wallCamera(source,edge,crop){
  let [x,z]=source.p[edge], [u,v]=source.p[(edge+1)%source.p.length];
  // An extension can sit in front of the cadastral wall. Keep the
  // measured camera relative to that face, even after a plan correction.
  const [slope,offset]=crop?.modelPlane??[0,0];
  if(![slope,offset].every(Number.isFinite))return null;
  const span=Math.hypot(u-x,v-z);
  if(!span)return null;
  const nx=(z-v)/span,nz=(u-x)/span;
  x+=offset*nx;z+=offset*nz;
  u+=(offset+slope*span)*nx;v+=(offset+slope*span)*nz;
  const {left=0,right=1,base=0,top=source.h}=crop??{};
  const length=Math.hypot(u-x,v-z),width=length*(right-left),height=top-base;
  // The measured wall can continue across either cadastral vertex.
  // Both allowances are in metres along the original survey axis.
  const before=crop?.extensionBefore??0,after=crop?.extensionAfter??0;
  if(![before,after].every(m=>Number.isFinite(m)&&m>=0&&m<=span))return null;
  if(!(left>=-before/span && right<=1+after/span && width>0 && height>0 &&
      [length,height,source.yg,base].every(Number.isFinite)))return null;
  // The source is rectified onto a plane. Recreate the same rays from
  // the measured camera centre. An off-axis frustum keeps the reference
  // rectangle fixed while projecting objects in front of or behind it.
  if(Array.isArray(crop?.eye)){
    const [axis,level,depth]=crop.eye;
    const along=axis*length/span;
    if(![along,level,depth].every(Number.isFinite)||depth<=.1)return null;
    const c=new THREE.PerspectiveCamera(60,width/height,.035,depth+80);
    const tx=(u-x)/length,tz=(v-z)/length;
    c.position.set(x+tx*along-tz*depth,source.yg+.14+level,z+tz*along+tx*depth);
    c.lookAt(x+tx*along,source.yg+.14+level,z+tz*along);
    c.updateMatrixWorld();
    const scale=c.near/depth;
    c.projectionMatrix.makePerspective(
      (left*length-along)*scale,(right*length-along)*scale,
      (top-level)*scale,(base-level)*scale,c.near,c.far);
    c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    return {camera:c,aspect:width/height};
  }
  const shift=crop?.shiftAlong??0;
  if(!Number.isFinite(shift)||Math.abs(shift)>=length)return null;
  const mid=(left+right)/2+shift/length;
  const center=new THREE.Vector3(x+(u-x)*mid,source.yg+.14+base+height/2,z+(v-z)*mid);
  const c=new THREE.OrthographicCamera(-width/2,width/2,height/2,-height/2,.01,12);
  c.position.set((z-v)/length,0,(u-x)/length).multiplyScalar(6).add(center);
  c.lookAt(center);c.updateMatrixWorld();
  return {camera:c,aspect:width/height};
}

// Render the live meshes, including local height edits, to an isolated
// framebuffer. Leave the user's perspective camera, zoom and canvas intact.
export function renderWall(renderer,scene,camera,canvas){
  const {width:w,height:h}=canvas;
  const old=renderer.getRenderTarget();
  const target=new THREE.WebGLRenderTarget(w,h,{colorSpace:THREE.SRGBColorSpace,samples:2});
  const data=new Uint8Array(4*w*h);
  try{
    renderer.setRenderTarget(target);
    renderer.render(scene,camera);
    renderer.readRenderTargetPixels(target,0,0,w,h,data);
  }finally{
    renderer.setRenderTarget(old);
    target.dispose();
  }
  const ctx=canvas.getContext('2d'),image=ctx.createImageData(w,h);
  const stride=w*4;
  for(let y=0;y<h;y++)image.data.set(data.subarray(y*stride,(y+1)*stride),(h-1-y)*stride);
  ctx.putImageData(image,0,0);
}

// A later cadastral fit may reorder, shorten or split edges. The scan atlas
// is keyed to the original edge indices and the original street datum.
export function captureWallPlans(models,plans=new Map()){
  for(const {i,p,f,h,yg} of models){
    if(!plans.has(i))plans.set(i,{p:p.map(q=>q.slice()),f:f?.slice(),h,yg});
  }
  return plans;
}
