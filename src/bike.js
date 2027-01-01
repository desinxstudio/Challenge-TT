// One bike: vendor/Hero.glb, drawn as a whole (rider built in). It is never cut apart, so it cannot tear.
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/loaders/GLTFLoader.js';
// The in-game paint job: white becomes black and blue becomes the chosen livery colour. Shared with the POV.
export function tint(o, accent) {
  const m = o.material = o.material.clone(); m.roughness = Math.max(m.roughness, .42); m.metalness = Math.min(m.metalness, .6);
  m.onBeforeCompile = s => { s.uniforms.accent = accent; s.fragmentShader = 'uniform vec3 accent;\n' + s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
    float hi = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)), lo = min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b));
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * .045 + .006, smoothstep(.025, .09, lo) * (1. - smoothstep(.1, .25, (hi - lo) / (hi + .001) * .5))); // white leathers to black
    diffuseColor.rgb = mix(diffuseColor.rgb, accent * (diffuseColor.b * 1.6), smoothstep(.05, .2, diffuseColor.b - diffuseColor.r * 1.5));`); };
}
export async function loadGarage() {
  const src = (await new GLTFLoader().loadAsync('./vendor/Hero.glb')).scene;
  async function makeBike() {
    const g = new THREE.Group(), body = src.clone(), turn = new THREE.Group();
    turn.add(body); turn.rotation.y = Math.PI / 2; turn.scale.setScalar(1.87); turn.position.z = -.084; g.add(turn);
    const accent = { value: new THREE.Color(0xc3121c) };
    body.traverse(o => {
      if (!o.isMesh) return; o.castShadow = o.receiveShadow = true;
      tint(o, accent);
    });
    g.rotation.order = 'YXZ';
    return { group: g, wheels: [], rider: new THREE.Group(), helmet: new THREE.Group(), baked: true, brake() {}, pose() {}, livery: c => accent.value.set(c) };
  }
  return { makeBike };
}
