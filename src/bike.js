// Motorcycle rig: vendor/sport-motorcycle.glb (separate fork, swingarm, wheels) + skinned vendor/Rider.glb.
// Everything that moves is driven by the physics state passed to sync().
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/loaders/GLTFLoader.js';
import { DIM } from './vehicleDimensions.js';
import { makeRider } from './riderRig.js';
import { dressRider } from './leathers.js';

const { clamp } = THREE.MathUtils, X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0);
const M = DIM.model, SCALE = DIM.wheelbase / M.wheelbase, WB = M.wheelbase;
const DETAIL = /^(Bolt|Cable|Gasket|Filter|Sight|Seal|Pad|Switch|Reservoir|Dials)/;

export async function loadGarage() {
  const loader = new GLTFLoader();
  // Your own models take priority when present and compatible (see docs/CUSTOM_MODELS.md).
  const load = async (custom, fallback, needs) => {
    try {
      const { scene } = await loader.loadAsync(custom), missing = needs.filter(n => !scene.getObjectByName(n));
      if (!missing.length) return { scene, custom: true };
      console.warn(`${custom}: missing ${missing.join(', ')}; using ${fallback}`);
    } catch { /* no custom model supplied */ }
    return { scene: (await loader.loadAsync(fallback)).scene, custom: false };
  };
  const [bike, human] = await Promise.all([
    load('./vendor/custom_bike.glb', './vendor/sport-motorcycle.glb', ['Body', 'Fork', 'Wheel_Front', 'Swingarm', 'Wheel_Rear']),
    load('./vendor/custom_rider.glb', './vendor/Rider.glb', ['Hips', 'Spine', 'Spine01', 'Spine02', 'neck', 'Head', ...['Left', 'Right'].flatMap(s => ['Arm', 'ForeArm', 'Hand', 'UpLeg', 'Leg', 'Foot'].map(n => s + n))]),
  ]);
  const bikeSrc = bike.scene, riderSrc = human.scene;

  async function makeBike() {
    const group = new THREE.Group(), frame = new THREE.Group(), model = bikeSrc.clone(true), chassis = new THREE.Group();
    frame.rotation.y = Math.PI; frame.scale.setScalar(SCALE); group.add(frame); // model faces +z, game forward is -z
    const part = n => model.getObjectByName(n);
    const body = part('Body'), fork = part('Fork'), front = part('Wheel_Front'), swing = part('Swingarm'), rear = part('Wheel_Rear');
    const stand = part('Side_Stand'); if (stand) stand.visible = false;
    frame.add(model); model.add(chassis); chassis.add(body, fork, swing);

    // unsprung fork parts travel with the front wheel
    const unsprung = new THREE.Group(); fork.add(unsprung);
    for (const n of ['Fork_1', 'Fork_2', 'Fork_8', 'Fork_10', 'Fork_12']) { const o = part(n); if (o) unsprung.add(o); }

    const own = {}, small = [], all = [];
    const paint = { Paint_White: 1, Paint_Black: 1, Paint_Crimson: 1 };
    model.traverse(o => {
      if (!o.isMesh) return;
      const name = o.material.name;
      if (!own[name]) {
        let m = o.material;
        if (paint[name]) { m = new THREE.MeshPhysicalMaterial({ name, color: m.color, roughness: .32, metalness: .25, clearcoat: 1, clearcoatRoughness: .06 }); }
        else m = m.clone();
        own[name] = m;
      }
      o.material = own[name]; o.castShadow = o.receiveShadow = true; all.push(o); if (DETAIL.test(name)) small.push(o);
    });
    const lamp = own.Lamp_Red, led = own.Lamp_LED;
    if (lamp) { lamp.emissive.set(0xff1505); lamp.emissiveIntensity = .35; }
    if (led) { led.emissive.set(0xeaf2ff); led.emissiveIntensity = 1; }

    const rider = makeRider(riderSrc); chassis.add(rider.root);
    const suitColour = { value: new THREE.Color(0x1746c9) }, riderMats = [], povMode = { value: 0 };
    rider.root.traverse(o => {
      if (!o.isMesh) return;
      const m = o.material = o.material.clone(); riderMats.push(m); all.push(o);
      if (human.custom) return; // a supplied rider keeps its own textures
      m.onBeforeCompile = s => { s.uniforms.suitColour = suitColour; s.uniforms.povMode = povMode;
        s.vertexShader = 'attribute float upper;\nvarying float vUpper;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvUpper = upper;');
        s.fragmentShader = 'uniform vec3 suitColour;\nuniform float povMode;\nvarying float vUpper;\n' + s.fragmentShader.replace('#include <map_fragment>',
        `#include <map_fragment>
        if (povMode > .5 && vUpper > .35) discard;
        float dyed = smoothstep(.1, .22, diffuseColor.b - max(diffuseColor.r, diffuseColor.g));
        diffuseColor.rgb = mix(diffuseColor.rgb, suitColour * clamp(diffuseColor.b * 2.2, 0., 1.2), dyed);`);
        dressRider(s, o.geometry); };
    });

    const glow = new THREE.PointLight(0xff1a08, 0, 4); glow.position.set(0, .94, -1); chassis.add(glow);
    const head = new THREE.SpotLight(0xeaf2ff, 0, 70, .45, .6, 1.2); head.position.set(0, .9, .8); head.target.position.set(0, .1, 15); chassis.add(head, head.target);
    const flame = new THREE.PointLight(0xff8a30, 0, 3); flame.position.set(-.2, .35, -.6); chassis.add(flame);

    const base = { fork: fork.quaternion.clone(), front: front.quaternion.clone(), rear: rear.quaternion.clone(),
      frontPos: front.position.clone(), rearPos: rear.position.clone(), swingPos: swing.position.clone() };
    swing.add(rear);
    const spring = part('Body_17');
    // the Ducati in custom_bike.glb has taller, narrower bars than the built-in bike
    const [gx, gy, gz] = bike.custom ? [.265, .968, .312] : [.29, .925, .30];
    const grip = [new THREE.Vector3(gx, gy, gz), new THREE.Vector3(-gx, gy, gz)], grips = [new THREE.Vector3(), new THREE.Vector3()];
    // grip points expressed in the fork's own frame so the hands follow the bars
    model.updateMatrixWorld(true);
    const inFork = grip.map(v => fork.worldToLocal(model.localToWorld(v.clone())));

    const st = { tuck: .45, hang: 0, look: 0, pitch: 0, shift: 0, pov: false }, want = { tuck: .45, hang: 0, look: 0 };
    let spinF = 0, spinR = 0, near = true;
    const spin = () => {
      front.quaternion.copy(base.front).multiply(new THREE.Quaternion().setFromAxisAngle(X, spinF));
      rear.quaternion.copy(base.rear).multiply(new THREE.Quaternion().setFromAxisAngle(X, spinR));
    };
    const poseRider = () => { group.updateWorldMatrix(true, true); fork.updateWorldMatrix(true, false);
      inFork.forEach((v, i) => fork.localToWorld(grips[i].copy(v))); rider.pose(chassis, grips, st); };

    return { group, wheels: [], fill: { value: 1 },
      /** b: physics state (susF/susR negative = compressed, delta + = right, dyn.wf/wr rad/s). */
      sync(b, dt) {
        const cF = clamp(-(b.susF || 0), -.05, .11), cR = clamp(-(b.susR || 0), -.05, .11);
        // chassis drops and pitches over wheels that stay on the road
        const pitch = (cF - cR) / WB, heave = -(cF + cR) / 2;
        chassis.rotation.x = pitch; chassis.position.y = heave;
        fork.quaternion.copy(base.fork).multiply(new THREE.Quaternion().setFromAxisAngle(Y, -(b.delta || 0)));
        front.position.copy(base.frontPos).y += cF / Math.cos(DIM.rake); unsprung.position.y = cF / Math.cos(DIM.rake);
        const arm = cR / (M.swingPivot[2] - M.rearAxle[2]);
        swing.rotation.x = arm - pitch; rear.position.copy(base.rearPos);
        if (spring) { const k = clamp(1 - cR * 2.2, .7, 1.12); spring.scale.y = k; spring.position.y = .612 * (1 - k); }
        spinF = (spinF + (b.dyn?.wf || 0) * dt) % (Math.PI * 2); spinR = (spinR + (b.dyn?.wr || 0) * dt) % (Math.PI * 2); spin();
        // posture follows acceleration and braking, smoothed
        const k = Math.min(1, dt * 6), ax = b.ax || 0;
        st.pitch += (clamp(ax * .03, -.3, .12) - st.pitch) * k;
        st.shift += (clamp(-ax * .008, -.04, .08) - st.shift) * k;
        for (const n of ['tuck', 'hang', 'look']) st[n] += (want[n] - st[n]) * Math.min(1, dt * 8);
        if (near) poseRider();
      },
      roll(angle) { spinF = spinR = angle; spin(); },
      brake(on) { if (lamp) lamp.emissiveIntensity = on ? 4 : .35; glow.intensity = on ? 2.5 : 0; },
      pose(hang, tuck, look = hang) { want.hang = clamp(hang, -1, 1); want.tuck = clamp(tuck, 0, 1); want.look = clamp(look, -1, 1); },
      /** Level of detail by distance: drop small hardware, then shadows and rider re-posing. */
      lod(dist) {
        for (const o of small) o.visible = dist < 25;
        for (const o of all) o.castShadow = dist < 60;
        near = dist < 120;
      },
      livery(bodyColour, trim, suit, lid) {
        own.Paint_White?.color.set(bodyColour); own.Paint_Crimson?.color.set(trim); if (suit) suitColour.value.set(suit);
        if (lid) own.Paint_Black?.color.set(0x0b0c10);
      },
      pov(on) { st.pov = on; povMode.value = +on; },
      effects(speed, murk, pop) { head.intensity = murk * 60; flame.intensity = pop * 6; },
      reflect(t) { for (const m of [...Object.values(own), ...riderMats]) if (m.envMap !== t) { m.envMap = t; m.needsUpdate = true; } },
      rig: { chassis, fork, swing, front, rear, rider, state: st, want, snap() { Object.assign(st, want); poseRider(); } },
    };
  }
  return { makeBike };
}
