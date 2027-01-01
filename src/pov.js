// First-person cockpit fixed to the camera, built from vendor/cockpit.glb. Camera space: x right, y up, -z forward.
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/loaders/GLTFLoader.js';
import { tint } from './bike.js';
import { drawDash } from './dash.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const accent = { value: new THREE.Color(0xc3121c) };
function paint(m, glove = false) {
  m.roughness = Math.max(m.roughness, .38); m.metalness = Math.min(m.metalness, .5);
  m.onBeforeCompile = s => { s.uniforms.accent = accent; s.fragmentShader = 'uniform vec3 accent;\n' + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n' + (glove
    ? 'float l = dot(diffuseColor.rgb, vec3(.33)); diffuseColor.rgb = mix(vec3(.012) + l * .5, accent, smoothstep(.13, .22, l) * .8);'
    : 'diffuseColor.rgb = mix(diffuseColor.rgb, accent * (.55 + diffuseColor.b * 1.6), smoothstep(.02, .12, diffuseColor.b - diffuseColor.r * 1.4));')); };
  m.customProgramCacheKey = () => 'livery' + glove;
  return m;
}
// Split a mesh's triangles into material groups: pick(a, b, c) returns the group number, or -1 to drop the triangle.
function regroup(mesh, count, pick) {
  const idx = mesh.geometry.index.array, parts = Array.from({ length: count }, () => []);
  for (let t = 0; t < idx.length; t += 3) { const k = pick(idx[t], idx[t + 1], idx[t + 2]); if (k >= 0) parts[k].push(idx[t], idx[t + 1], idx[t + 2]); }
  mesh.geometry.setIndex(parts.flat()); mesh.geometry.clearGroups();
  let start = 0; parts.forEach((p, k) => { mesh.geometry.addGroup(start, p.length, k); start += p.length; });
}
const WIDE = 1.32; // the cockpit is stretched sideways, evenly about the centre line
// Rider's eye in the model's own coordinates (nose along +z), and the model-to-metres scale.
const EYE = { y: .695, z: -.21 }, K = 1.1;
const at = (x, y, z) => V(x * K, (y - EYE.y) * K, -(z - EYE.z) * K); // x is already in camera sense
// The rider from vendor/Rider.glb, cut down to arms and gloves, with each arm bent to reach its grip.
function addArms(root, rider, grip) {
  rider.rotation.y = Math.PI; rider.updateMatrixWorld(true);
  const bone = n => rider.getObjectByName(n), pos = o => o.getWorldPosition(new THREE.Vector3());
  rider.traverse(o => {
    if (!o.isSkinnedMesh) return; o.frustumCulled = false;
    const j = o.geometry.attributes.skinIndex, w = o.geometry.attributes.skinWeight;
    const part = i => { let best = 0; for (let k = 1; k < 4; k++) if (w.getComponent(i, k) > w.getComponent(i, best)) best = k;
      const name = o.skeleton.bones[j.getComponent(i, best)].name; return /Hand/.test(name) ? 1 : /Arm/.test(name) ? 0 : -1; };
    const original = o.material; tint(o, accent); const leathers = o.material, glove = paint(original.clone(), true);
    regroup(o, 2, (a, b, c) => { const p = [part(a), part(b), part(c)]; return p.includes(-1) ? -1 : Math.max(...p); });
    o.material = [leathers, glove];
  });
  const mid = pos(bone('LeftArm')).add(pos(bone('RightArm'))).multiplyScalar(.5);
  rider.position.add(V(0, -.30, -.02).sub(mid)); rider.updateMatrixWorld(true);
  const aim = (b, from, to) => { // turn bone b so that the direction "from" becomes "to"
    const q = new THREE.Quaternion().setFromUnitVectors(from.normalize(), to.normalize()).multiply(b.getWorldQuaternion(new THREE.Quaternion()));
    b.quaternion.copy(b.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(q)); rider.updateMatrixWorld(true);
  };
  for (const [side, s] of [['Left', -1], ['Right', 1]]) {
    const up = bone(side + 'Arm'), fore = bone(side + 'ForeArm'), hand = bone(side + 'Hand');
    const a = pos(up), l1 = a.distanceTo(pos(fore)), l2 = pos(fore).distanceTo(pos(hand));
    const target = grip(s).add(V(0, .035, .065)), dir = target.clone().sub(a), d = Math.min(dir.length(), (l1 + l2) * .999); dir.normalize();
    const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), pole = V(s, -.35, 0); pole.addScaledVector(dir, -pole.dot(dir)).normalize();
    const elbow = a.clone().addScaledVector(dir, x).addScaledVector(pole, Math.sqrt(Math.max(0, l1 * l1 - x * x)));
    aim(up, pos(fore).sub(a), elbow.clone().sub(a));
    aim(fore, pos(hand).sub(pos(fore)), target.clone().sub(pos(fore)));
    const tip = () => V(0, 1, 0).applyQuaternion(hand.getWorldQuaternion(new THREE.Quaternion())); // the hand bone runs along its +y
    aim(hand, tip(), V(-s * .45, -.4, -1));
    hand.rotateY(-s * 1.4); rider.updateMatrixWorld(true);
  }
  root.add(rider);
}
export function createPov(R, scene, cam) {
  const root = new THREE.Group(); cam.add(root); scene.add(cam); root.visible = false;
  const glass = new THREE.MeshPhysicalMaterial({ color: 0xbfd8ea, roughness: .05, transparent: true, opacity: .16, depthWrite: false, side: THREE.DoubleSide });
  new GLTFLoader().load('./vendor/cockpit.glb', ({ scene: m }) => {
    m.scale.set(K * WIDE, K, K); m.rotation.y = Math.PI; m.position.copy(at(0, 0, 0));
    m.traverse(o => {
      o.frustumCulled = false; if (!o.isMesh) return;
      const p = o.geometry.attributes.position;
      // windscreen: everything in the nose that stands above the fairing's top edge
      regroup(o, 2, (a, b, c) => { const y = (p.getY(a) + p.getY(b) + p.getY(c)) / 3, z = (p.getZ(a) + p.getZ(b) + p.getZ(c)) / 3; return z > .3 && y > .458 - (z - .33) * .42 ? 1 : 0; });
      const gloss = new THREE.MeshPhysicalMaterial(); THREE.MeshStandardMaterial.prototype.copy.call(gloss, o.material);
      gloss.defines = { STANDARD: '', PHYSICAL: '' }; gloss.clearcoat = 1; gloss.clearcoatRoughness = .05; gloss.envMapIntensity = 1.4;
      paint(gloss); gloss.roughness = .24; o.material = [gloss, glass];
    });
    root.add(m);
  });
  const rim = new THREE.CatmullRomCurve3([[-.145, .47, .33], [-.115, .533, .362], [-.06, .562, .382], [0, .57, .39], [.06, .562, .382], [.115, .533, .362], [.145, .47, .33]].map(([x, y, z]) => at(x * WIDE, y, z)));
  const edge = new THREE.Mesh(new THREE.TubeGeometry(rim, 48, .0025, 8), new THREE.MeshBasicMaterial({ color: 0xdfefff })); edge.frustumCulled = false; root.add(edge);
  new GLTFLoader().load('./vendor/Rider.glb', ({ scene: rider }) => {
    addArms(root, rider, s => at(s * .255 * WIDE, .345, .25));
  });
  // silver fork caps with blue adjusters, and the steering-stem nut, mirrored about the centre line
  const silver = new THREE.MeshStandardMaterial({ color: 0xd5d9dd, roughness: .3, metalness: .85 }), blue = new THREE.MeshStandardMaterial({ color: 0x2b78c8, roughness: .3, metalness: .6 });
  const disc = (r, h2, mat, x, y, z, sides = 32) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h2, sides), mat); m.position.copy(at(x, y, z)); m.rotation.x = .45; m.frustumCulled = false; root.add(m); };
  for (const x of [-.103, .103]) { disc(.023, .014, silver, x * WIDE / 1.32, .366, .27); disc(.011, .022, blue, x * WIDE / 1.32, .37, .27, 12); }
  disc(.024, .014, silver, 0, .355, .245); disc(.013, .024, silver, 0, .36, .245, 6);
  // levers, mirrors and bar ends
  const alloy = new THREE.MeshStandardMaterial({ color: 0x2a2d31, roughness: .25, metalness: .9 });
  const shell = new THREE.MeshPhysicalMaterial({ color: 0x0b0c0e, roughness: .2, clearcoat: 1 }), mirror = new THREE.MeshStandardMaterial({ color: 0xaebfd0, roughness: .03, metalness: 1 });
  const add = (geo, mat, p) => { const m = new THREE.Mesh(geo, mat); m.position.copy(p); m.frustumCulled = false; root.add(m); return m; };
  const rod = (r, ...p) => add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.map(q => at(...q))), 20, r, 10), alloy, V(0, 0, 0));
  for (const s of [-1, 1]) {
    rod(.006, [s * .17, .36, .29], [s * .24, .358, .33], [s * .32, .345, .315]);
    rod(.007, [s * .2, .47, .33], [s * .27, .5, .34]);
    add(new THREE.SphereGeometry(.035, 24, 16), shell, at(s * .31, .515, .34)).scale.set(1.5, .75, .6);
    add(new THREE.CircleGeometry(.027, 24), mirror, at(s * .31, .515, .315)).scale.set(1.5, .75, 1);
  }
  const c = document.createElement('canvas'); c.width = 512; c.height = 288; const h = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const dash = new THREE.Mesh(new THREE.PlaneGeometry(.25, .141), new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false, depthTest: false }));
  dash.position.copy(at(0, .41, .31)); dash.lookAt(0, 0, 0); dash.renderOrder = 10; dash.frustumCulled = false; root.add(dash);
  return {
    update(b, bike, colour, lean) {
      root.visible = true; root.position.y = .075; accent.value.set(colour.paint); root.rotation.z = lean;
      // the front end turns with the bars and dives under braking
      root.rotation.y = -Math.max(-.08, Math.min(.08, b.delta * .8)); root.rotation.x = (b.susF - b.susR) * .25;
      drawDash(h, b); tex.needsUpdate = true;
    },
    hide() { root.visible = false; },
  };
}
