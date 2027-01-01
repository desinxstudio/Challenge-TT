// One bike: vendor/Hero.glb, drawn as a whole (rider built in). It is never cut apart, so it cannot tear.
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/loaders/GLTFLoader.js';
// The in-game paint job: white becomes black and blue becomes the chosen livery colour. Shared with the POV.
export function tint(o, accent, own) {
  const m = own || (o.material = o.material.clone()); m.roughness = Math.max(m.roughness, .42); m.metalness = Math.min(m.metalness, .6);
  m.onBeforeCompile = s => { s.uniforms.accent = accent; s.fragmentShader = 'uniform vec3 accent;\n' + s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
    float hi = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)), lo = min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b));
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * .09 + .016, smoothstep(.025, .09, lo) * (1. - smoothstep(.25, .45, (hi - lo) / (hi + .001) * .5))); // white leathers to black
    diffuseColor.rgb = mix(diffuseColor.rgb, accent * (diffuseColor.b * 1.6), smoothstep(.01, .09, diffuseColor.b - diffuseColor.r * 1.25));`); };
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
const CUT = `
  { float up = -vRaw.z, side = abs(vRaw.y);
    float r = length(vec2(vRaw.x + .416, up - .172)); if (r < .175 && side < (r > .115 ? .064 : .036)) discard;
    float q = length(vec2(vRaw.x - .342, up - .157)); if (q < .160 && side < (q > .105 ? .041 : .026)) discard; }`;
const raw = s => { s.vertexShader = 'varying vec3 vRaw;\n' + s.vertexShader.replace('void main() {', 'void main() {\nvRaw = position;');
  s.fragmentShader = 'varying vec3 vRaw;\n' + s.fragmentShader.replace('void main() {', 'void main() {' + CUT); };
function makeWheel(R, half) {
  const w = new THREE.Group(), tube = .075;
  const rubber = new THREE.MeshStandardMaterial({ color: 0x0c0c0d, roughness: .82 }), rim = new THREE.MeshStandardMaterial({ color: 0x454b55, roughness: .3, metalness: .85 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x8d9399, roughness: .4, metalness: .9 }), stripe = new THREE.MeshStandardMaterial({ color: 0x2456c8, roughness: .35, metalness: .5 });
  const add = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.castShadow = true; w.add(m); return m; };
  const ring = (radius, t, mat, x = 0) => { const m = add(new THREE.TorusGeometry(radius, t, 14, 48).rotateY(Math.PI / 2), mat); m.position.x = x; return m; };
  ring(R - tube, tube, rubber).scale.x = half / tube;
  const inner = R - tube * 1.75;
  ring(inner, .018, rim).scale.x = half * .8 / .018;
  for (const x of [-half * .82, half * .82]) ring(inner, .006, stripe, x);
  for (let i = 0; i < 5; i++) for (const off of [-.13, .13]) {
    const a = i * Math.PI * .4, spoke = add(new THREE.BoxGeometry(.028, inner, .018), rim);
    spoke.position.set(0, Math.cos(a + off) * inner / 2, Math.sin(a + off) * inner / 2); spoke.rotation.x = a + off * 1.5;
  }
  add(new THREE.CylinderGeometry(.045, .045, half * 1.7, 20).rotateZ(Math.PI / 2), steel);
  for (const x of [-half * .55, half * .55]) ring(inner * .68, .014, steel, x).scale.x = .25;
  return w;
}
function dress(src, accent, rider, fill) {
  const m = new THREE.MeshPhysicalMaterial();
  THREE.MeshStandardMaterial.prototype.copy.call(m, src); m.defines = { STANDARD: '', PHYSICAL: '' };
  m.clearcoat = 1; m.clearcoatRoughness = .22; m.normalScale.multiplyScalar(.5); m.metalness = Math.min(m.metalness, .45); m.envMapIntensity = .85;
  tint(null, accent, m);
  const paint = m.onBeforeCompile;
  m.onBeforeCompile = s => {
    paint(s); raw(s); s.uniforms.rider = rider; s.uniforms.fill = fill;
    s.vertexShader = 'uniform vec2 rider;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>' + BEND);
    s.fragmentShader = 'uniform float fill;\n' + s.fragmentShader
      .replace('#include <lights_physical_fragment>', `
      float top = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)), low = min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b));
      float painted = smoothstep(.05, .2, top - low), rubber = 1. - smoothstep(.006, .02, top);
      roughnessFactor = mix(mix(.5, .3, painted), .85, rubber);
      #include <lights_physical_fragment>
      material.clearcoat *= (.35 + .65 * painted) * (1. - .92 * rubber);`)
      // soft fill so the shaded rear of the bike stays readable, plus a sky rim on the edges
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance += (diffuseColor.rgb * .32 + .003 + vec3(.05, .065, .09) * pow(1. - abs(dot(normal, normalize(vViewPosition))), 3.)) * fill;`);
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
      o.customDepthMaterial.onBeforeCompile = s => { raw(s); s.uniforms.rider = rider; s.vertexShader = 'uniform vec2 rider;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>' + BEND); };
    });
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(.09, .028, .02), new THREE.MeshBasicMaterial({ color: 0x8a0808, toneMapped: false }));
    lamp.position.set(0, .952, .765); g.add(lamp);
    const rear = makeWheel(.321, .112), front = makeWheel(.296, .072);
    rear.position.set(0, .322, .694); front.position.set(0, .294, -.724); g.add(rear, front);
    g.rotation.order = 'YXZ';
    return { group: g, wheels: [rear, front], fill, brake: on => lamp.material.color.setHex(on ? 0xff2a1a : 0x8a0808),
      pose: (hang, tuck) => rider.value.set(Math.max(-1, Math.min(1, hang)), Math.max(0, Math.min(1, tuck))), livery: c => accent.value.set(c) };
  }
  return { makeBike };
}
