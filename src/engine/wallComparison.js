import * as THREE from 'three';

// An atlas was baked against the original plan. Editing the height of the
// model must not move the camera or change the extent of the reference.
export function wallCamera(source,edge,crop){
  const [x,z]=source.p[edge], [u,v]=source.p[(edge+1)%source.p.length];
  const {left=0,right=1,base=0,top=source.h}=crop??{};
  const length=Math.hypot(u-x,v-z),width=length*(right-left),height=top-base;
  if(!(left>=0 && right<=1 && width>0 && height>0 &&
      [length,height,source.yg,base].every(Number.isFinite)))return null;
  const mid=(left+right)/2;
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
