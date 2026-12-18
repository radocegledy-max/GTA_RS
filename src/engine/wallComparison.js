import * as THREE from 'three';

// An atlas was baked against the original plan. Editing the height of the
// model must not move the camera or change the extent of the reference.
export function wallCamera(source,edge){
  const [x,z]=source.p[edge], [u,v]=source.p[(edge+1)%source.p.length];
  const width=Math.hypot(u-x,v-z),height=source.h;
  if(!(width>0 && height>0 && Number.isFinite(source.yg)))return null;
  const center=new THREE.Vector3((x+u)/2,source.yg+.14+height/2,(z+v)/2);
  const c=new THREE.OrthographicCamera(-width/2,width/2,height/2,-height/2,.01,12);
  c.position.set((z-v)/width,0,(u-x)/width).multiplyScalar(6).add(center);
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
