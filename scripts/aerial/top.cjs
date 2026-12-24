const {open}=require('./lib.cjs');const fs=require('fs');
(async()=>{const [,,out,part='0',of='1']=process.argv;const {b,p}=await open();
await p.evaluate(()=>{const {THREE,scene,renderer,mats}=__P;
 const veg=new Set();const isVeg=o=>{const ms=Array.isArray(o.material)?o.material:[o.material];return ms.some(m=>['treeBark','treeLeafCard'].some(k=>mats[k]===m)||/leaf|tree|shrub|foliage|bark|hedge/i.test(m?.name||''))};
 scene.traverse(o=>{if(!o.isMesh)return;let q=o,v=isVeg(o);while(q){if(q.name==='CityGreenery90')v=true;q=q.parent}
  o.layers.disableAll();
  if(/SkyDome/.test(o.name)||(Array.isArray(o.material)?o.material[0]:o.material)?.isMeshBasicMaterial&&o.isInstancedMesh)return;
  o.layers.enable(v?2:1);
  const g=['terrainOrtho'];if((Array.isArray(o.material)?o.material[0]:o.material)===mats.terrainOrtho)o.layers.enable(3)});
 const mat=new THREE.ShaderMaterial({side:THREE.DoubleSide,vertexShader:'varying float h;\n#include <common>\nvoid main(){\n#include <begin_vertex>\n#include <project_vertex>\nh=500.+mvPosition.z;}',fragmentShader:'varying float h;void main(){gl_FragColor=vec4(h,0.,0.,1.);}'});
 const N=1024,S=512;const rt=new THREE.WebGLRenderTarget(N,N,{type:THREE.FloatType,format:THREE.RGBAFormat,minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter});
 const cam=new THREE.OrthographicCamera(-S/2,S/2,S/2,-S/2,1,900);
 const buf=new Float32Array(N*N*4);const fog=scene.fog,bg=scene.background;
 renderer.shadowMap.autoUpdate=false;
 window.__top=(x0,z0,layer)=>{cam.position.set(x0+S/2,500,z0+S/2);cam.up.set(0,0,-1);cam.lookAt(x0+S/2,0,z0+S/2);cam.updateMatrixWorld();cam.layers.set(layer);
  scene.fog=null;scene.background=null;scene.overrideMaterial=mat;renderer.setRenderTarget(rt);renderer.setClearColor(0,0);renderer.clear();renderer.render(scene,cam);
  renderer.readRenderTargetPixels(rt,0,0,N,N,buf);renderer.setRenderTarget(null);scene.overrideMaterial=null;scene.fog=fog;scene.background=bg;
  const o=new Int16Array(N*N);for(let r=0;r<N;r++)for(let c=0;c<N;c++){const k=((N-1-r)*N+c)*4;o[r*N+c]=buf[k+3]?Math.round(buf[k]*50):-32768}
  let s='';const u=new Uint8Array(o.buffer);for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode.apply(null,u.subarray(i,i+32768));return btoa(s)}});
let n=0;const T=Date.now();for(let r=0;r<9;r++)for(let c=0;c<11;c++){if((n++)%+of!=+part)continue;for(const L of [1,2,3]){const s=await p.evaluate(a=>__top(...a),[-3300+c*512,-2060+r*512,L]);fs.writeFileSync(`${out}/${L}_${r}_${c}.i16`,Buffer.from(s,'base64'))}
 if(n<4)console.log(n,Date.now()-T)}
console.log('done',Date.now()-T);await b.close()})()
