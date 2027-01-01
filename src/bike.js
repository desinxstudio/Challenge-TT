// One bike: vendor/Hero.glb, drawn as a whole (rider built in). It is never cut apart, so it cannot tear.
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/loaders/GLTFLoader.js';
// The in-game paint job: white becomes black and blue becomes the chosen livery colour. Shared with the POV.
export function tint(o, accent, own) {
  const m = own || (o.material = o.material.clone()); m.roughness = Math.max(m.roughness, .42); m.metalness = Math.min(m.metalness, .6);
  m.onBeforeCompile = s => { s.uniforms.accent = accent; s.fragmentShader = 'uniform vec3 accent;\n' + s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
    float hi = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)), lo = min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b));
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * .09 + .016, smoothstep(.025, .09, lo) * (1. - smoothstep(.1, .25, (hi - lo) / (hi + .001) * .5))); // white leathers to black
    diffuseColor.rgb = mix(diffuseColor.rgb, accent * (diffuseColor.b * 1.6), smoothstep(.05, .2, diffuseColor.b - diffuseColor.r * 1.5));`); };
}
// Hero.glb is one mesh, so the rider is moved by a smooth vertex field (no cuts, nothing can tear).
// Raw mesh axes: x forward, y sideways (+ right), -z up.
const BEND = `
  float up = -position.z;
  float front = smoothstep(.12, .22, position.x) * (1. - smoothstep(.56, .64, up));
  float body = smoothstep(.43, .64, up) * smoothstep(-.3, -.17, position.x) * (1. - front);
  float knee = smoothstep(.07, .13, position.y * sign(rider.x)) * smoothstep(.2, .3, up) * (1. - smoothstep(.4, .5, up))
    * smoothstep(-.27, -.18, position.x) * (1. - smoothstep(.02, .1, position.x));
  float lay = rider.y - .5, side = abs(rider.x);
  transformed.y += body * rider.x * .115 + knee * rider.x * .085;
  transformed.z += body * (side * .045 + lay * .075) - knee * side * .01;
  transformed.x += body * (lay * .06 + side * .02);`;
function dress(src, accent, rider, fill) {
  const m = new THREE.MeshPhysicalMaterial();
  THREE.MeshStandardMaterial.prototype.copy.call(m, src); m.defines = { STANDARD: '', PHYSICAL: '' };
  m.clearcoat = 1; m.clearcoatRoughness = .06; m.metalness = Math.min(m.metalness, .45); m.envMapIntensity = 1.2;
  tint(null, accent, m);
  const paint = m.onBeforeCompile;
  m.onBeforeCompile = s => {
    paint(s); s.uniforms.rider = rider; s.uniforms.fill = fill;
    s.vertexShader = 'uniform vec2 rider;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>' + BEND);
    s.fragmentShader = 'uniform float fill;\n' + s.fragmentShader
      .replace('#include <lights_physical_fragment>', `
      float top = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)), low = min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b));
      float painted = smoothstep(.05, .2, top - low), rubber = 1. - smoothstep(.006, .02, top);
      roughnessFactor = mix(mix(.34, .14, painted), .82, rubber);
      #include <lights_physical_fragment>
      material.clearcoat *= (.35 + .65 * painted) * (1. - .92 * rubber);`)
      // soft fill so the shaded rear of the bike stays readable, plus a sky rim on the edges
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance += (diffuseColor.rgb * .42 + .004 + vec3(.05, .065, .09) * pow(1. - abs(dot(normal, normalize(vViewPosition))), 3.)) * fill;`);
  };
  return m;
}
export async function loadGarage() {
  const src = (await new GLTFLoader().loadAsync('./vendor/Hero.glb')).scene;
  async function makeBike() {
    const g = new THREE.Group(), body = src.clone(), turn = new THREE.Group();
    turn.add(body); turn.rotation.y = Math.PI / 2; turn.scale.setScalar(1.87); turn.position.z = -.084; g.add(turn);
    const accent = { value: new THREE.Color(0xc3121c) }, rider = { value: new THREE.Vector2(0, .5) }, fill = { value: 1 };
    body.traverse(o => {
      if (!o.isMesh) return; o.castShadow = o.receiveShadow = true; o.frustumCulled = false;
      o.material = dress(o.material, accent, rider, fill);
      o.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
      o.customDepthMaterial.onBeforeCompile = s => { s.uniforms.rider = rider; s.vertexShader = 'uniform vec2 rider;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>' + BEND); };
    });
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(.09, .028, .02), new THREE.MeshBasicMaterial({ color: 0x8a0808, toneMapped: false }));
    lamp.position.set(0, .955, .8); g.add(lamp);
    g.rotation.order = 'YXZ';
    return { group: g, wheels: [], fill, brake: on => lamp.material.color.setHex(on ? 0xff2a1a : 0x8a0808),
      pose: (hang, tuck) => rider.value.set(Math.max(-1, Math.min(1, hang)), Math.max(0, Math.min(1, tuck))), livery: c => accent.value.set(c) };
  }
  return { makeBike };
}
