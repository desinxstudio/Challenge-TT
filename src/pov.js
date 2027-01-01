// First-person cockpit fixed to the camera, built from vendor/cockpit.glb. Camera space: x right, y up, -z forward.
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/loaders/GLTFLoader.js';
import { drawDash } from './dash.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z);
// Rider's eye in the model's own coordinates (nose along +z), and the model-to-metres scale.
const EYE = { y: .695, z: -.21 }, K = 1.1;
const at = (x, y, z) => V(x * K, (y - EYE.y) * K, -(z - EYE.z) * K); // x is already in camera sense
export function createPov(R, scene, cam) {
  const root = new THREE.Group(); cam.add(root); scene.add(cam); root.visible = false;
  new GLTFLoader().load('./vendor/cockpit.glb', ({ scene: m }) => {
    m.scale.setScalar(K); m.rotation.y = Math.PI; m.position.copy(at(0, 0, 0));
    m.traverse(o => o.frustumCulled = false); root.add(m);
  });
  const mat = (color, roughness) => new THREE.MeshStandardMaterial({ color, roughness });
  const leather = mat(0x15171c, .6), suit = mat(0x1746c9, .5);
  const limb = (a, b, r, m) => { const d = b.clone().sub(a), o = new THREE.Mesh(new THREE.CapsuleGeometry(r, d.length(), 6, 16), m);
    o.position.copy(a).addScaledVector(d, .5); o.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); o.frustumCulled = false; root.add(o); };
  for (const s of [-1, 1]) { // gloves on the grips, forearms back towards the rider
    const grip = at(s * .285, .335, .245), wrist = at(s * .28, .36, .17), elbow = at(s * .30, .40, -.06);
    limb(grip.clone().add(V(-s * .03, .004, 0)), grip.clone().add(V(s * .03, -.004, 0)), .033, leather);
    limb(grip, wrist, .032, leather); limb(wrist, elbow, .036, suit);
  }
  const c = document.createElement('canvas'); c.width = 512; c.height = 320; const h = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const dash = new THREE.Mesh(new THREE.PlaneGeometry(.23, .144), new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false, depthTest: false }));
  dash.position.copy(at(0, .41, .31)); dash.lookAt(0, 0, 0); dash.renderOrder = 10; dash.frustumCulled = false; root.add(dash);
  return {
    update(b, bike, colour, lean) {
      root.visible = true; root.position.y = .075; suit.color.set(colour.suit); root.rotation.z = lean;
      drawDash(h, b); tex.needsUpdate = true;
    },
    hide() { root.visible = false; },
  };
}
