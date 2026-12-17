import {twilight} from './apartmentLights.js';

// Use metric room seeds encoded in U for the combined square mesh.
// A local UV runs across the entire opening, including its transoms.
export function sashGlass(material,light='varied') {
  material.envMapIntensity=1.48;
  material.roughness=.128;
  material.onBeforeCompile=shader=>{
    shader.uniforms.uTwilight=twilight;
    shader.vertexShader='varying vec2 vOpening;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\n vOpening=uv;');
    shader.fragmentShader='varying vec2 vOpening; uniform float uTwilight;\n'+shader.fragmentShader
      .replace('#include <color_fragment>',`
      #include <color_fragment>
      float seed=fract(floor(vOpening.x)*.61803+.32);
      vec2 pane=vec2(fract(vOpening.x),vOpening.y);
      float curtain=smoothstep(.33+.11*seed,.48,abs(pane.x-.5))*(.62+.13*cos(pane.x*122.));
      float shade=1.-.7*smoothstep(.78,.97,pane.y);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.32,.29,.24),curtain)*shade;
      `)
      .replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      float lit=${light==='varied'?'step(seed,.42)':light==='on'?'1.0':'0.0'};
      float falloff=max(.14,1.-1.4*distance(pane,vec2(.34+.3*seed,.68)));
      totalEmissiveRadiance=vec3(1.,.61,.29)*lit*uTwilight*falloff*(1.-.45*curtain);
      `);
  };
  material.customProgramCacheKey=()=> 'rs-sash-'+light;
  return material;
}
