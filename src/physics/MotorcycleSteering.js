import { CONFIG as C } from './PhysicsConfig.js';
import { G, clamp } from '../track.js';

/** The rider: wants a lean angle, gets it by moving the bars. Counter-steering follows from the roll equation.
 *  Gains are in m/s^2 of tyre acceleration so the response is the same at every speed. */
export function steeringStep(b, target, latMax, dt) {
  const k = C.steering, { wheelbase: L, rake } = C.chassis, u = Math.max(b.v, k.lowSpeed);
  const push = clamp(k.kp * (b.phi - target), -k.maxPush, k.maxPush) + k.kd * b.phid;
  const demand = clamp(G * Math.tan(b.phi) + push, -latMax, latMax);
  const shrink = Math.max(.35, Math.cos(b.phi)) / Math.cos(rake);
  const want = clamp(Math.atan(demand * L / (u * u)) * shrink, -k.maxDelta, k.maxDelta);
  const slow = clamp((k.lowSpeed + 2 - b.v) / 2, 0, 1); // walking pace: simply point the bars
  const lock = Math.atan(clamp(G * Math.tan(target), -latMax, latMax) * L / Math.max(b.v * b.v, 12)) * shrink;
  const goal = want + (clamp(lock, -k.maxDelta, k.maxDelta) - want) * slow;
  b.delta += clamp(goal - b.delta, -k.rate * dt, k.rate * dt);
  return b.delta / shrink; // effective road-wheel angle
}
