// Sky with drifting cumulus and sun glare, surface wear, PBR bike split.
import * as THREE from 'three';
export function skyDome(sunDir) {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { sun: { value: sunDir }, murk: { value: 0 }, haze: { value: new THREE.Color(0xc4d6ea) }, time: { value: 0 } },
    vertexShader: `varying vec3 d;
#include <common>
#include <logdepthbuf_pars_vertex>
void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
#include <logdepthbuf_vertex>
}`,
    fragmentShader: `uniform vec3 sun,haze;uniform float murk,time;varying vec3 d;
#include <logdepthbuf_pars_fragment>
float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f*=f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.07+11.3;a*=.5;}return s;}
void main(){
#include <logdepthbuf_fragment>
  vec3 v=normalize(d);float up=max(v.y,0.);
  vec3 c=mix(haze,vec3(.23,.46,.86),smoothstep(0.,.22,up));c=mix(c,vec3(.07,.21,.58),smoothstep(.2,.8,up));
  vec2 p=v.xz/(up+.16)*1.3+vec2(time*.004,0.);
  float cover=smoothstep(.5,.74,fbm(p)),lit=fbm(p+sun.xz*.22);
  vec3 cloud=mix(vec3(1.35,1.34,1.32),vec3(.56,.64,.78),smoothstep(.42,.72,lit));
  c=mix(c,cloud,cover*smoothstep(.015,.13,up));
  float s=max(dot(v,sun),0.);c+=vec3(1.,.86,.6)*(pow(s,900.)*18.+pow(s,60.)*.55+pow(s,7.)*.16);
  c=mix(c,haze,murk);
  gl_FragColor=vec4(c,1.);
}`,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(25000, 48, 24), m); dome.renderOrder = -1; dome.frustumCulled = false; return dome;
}
// World-space wear so surfaces don't visibly tile. road: adds tar patches and seams.
export function weather(mat, road) {
  mat.onBeforeCompile = s => {
    s.vertexShader = 'varying vec3 wp;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nwp = (modelMatrix * vec4(transformed, 1.)).xyz;');
    s.fragmentShader = `varying vec3 wp;
    float h(vec2 p){ p = mod(p, 289.); return fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.5); }
    float n(vec2 p){ vec2 i = floor(p), f = fract(p); f *= f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.), f.x), f.y); }
    ` + s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
    diffuseColor.rgb *= .78 + .3 * n(wp.xz / 23.) + .14 * n(wp.xz / 3.7);` + (road ? `
    diffuseColor.rgb *= 1. - .12 * smoothstep(.68, .74, n(wp.xz / 5.3 + 40.));` : ''));
  };
}
// The bike GLBs have one material each: split rubber / paint / trim by texel colour.
export function bikeSurface(m) {
  m.onBeforeCompile = s => {
    s.fragmentShader = s.fragmentShader
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      float hi = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)), lo = min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b));
      float rubber = 1. - smoothstep(.015, .08, hi), gloss = smoothstep(.05, .25, hi - lo);
      roughnessFactor = mix(mix(.34, .2, gloss), .85, rubber);`)
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
      material.clearcoat *= 1. - rubber;`);
  };
}
