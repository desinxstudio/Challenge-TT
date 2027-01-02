import { CONFIG as C } from './PhysicsConfig.js';

export function dragForce(c, b, inp) {
  const a = C.aero, flatOut = inp.tuck || (b.thr > .85 && Math.abs(b.phi) < .12 && b.v > 45);
  return .5 * a.rho * c.cdA * (b.bf > .3 ? a.sitUp : flatOut ? a.tuck : a.normal) * (1 + .1 * b.damage) * b.v * b.v;
}
