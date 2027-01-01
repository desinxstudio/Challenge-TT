// First-person cockpit fixed to the camera, built from vendor/cockpit.glb. Camera space: x right, y up, -z forward.
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/loaders/GLTFLoader.js';
import { drawDash } from './dash.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z);
// Rider's eye in the model's own coordinates (nose along +z), and the model-to-metres scale.
const EYE = { y: .695, z: -.21 }, K = 1.1;
const at = (x, y, z) => V(x * K, (y - EYE.y) * K, -(z - EYE.z) * K); // x is already in camera sense
// The rider from vendor/Rider.glb, cut down to arms and gloves, with each arm bent to reach its grip.
function addArms(root, rider, grip) {
  rider.rotation.y = Math.PI; rider.updateMatrixWorld(true);
  const bone = n => rider.getObjectByName(n), pos = o => o.getWorldPosition(new THREE.Vector3());
  rider.traverse(o => {
    if (!o.isSkinnedMesh) return; o.frustumCulled = false;
    const g = o.geometry, j = g.attributes.skinIndex, w = g.attributes.skinWeight, idx = g.index.array, keep = [];
    const arm = i => { let best = 0; for (let k = 1; k < 4; k++) if (w.getComponent(i, k) > w.getComponent(i, best)) best = k; return /Arm|Hand/.test(o.skeleton.bones[j.getComponent(i, best)].name); };
    for (let t = 0; t < idx.length; t += 3) if (arm(idx[t]) && arm(idx[t + 1]) && arm(idx[t + 2])) keep.push(idx[t], idx[t + 1], idx[t + 2]);
    g.setIndex(keep);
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
  new GLTFLoader().load('./vendor/cockpit.glb', ({ scene: m }) => {
    m.scale.setScalar(K); m.rotation.y = Math.PI; m.position.copy(at(0, 0, 0));
    m.traverse(o => o.frustumCulled = false); root.add(m);
  });
  new GLTFLoader().load('./vendor/Rider.glb', ({ scene: rider }) => addArms(root, rider, s => at(s * .255, .345, .25)));
  const c = document.createElement('canvas'); c.width = 512; c.height = 320; const h = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const dash = new THREE.Mesh(new THREE.PlaneGeometry(.23, .144), new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false, depthTest: false }));
  dash.position.copy(at(0, .41, .31)); dash.lookAt(0, 0, 0); dash.renderOrder = 10; dash.frustumCulled = false; root.add(dash);
  return {
    update(b, bike, colour, lean) {
      root.visible = true; root.position.y = .075; root.rotation.z = lean;
      drawDash(h, b); tex.needsUpdate = true;
    },
    hide() { root.visible = false; },
  };
}
