// Final pass: speed blur, soft bloom, colour grade, vignette.
import * as THREE from 'three';
export function createFx(R) {
  const rt = new THREE.WebGLRenderTarget(1, 1, { samples: 4, type: THREE.HalfFloatType }), size = new THREE.Vector2();
  const m = new THREE.ShaderMaterial({ uniforms: { map: { value: rt.texture }, speed: { value: 0 }, pov: { value: 0 } }, depthTest: false,
    vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `uniform sampler2D map;uniform float speed,pov;varying vec2 v;
void main(){vec2 d=v-vec2(.5,.56);float k=speed*.12*smoothstep(.14,.6,length(d*vec2(1.3,1.)));
k*=1.-pov*(1.-smoothstep(.46,.6,v.y))*(1.-smoothstep(.36,.47,abs(v.x-.5)));
vec3 c=vec3(0.),glow=vec3(0.);for(int i=0;i<10;i++)c+=min(texture2D(map,v-d*k*float(i)/9.).rgb,vec3(4.));c/=10.;
for(int i=0;i<12;i++){float a=float(i)*.5236;glow+=clamp(texture2D(map,v+vec2(cos(a),sin(a)*1.7)*.012).rgb-1.6,0.,2.4);}
vec2 px=1./vec2(textureSize(map,0));
vec3 soft=(texture2D(map,v+vec2(px.x,0.)).rgb+texture2D(map,v-vec2(px.x,0.)).rgb+texture2D(map,v+vec2(0.,px.y)).rgb+texture2D(map,v-vec2(0.,px.y)).rgb)*.25;
c+=clamp(texture2D(map,v).rgb-soft,-.08,.08)*.45*(1.-min(1.,k*40.));c+=glow*.09;float l=dot(c,vec3(.21,.72,.07));c=max(mix(vec3(l),c,1.18),0.);c=pow(c/.18,vec3(1.06))*.18;c*=1.-.4*dot(d,d);
gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
  const quad = new THREE.Scene(), cam = new THREE.Camera(); quad.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m));
  return (scene, camera, v = 0, pov = false) => {
    m.uniforms.pov.value = +pov;
    R.getDrawingBufferSize(size); if (rt.width !== size.x || rt.height !== size.y) rt.setSize(size.x, size.y);
    m.uniforms.speed.value = Math.min(1, Math.max(0, (v - 18) / 62));
    R.setRenderTarget(rt); R.render(scene, camera); R.setRenderTarget(null); R.render(quad, cam);
  };
}
