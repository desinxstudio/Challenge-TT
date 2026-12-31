// Motorcycle and rider visuals. Model splitting and two-bone IK carried over from the original game.
import { bikeSurface } from './gfx.js';
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/loaders/GLTFLoader.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), { clamp } = THREE.MathUtils;
const loader = new GLTFLoader(), load = n => loader.loadAsync(`./vendor/${n}.glb`);

export async function loadGarage() {
  const [sport, mid, wheelG] = await Promise.all(['Motor_Bike', 'Bike_2', 'Wheel'].map(load));
  for (const g of [sport, mid]) {
    const inner = g.scene, c = new THREE.Box3().setFromObject(inner).getCenter(V());
    inner.position.sub(c); g.scene = new THREE.Group().add(inner); g.scene.updateMatrixWorld(true);
  }
  wheelG.scene.traverse(o => {
    if (!o.isMesh) return;
    const p = o.geometry.attributes.position, ix = o.geometry.index.array, keep = [], v = V(); o.updateWorldMatrix(true, false);
    for (let i = 0; i < ix.length; i += 3) {
      let r = 0; for (let k = 0; k < 3; k++) { v.fromBufferAttribute(p, ix[i + k]).applyMatrix4(o.matrixWorld); r += Math.hypot(v.y, v.z) / 3; }
      if (r < .385) keep.push(ix[i], ix[i + 1], ix[i + 2]);
    }
    o.geometry.setIndex(keep);
  });
  const tyre = new THREE.LatheGeometry([[.375, -.11], [.42, -.135], [.465, -.105], [.488, -.05], [.492, 0], [.488, .05], [.465, .105], [.42, .135], [.375, .11]].map(q => new THREE.Vector2(...q)), 40).rotateZ(Math.PI / 2);
  const rubber = new THREE.MeshStandardMaterial({ color: 0x17171a, roughness: .75 });
  const MODELS = [
    { g: sport, turn: -Math.PI / 2, sc: 1.08, lift: .59, hubs: [[-.678, -.271, .273, .069], [.66, -.257, .291, .085]], side: 'x', own: false },
    { g: mid, turn: Math.PI, sc: 1.77, lift: .54, hubs: [[.42, -.134, .164, .05], [-.394, -.115, .188, .066]], side: 'z', own: true }];
  for (const B of MODELS) {
    B.wheels = [[], []]; B.g.scene.updateMatrixWorld(true);
    B.g.scene.traverse(o => {
      if (!o.isMesh) return;
      for (const n of ['position', 'normal']) {
        const a = o.geometry.attributes[n], f = new Float32Array(a.count * 3);
        for (let i = 0; i < a.count; i++) f.set([a.getX(i), a.getY(i), a.getZ(i)], i * 3);
        o.geometry.setAttribute(n, new THREE.BufferAttribute(f, 3));
      }
      const p = o.geometry.attributes.position, ix = o.geometry.index.array, keep = [], cut = [[], []], v = V();
      for (let i = 0; i < ix.length; i += 3) {
        let x = 0, y = 0, z = 0;
        for (let k = 0; k < 3; k++) { v.fromBufferAttribute(p, ix[i + k]).applyMatrix4(o.matrixWorld); x += v.x / 3; y += v.y / 3; z += v.z / 3; }
        const a = B.side === 'x' ? x : z, w = B.side === 'x' ? z : x;
        const h = B.hubs.findIndex(([c, cy, r, hw]) => Math.hypot(a - c, y - cy) < r + .006 && Math.abs(w) < hw);
        (h < 0 ? keep : cut[h]).push(ix[i], ix[i + 1], ix[i + 2]);
      }
      if (B.own) cut.forEach((list, h) => {
        const g = o.geometry.clone(); g.setIndex(list); g.applyMatrix4(o.matrixWorld);
        const [c, cy] = B.hubs[h]; g.translate(B.side === 'x' ? -c : 0, -cy, B.side === 'x' ? 0 : -c);
        const holder = new THREE.Group(); holder.rotation.y = B.turn; holder.add(new THREE.Mesh(g, o.material)); B.wheels[h].push(holder);
      });
      o.geometry.setIndex(keep);
    });
  }
  const riders = [];

  /** A complete bike with its own rider. `model` 0 or 1. */
  async function makeBike(model, ghost = false) {
    const B = MODELS[model], g = new THREE.Group(), body = B.g.scene.clone();
    body.rotation.y = B.turn; body.scale.setScalar(B.sc); body.position.y = B.lift; g.add(body);
    const paint = [];
    body.traverse(o => { if (o.isMesh) { const m = new THREE.MeshPhysicalMaterial(); THREE.MeshStandardMaterial.prototype.copy.call(m, o.material); m.defines = { STANDARD: '', PHYSICAL: '' }; Object.assign(m, { clearcoat: .8, clearcoatRoughness: .12, roughness: .35 }); o.material = m; bikeSurface(m); paint.push(m); } });
    const wheels = B.hubs.map(([c, cy, r], h) => {
      const w = new THREE.Group(); w.position.set(0, cy * B.sc + B.lift, (B.side === 'x' ? c : -c) * B.sc);
      if (B.own) B.wheels[h].forEach(m => { const x = m.clone(); x.scale.setScalar(B.sc); w.add(x); });
      else { const q = new THREE.Group(); q.add(wheelG.scene.clone(), new THREE.Mesh(tyre, rubber)); q.scale.setScalar(2 * r * B.sc / .98); w.add(q); }
      g.add(w); return w;
    });
    const rider = (await load('Rider')).scene; riders.push(rider);
    rider.rotation.y = Math.PI; g.add(rider); g.updateMatrixWorld(true);
    const bone = n => rider.getObjectByName(n), wp = o => o.getWorldPosition(V());
    rider.position.add(V(0, .93, .3).sub(wp(bone('Hips')))); const home = rider.position.clone();
    const aim = (a, c, t) => {
      g.updateMatrixWorld(true);
      const o = bone(a), p = wp(o), q = new THREE.Quaternion().setFromUnitVectors(wp(bone(c)).sub(p).normalize(), g.localToWorld(t).sub(p).normalize());
      q.multiply(o.getWorldQuaternion(new THREE.Quaternion()));
      o.quaternion.copy(o.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(q));
    };
    // two-bone IK: hands stay on the bars and feet on the pegs while the hips move
    const ik = (a, b, c, target, pole) => {
      g.updateMatrixWorld(true);
      const A = wp(bone(a)), M = wp(bone(b)), l1 = A.distanceTo(M), l2 = M.distanceTo(wp(bone(c))), T = g.localToWorld(target.clone()), dir = T.clone().sub(A);
      const d = clamp(dir.length(), Math.abs(l1 - l2) + .001, l1 + l2 - .001); dir.normalize();
      const side = g.localToWorld(pole.clone()).sub(A); side.addScaledVector(dir, -side.dot(dir)).normalize();
      const cs = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1);
      const mid = A.clone().addScaledVector(dir, l1 * cs).addScaledVector(side, l1 * Math.sqrt(1 - cs * cs));
      aim(a, b, g.worldToLocal(mid)); aim(b, c, target.clone());
    };
    const head = bone('neck');
    const helmet = new THREE.Group(), shell = new THREE.MeshPhysicalMaterial({ color: 0x1746c9, clearcoat: 1, roughness: .2 });
    const lid = new THREE.Mesh(new THREE.SphereGeometry(.155, 24, 18), shell);
    const visor = new THREE.Mesh(new THREE.SphereGeometry(.158, 24, 10, 3.7, 2, 1.15, .6), new THREE.MeshStandardMaterial({ color: 0x222831, metalness: 1, roughness: .1 }));
    lid.scale.set(1, 1, 1.18); visor.scale.set(1, 1, 1.18); helmet.add(lid, visor); g.add(helmet);
    /** h: hang-off (-1 left, 1 right); t: tuck (0 sat up, 1 flat on the tank) */
    const pose = (h, t) => {
      const X = h * .17; rider.position.set(home.x + X, home.y - Math.abs(h) * .05, home.z);
      aim('Hips', 'neck', V(X * 1.9, 1.3 - t * .14, -.08 - t * .16));
      for (const [n, d] of [['Left', -1], ['Right', 1]]) {
        const k = Math.max(0, h * d);
        ik(n + 'Arm', n + 'ForeArm', n + 'Hand', V(d * .27, .94, -.44), V(d * .65 + X, .8, 0));
        ik(n + 'UpLeg', n + 'Leg', n + 'Foot', V(d * .2, .39, .22), V(d * (.3 + k * .8) + X, .85 - k * .4, -.6));
        aim(n + 'Foot', n + 'ToeBase', V(d * .22, .34, .06));
      }
      g.updateMatrixWorld(true); aim('neck', 'head_end', g.worldToLocal(wp(head)).add(V(-h * .05, .3, -.12 - t * .05)));
      g.updateMatrixWorld(true); helmet.position.copy(g.worldToLocal(wp(head))).add(V(0, .13, -.04)); head.scale.setScalar(.01);
    };
    // tail light and silencer
    const part = (geo, o, x, y, z, rx = 0) => { const q = new THREE.Mesh(geo, new THREE.MeshStandardMaterial(o)); q.position.set(x, y, z); q.rotation.x = rx; g.add(q); return q; };
    const tail = part(new THREE.BoxGeometry(.11, .035, .03), { color: 0x550000, emissive: 0xff1a0a, emissiveIntensity: 4 }, 0, .83, .82);
    part(new THREE.CylinderGeometry(.065, .055, .42, 20), { color: 0x555a60, metalness: 1, roughness: .28 }, .17, .55, .66, 1.38);
    part(new THREE.CylinderGeometry(.05, .05, .02, 20), { color: 0x050505 }, .17, .59, .875, 1.38);
    pose(0, 0);
    g.traverse(o => {
      if (!o.isMesh) return; o.frustumCulled = false; o.castShadow = !ghost;
      if (ghost) { o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = .28; o.material.depthWrite = false; }
    });
    g.rotation.order = 'YXZ';
    const livery = (bikeColour, helmetColour) => { paint.forEach(m => m.color.set(bikeColour)); shell.color.set(helmetColour); };
    const brake = on => { tail.material.emissiveIntensity = on ? 14 : 2.5; };
    return { group: g, wheels, brake, pose, livery, rider, helmet };
  }
  return { makeBike };
}
