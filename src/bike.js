// One bike: vendor/Hero.glb with its own wheels and rider, used by every camera including POV.
// Nothing is cut out and replaced; the rider is posed by a smooth vertex field.
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/loaders/GLTFLoader.js';

// Rider outlines traced on a side view of the model (pixels of that view).
const HELMET = [[640,230],[722,238],[762,268],[766,332],[724,382],[688,358],[658,332],[632,285]];
const SUIT = [[596,256],[640,285],[662,335],[657,362],[652,418],[702,448],[768,458],[774,488],[740,505],[698,492],[600,466],[560,444],[534,452],[562,498],[576,536],[557,573],[502,593],[484,640],[502,684],[470,694],[418,682],[364,642],[372,608],[438,548],[488,505],[452,496],[398,452],[384,420],[397,382],[440,342],[498,298],[558,266]];
function zoneTexture() {
  const c = document.createElement('canvas'); c.width = 520; c.height = 320; const h = c.getContext('2d');
  h.fillStyle = '#000'; h.fillRect(0, 0, 520, 320);
  for (const [pts, col] of [[SUIT, '#f00'], [HELMET, '#0f0']]) {
    h.fillStyle = col; h.beginPath();
    pts.forEach(([px, py], i) => { const x = -.045 + (px - 546) / 840, up = .374 - (py - 546) / 840; h[i ? 'lineTo' : 'moveTo']((x + .7) / 1.3 * 520, (1 - up / .8) * 320); });
    h.fill();
  }
  return new THREE.CanvasTexture(c);
}

// Raw mesh axes: x forward, y sideways (+ right), -z up. rider = (hang -1..1, tuck 0..1, head turn -1..1)
const BEND = `
  { float up = -position.z, x = position.x;
  float front = smoothstep(.12, .22, x) * (1. - smoothstep(.56, .64, up));
  float body = smoothstep(.43, .64, up) * smoothstep(-.3, -.17, x) * (1. - front);
  float knee = smoothstep(.07, .13, position.y * sign(rider.x)) * smoothstep(.2, .3, up) * (1. - smoothstep(.4, .5, up))
    * smoothstep(-.27, -.18, x) * (1. - smoothstep(.02, .1, x));
  float torso = body * (1. - smoothstep(0., .17, x) * (1. - smoothstep(.55, .63, up))) * (1. - smoothstep(.22, .25, x) * (1. - smoothstep(.6, .63, up)));
  float side = abs(rider.x);
  // torso pivots at the hips: sits up on the brakes, folds flat behind the screen on the straights
  float a = (rider.y - .55) * .36 * torso, dx = x + .2, du = up - .43;
  transformed.x += dx * cos(a) + du * sin(a) - dx;
  transformed.z -= -dx * sin(a) + du * cos(a) - du;
  // helmet looks into the corner
  float head = smoothstep(.57, .63, up) * smoothstep(-.02, .07, x), t = rider.z * .42 * head, nx = x - .09;
  transformed.x += nx * cos(t) - position.y * sin(t) - nx;
  transformed.y += nx * sin(t) + position.y * cos(t) - position.y;
  // hang off: hips and shoulders move inside, inside knee goes out and down
  transformed.y += body * rider.x * .13 + knee * rider.x * .13;
  transformed.z += body * side * .055 + knee * side * .025;
  transformed.x += body * side * .02; }`;

export async function loadGarage() {
  const src = (await new GLTFLoader().loadAsync('./vendor/Hero.glb')).scene;
  const zone = { value: zoneTexture() };
  async function makeBike() {
    const g = new THREE.Group(), body = src.clone(), turn = new THREE.Group();
    turn.add(body); turn.rotation.y = Math.PI / 2; turn.scale.setScalar(1.87); turn.position.z = -.084; g.add(turn);
    const u = { zone, rider: { value: new THREE.Vector3(0, .55, 0) }, fill: { value: 1 }, povMode: { value: 0 },
      livery: { value: new THREE.Color(0x1238c8) }, trim: { value: new THREE.Color(0xf2f2f2) }, suit: { value: new THREE.Color(0x15171c) }, lid: { value: new THREE.Color(0x1746c9) } };
    const materials = [];
    body.traverse(o => {
      if (!o.isMesh) return; o.castShadow = o.receiveShadow = true; o.frustumCulled = false;
      const m = new THREE.MeshPhysicalMaterial();
      THREE.MeshStandardMaterial.prototype.copy.call(m, o.material); m.defines = { STANDARD: '', PHYSICAL: '' };
      m.clearcoat = 1; m.clearcoatRoughness = .08; m.normalScale.multiplyScalar(.7); m.metalness = Math.min(m.metalness, .5); m.envMapIntensity = 1;
      for (const t of [m.map, m.normalMap, m.roughnessMap]) if (t) t.anisotropy = 16;
      m.onBeforeCompile = s => {
        Object.assign(s.uniforms, u);
        s.vertexShader = 'uniform vec3 rider;\nvarying vec3 vRaw;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvRaw = position;' + BEND);
        s.fragmentShader = 'uniform sampler2D zone;\nuniform vec3 livery, trim, suit, lid;\nuniform float fill, povMode;\nvarying vec3 vRaw;\n' + s.fragmentShader
          .replace('#include <map_fragment>', `#include <map_fragment>
          vec2 mk = texture2D(zone, vec2((vRaw.x + .7) / 1.3, -vRaw.z / .8)).rg;
          // first person: hide the rider's own head and chest, keep arms, hands and legs
          if (povMode > .5 && (mk.g > .5 || (vRaw.x > -.3 && ((-vRaw.z > .46 && vRaw.x < .02 && (mk.r > .5 || -vRaw.z > .52)) || (-vRaw.z > .555 && vRaw.x < .2))))) discard;
          float hi = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)), lo = min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b));
          float blue = smoothstep(.01, .09, diffuseColor.b - diffuseColor.r * 1.25);
          float white = smoothstep(.27, .45, lo) * (1. - smoothstep(.18, .34, (hi - lo) / (hi + .001))) * (1. - blue);
          vec3 base = mix(mix(livery, suit, step(.5, mk.r)), lid, step(.5, mk.g));
          vec3 second = mix(trim, livery, step(.5, mk.r));
          float shade = clamp(diffuseColor.b * 1.5, 0., 1.);
          diffuseColor.rgb = mix(diffuseColor.rgb, base * clamp(lo * 1.25, 0., 1.), white);
          diffuseColor.rgb = mix(diffuseColor.rgb, second * shade, blue);`)
          .replace('#include <lights_physical_fragment>', `
          float painted = max(white, blue), rubber = 1. - smoothstep(.012, .05, hi);
          float leather = step(.5, mk.r);
          roughnessFactor = mix(mix(mix(roughnessFactor, .26, painted), .5, leather), .86, rubber);
          #include <lights_physical_fragment>
          material.clearcoat *= (.2 + .8 * painted) * (1. - .7 * leather) * (1. - rubber);`)
          .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          totalEmissiveRadiance += (diffuseColor.rgb * .14 + vec3(.05, .065, .09) * pow(1. - abs(dot(normal, normalize(vViewPosition))), 3.)) * fill;`);
      };
      o.material = m; materials.push(m);
      o.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
      o.customDepthMaterial.onBeforeCompile = s => { s.uniforms.rider = u.rider; s.vertexShader = 'uniform vec3 rider;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>' + BEND); };
    });
    // spin streaks seen through the spokes: soft arcs only, never a tyre
    const c = document.createElement('canvas'); c.width = c.height = 256; const h = c.getContext('2d');
    for (let i = 0; i < 26; i++) { h.strokeStyle = `rgba(150,160,175,${.25 + (i % 5) * .12})`; h.lineWidth = 2; h.beginPath(); h.arc(128, 128, 30 + (i * 37) % 95, i * 2.4, i * 2.4 + 1.6); h.stroke(); }
    const blur = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
    const wheels = [[.69, .35, .2], [-.72, .31, .19]].map(([z, y, r]) => {
      const w = new THREE.Mesh(new THREE.CircleGeometry(r, 48).rotateY(Math.PI / 2), blur); w.position.set(0, y, z); g.add(w); return w;
    });
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(.07, .022, .015), new THREE.MeshBasicMaterial({ color: 0x8a0808, toneMapped: false }));
    lamp.position.set(0, .952, .765); g.add(lamp);
    const glow = new THREE.PointLight(0xff1a08, 0, 4); glow.position.set(0, .9, 1); g.add(glow);
    const head = new THREE.SpotLight(0xeaf2ff, 0, 70, .45, .6, 1.2); head.position.set(0, .9, -.75); head.target.position.set(0, .1, -14); g.add(head, head.target);
    const flame = new THREE.PointLight(0xff8a30, 0, 3); flame.position.set(.18, .45, .8); g.add(flame);
    g.rotation.order = 'YXZ';
    return { group: g, wheels, fill: u.fill,
      brake: on => { lamp.material.color.setHex(on ? 0xff2a1a : 0x8a0808); glow.intensity = on ? 2.5 : 0; },
      pose: (hang, tuck, look = hang) => u.rider.value.set(THREE.MathUtils.clamp(hang, -1, 1), THREE.MathUtils.clamp(tuck, 0, 1), THREE.MathUtils.clamp(look, -1, 1)),
      livery: (body, trim, suit, lid) => { u.livery.value.set(body); u.trim.value.set(trim); u.suit.value.set(suit); u.lid.value.set(lid); },
      pov: on => u.povMode.value = +on,
      effects: (speed, murk, pop) => { blur.opacity = Math.min(.4, speed / 70); head.intensity = murk * 60; flame.intensity = pop * 6; },
      reflect: t => { for (const m of materials) if (m.envMap !== t) { m.envMap = t; m.needsUpdate = true; } } };
  }
  return { makeBike };
}
