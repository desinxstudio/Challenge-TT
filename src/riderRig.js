// Skinned rider posed each frame: torso by bone rotations, arms and legs by two-bone IK onto the controls.
// Bike-model space: +z forward, +x left, +y up.
import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z), X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1);
const q = new THREE.Quaternion(), p = new THREE.Quaternion(), w = new THREE.Quaternion();
const a = V(), b = V(), c = V(), dir = V(), mid = V(), side = V(), tmp = V();

/** Apply a rotation given in bike space to a bone. */
function turn(bone, space, rot) {
  space.getWorldQuaternion(w); q.copy(w).multiply(rot).multiply(w.invert()); // bike space -> world
  bone.parent.getWorldQuaternion(p); bone.getWorldQuaternion(w);
  bone.quaternion.copy(p.invert().multiply(q).multiply(w)); bone.updateWorldMatrix(false, true);
}
function aim(bone, child, target, space) {
  bone.getWorldPosition(a); child.getWorldPosition(b);
  q.setFromUnitVectors(b.sub(a).normalize(), tmp.copy(target).sub(a).normalize());
  bone.parent.getWorldQuaternion(p); bone.getWorldQuaternion(w);
  bone.quaternion.copy(p.invert().multiply(q).multiply(w)); bone.updateWorldMatrix(false, true);
}
function ik(upper, lower, end, target, pole, space) { // target and pole in world space
  upper.getWorldPosition(a); lower.getWorldPosition(b); end.getWorldPosition(c);
  const l1 = a.distanceTo(b), l2 = b.distanceTo(c);
  dir.copy(target).sub(a); const d = THREE.MathUtils.clamp(dir.length(), Math.abs(l1 - l2) + .01, l1 + l2 - .005); dir.normalize();
  side.copy(pole).addScaledVector(dir, -pole.dot(dir)).normalize();
  const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  mid.copy(a).addScaledVector(dir, along).addScaledVector(side, Math.sqrt(Math.max(0, l1 * l1 - along * along)));
  aim(upper, lower, mid.clone(), space); aim(lower, end, target, space);
}

export function makeRider(source) {
  const root = source.clone(true), bones = {};
  root.traverse(o => { if (o.isBone) bones[o.name] = o; });
  root.traverse(o => { // Object3D.clone keeps the old skeleton: bind the copy to its own bones
    if (!o.isSkinnedMesh) return;
    o.bind(new THREE.Skeleton(o.skeleton.bones.map(x => bones[x.name]), o.skeleton.boneInverses), o.bindMatrix);
    o.frustumCulled = false; o.castShadow = o.receiveShadow = true;
    // per-vertex weight on head, torso and upper arms, so first person can cut them away
    const g = o.geometry;
    if (!g.attributes.upper) {
      const hide = o.skeleton.bones.map(x => /^(Spine|neck|[Hh]ead|.*Shoulder$|(Left|Right)Arm$)/.test(x.name)), n = g.attributes.position.count, v = new Float32Array(n);
      for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) if (hide[g.attributes.skinIndex.getComponent(i, k)]) v[i] += g.attributes.skinWeight.getComponent(i, k);
      g.setAttribute('upper', new THREE.BufferAttribute(v, 1));
    }
  });
  const rest = Object.values(bones).map(o => [o, o.quaternion.clone(), o.position.clone()]);
  const R = (axis, angle) => new THREE.Quaternion().setFromAxisAngle(axis, angle);
  /** space: chassis group; grips: [left, right] world points; s: {tuck, hang, look, pitch, shift, pov} */
  function pose(space, grips, s) {
    for (const [o, rq, rp] of rest) { o.quaternion.copy(rq); o.position.copy(rp); }
    const H = s.hang, lean = s.tuck * .75 - .1 + s.pitch;
    root.position.set(-H * .14, -.01 - Math.abs(H) * .025 - s.tuck * .035, -.27 - s.tuck * .09 + s.shift);
    const hips = bones.Hips; root.position.y += .93 - .938; root.updateWorldMatrix(true, true);
    turn(hips, space, R(Z, H * .16)); turn(hips, space, R(X, .42 + lean * .4));
    for (const n of ['Spine02', 'Spine01', 'Spine']) { turn(bones[n], space, R(X, .15 + lean * .22)); turn(bones[n], space, R(Z, H * .09)); }
    turn(bones.neck, space, R(X, -.45 - lean * .45)); turn(bones.Head, space, R(X, -.38 - lean * .4));
    turn(bones.Head, space, R(Y, -s.look * .45)); turn(bones.Head, space, R(Z, -H * .2));
    const world = v => space.localToWorld(v), direction = v => v.transformDirection(space.matrixWorld);
    for (const [name, k, i] of [['Left', 1, 0], ['Right', -1, 1]]) {
      const inside = Math.max(0, -k * H); // +hang is a right turn, the right side is -x
      ik(bones[name + 'Arm'], bones[name + 'ForeArm'], bones[name + 'Hand'], grips[i], direction(V(k * .75, -.6, -.1)), space);
      ik(bones[name + 'UpLeg'], bones[name + 'Leg'], bones[name + 'Foot'], world(V(k * .19 - inside * .02, .50, -.31)),
        direction(V(k * (.22 + inside * 1.5), .12 - inside * .35, 1)), space);
    }
  }
  return { root, pose };
}
