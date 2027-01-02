// Public entry point. The dynamics live in ./physics/; renderer and HUD only read the state object.
import { CLASSES, DEFAULT_SETUP } from './bikes.js';
import { advance } from './physics/PhysicsWorld.js';
import { freshDynamics } from './physics/MotorcyclePhysics.js';
import { CONFIG } from './physics/PhysicsConfig.js';
export { torqueAt } from './physics/MotorcycleEngine.js';
export { gripFor } from './physics/MotorcycleTires.js';
export { GEARING } from './physics/MotorcycleTransmission.js';

export function createBike(track, cls, setup = {}, s = 0, d = 0) {
  const c = CLASSES[cls], p = track.pos(s, d);
  return { c, setup: { ...DEFAULT_SETUP, ...setup }, x: p.x, z: p.z, y: p.y, h: p.h, i: Math.round(s / track.ds) % track.N, s, d,
    v: 0, vy: 0, ax: 0, alat: 0, phi: 0, phid: 0, delta: 0, pitch: 0, gear: 1, rpm: CONFIG.engine.idle, cut: 0, shiftWait: 0, blip: 0,
    thr: 0, bf: 0, br: 0, susF: 0, susR: 0, slip: 0, air: 0, lock: 0, damage: 0, fuel: c.tank, temp: 60, tyreTemp: .6, wear: 0,
    crash: null, dist: 0, maxPhi: 0, target: 0, event: null, tcActive: false, absActive: false, dyn: freshDynamics(0) };
}
/** inp: {throttle, brake, rear, steer -1..1, tuck, assist, shift -1|0|1, manual} */
export function stepBike(track, b, inp, weather, dt) {
  if (!b.crash) advance(track, b, inp, weather, dt);
}
